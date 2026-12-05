/**
 * Arquivo: src/services/supabaseService.js
 * Papel na arquitetura: Camada de integração com o banco externo PostgreSQL no Supabase
 * via Data API (PostgREST), enviando a chave publicável (apikey) e o JWT do usuário logado
 * (Authorization: Bearer <accessToken>) para que o RLS isole os dados por auth.uid().
 * Conceitos demonstrados: Requisições autenticadas com JWT, proteção RLS por usuário,
 * CRUD via HTTP (GET, POST/upsert, DELETE), timeout com AbortController e mapeamento SQL <-> JS.
 */

const SUPABASE_URL = String(process.env.EXPO_PUBLIC_SUPABASE_URL || '')
  .trim()
  .replace(/\/+$/, '');

// Prefere a nova chave publishable (sb_publishable_...); mantém fallback para legacy anon key.
const SUPABASE_PUBLIC_KEY = String(
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
    ''
).trim();

const TEMPO_LIMITE_MS = 10000;

/**
 * Informa se o .env foi preenchido com a URL e a chave publicável do projeto Supabase.
 */
export function supabaseEstaConfigurado() {
  return Boolean(
    SUPABASE_URL &&
      SUPABASE_PUBLIC_KEY &&
      !SUPABASE_URL.includes('SEU-PROJETO-AQUI') &&
      !SUPABASE_PUBLIC_KEY.includes('SUA-CHAVE')
  );
}

/**
 * Executa chamadas autenticadas na Data API (/rest/v1/*) do Supabase.
 * Por que exigir accessToken? Porque nossas políticas RLS exigem TO authenticated
 * e comparam (select auth.uid()) = user_id usando o JWT da sessão do usuário.
 */
async function requisicaoSupabase(caminho, opcoes = {}) {
  if (!supabaseEstaConfigurado()) {
    throw new Error('Supabase não configurado no arquivo .env.');
  }

  if (!opcoes.accessToken) {
    throw new Error('Sessão autenticada necessária para acessar os dados na nuvem.');
  }

  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), TEMPO_LIMITE_MS);

  const cabecalhos = {
    apikey: SUPABASE_PUBLIC_KEY,
    Authorization: `Bearer ${opcoes.accessToken}`,
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...(opcoes.headers || {}),
  };

  // CONCEITO: Tratamento de erro em chamadas HTTP — protege o app contra queda de internet,
  // sessão expirada (401) ou bloqueio RLS (403).
  try {
    const resposta = await fetch(`${SUPABASE_URL}/rest/v1/${caminho}`, {
      method: opcoes.method || 'GET',
      headers: cabecalhos,
      body: opcoes.body ? JSON.stringify(opcoes.body) : undefined,
      signal: controlador.signal,
    });

    if (!resposta.ok) {
      let detalhe = '';
      try {
        const corpoErro = await resposta.json();
        detalhe = corpoErro?.message || corpoErro?.hint || '';
      } catch {
        detalhe = '';
      }
      const erro = new Error(
        detalhe
          ? `Erro no Supabase (${resposta.status}): ${detalhe}`
          : `Erro ao comunicar com o Supabase (HTTP ${resposta.status}).`
      );
      erro.status = resposta.status;
      throw erro;
    }

    if (resposta.status === 204) {
      return null;
    }

    const texto = await resposta.text();
    return texto ? JSON.parse(texto) : null;
  } catch (erro) {
    if (erro?.name === 'AbortError') {
      throw new Error('Tempo esgotado ao conectar no Supabase. Os dados continuam salvos localmente.');
    }
    throw erro;
  } finally {
    clearTimeout(temporizador);
  }
}

/**
 * Converte uma linha vinda do PostgreSQL (snake_case) para o modelo usado nas telas (camelCase).
 */
function linhaParaCompra(linha) {
  return {
    id: String(linha.id),
    nome: String(linha.nome || ''),
    marca: String(linha.marca || ''),
    mercado: String(linha.mercado || ''),
    preco: Number(linha.preco),
    conteudo: Number(linha.conteudo),
    unidade: String(linha.unidade || 'un'),
    codigoBarras: String(linha.codigo_barras || ''),
    data: String(linha.data || '').slice(0, 10),
  };
}

/**
 * Converte uma compra do app (camelCase) para o formato esperado pela tabela public.compras.
 * O user_id é vinculado explicitamente ao usuário autenticado (validado também pelo RLS).
 */
function compraParaLinha(compra, userId) {
  return {
    id: compra.id,
    user_id: userId,
    nome: compra.nome,
    marca: compra.marca || '',
    mercado: compra.mercado,
    preco: Number(compra.preco),
    conteudo: Number(compra.conteudo),
    unidade: compra.unidade,
    codigo_barras: compra.codigoBarras || '',
    data: compra.data,
  };
}

/**
 * Busca todas as compras do usuário autenticado (o RLS filtra automaticamente por auth.uid()).
 */
export async function listarComprasRemotas(accessToken) {
  const linhas = await requisicaoSupabase('compras?select=*&order=data.desc,criado_em.desc', {
    accessToken,
  });
  return Array.isArray(linhas) ? linhas.map(linhaParaCompra) : [];
}

/**
 * Insere ou atualiza (upsert) uma compra do usuário autenticado no Supabase.
 */
export async function salvarCompraRemota(compra, accessToken, userId) {
  const resultado = await requisicaoSupabase('compras?on_conflict=id', {
    method: 'POST',
    accessToken,
    headers: {
      Prefer: 'resolution=merge-duplicates,return=representation',
    },
    body: [compraParaLinha(compra, userId)],
  });

  if (Array.isArray(resultado) && resultado[0]) {
    return linhaParaCompra(resultado[0]);
  }
  return compra;
}

/**
 * Envia várias compras de uma vez (útil para sincronizar registros feitos offline).
 */
export async function enviarComprasEmLote(listaCompras, accessToken, userId) {
  if (!Array.isArray(listaCompras) || listaCompras.length === 0) {
    return;
  }

  await requisicaoSupabase('compras?on_conflict=id', {
    method: 'POST',
    accessToken,
    headers: {
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: listaCompras.map((compra) => compraParaLinha(compra, userId)),
  });
}

/**
 * Remove uma compra específica do usuário autenticado no Supabase.
 */
export async function removerCompraRemota(idCompra, accessToken) {
  const idSeguro = encodeURIComponent(String(idCompra));
  await requisicaoSupabase(`compras?id=eq.${idSeguro}`, {
    method: 'DELETE',
    accessToken,
    headers: {
      Prefer: 'return=minimal',
    },
  });
}

/**
 * Lê o valor do orçamento mensal do usuário autenticado na tabela public.orcamentos.
 */
export async function buscarOrcamentoRemoto(accessToken, userId) {
  const idSeguro = encodeURIComponent(String(userId));
  const linhas = await requisicaoSupabase(
    `orcamentos?user_id=eq.${idSeguro}&select=valor`,
    { accessToken }
  );
  if (Array.isArray(linhas) && linhas[0]) {
    const valor = Number(linhas[0].valor);
    return Number.isFinite(valor) && valor > 0 ? valor : 0;
  }
  return 0;
}

/**
 * Salva (upsert) o orçamento mensal do usuário autenticado na tabela public.orcamentos.
 */
export async function salvarOrcamentoRemoto(valor, accessToken, userId) {
  const valorSeguro = Number.isFinite(valor) && valor > 0 ? Number(valor) : 0;
  await requisicaoSupabase('orcamentos?on_conflict=user_id', {
    method: 'POST',
    accessToken,
    headers: {
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: [
      {
        user_id: userId,
        valor: valorSeguro,
        atualizado_em: new Date().toISOString(),
      },
    ],
  });
}

/**
 * Busca a lista de mercados cadastrada na tabela public.mercados do Supabase.
 */
export async function listarMercadosRemotos(accessToken) {
  const linhas = await requisicaoSupabase(
    'mercados?ativo=eq.true&select=*&order=bairro.asc,nome.asc',
    { accessToken }
  );
  if (!Array.isArray(linhas)) {
    return [];
  }

  return linhas.map((linha) => ({
    id: String(linha.id),
    nome: String(linha.nome || ''),
    rede: String(linha.rede || ''),
    bairro: String(linha.bairro || ''),
    endereco: String(linha.endereco || ''),
    horario: String(linha.horario || ''),
    telefone: String(linha.telefone || ''),
    latitude: Number(linha.latitude),
    longitude: Number(linha.longitude),
  }));
}

/**
 * Tenta atualizar um mercado na tabela public.mercados do Supabase (quando permitido pelo RLS).
 */
export async function atualizarMercadoRemoto(mercado, accessToken) {
  const idSeguro = encodeURIComponent(String(mercado.id));
  await requisicaoSupabase(`mercados?id=eq.${idSeguro}`, {
    method: 'PATCH',
    accessToken,
    headers: {
      Prefer: 'return=minimal',
    },
    body: {
      nome: String(mercado.nome || '').trim(),
      rede: String(mercado.rede || '').trim(),
      bairro: String(mercado.bairro || '').trim(),
      endereco: String(mercado.endereco || '').trim(),
      horario: String(mercado.horario || '').trim(),
      telefone: String(mercado.telefone || '').trim(),
      latitude: Number.isFinite(Number(mercado.latitude)) ? Number(mercado.latitude) : 0,
      longitude: Number.isFinite(Number(mercado.longitude)) ? Number(mercado.longitude) : 0,
    },
  });
}

/**
 * Converte uma linha da tabela public.produtos_codigo_barras para o formato usado no app.
 */
function linhaParaProdutoCodigoBarras(linha) {
  return {
    codigoBarras: String(linha.codigo_barras || ''),
    nome: String(linha.nome || ''),
    marca: String(linha.marca || ''),
    conteudoPadrao: Number(linha.conteudo_padrao),
    unidadePadrao: String(linha.unidade_padrao || 'un'),
    unidadeBase: String(linha.unidade_base || 'un'),
    ultimoPreco: Number(linha.ultimo_preco),
    ultimoPrecoBase: Number(linha.ultimo_preco_base),
    precoBaseAnterior:
      linha.preco_base_anterior !== null && linha.preco_base_anterior !== undefined
        ? Number(linha.preco_base_anterior)
        : null,
    variacaoPercentual:
      linha.variacao_percentual !== null && linha.variacao_percentual !== undefined
        ? Number(linha.variacao_percentual)
        : null,
    menorPrecoBase: Number(linha.menor_preco_base),
    maiorPrecoBase: Number(linha.maior_preco_base),
    ultimoMercado: String(linha.ultimo_mercado || ''),
    melhorMercado: String(linha.melhor_mercado || ''),
    totalRegistros: Number(linha.total_registros || 0),
    ultimaData: String(linha.ultima_data || '').slice(0, 10),
    atualizadoEm: String(linha.atualizado_em || ''),
  };
}

/**
 * Lista todos os produtos cadastrados por código de barras do usuário autenticado
 * na tabela public.produtos_codigo_barras (atualizada automaticamente via trigger).
 */
export async function listarProdutosCodigoBarrasRemotos(accessToken) {
  const linhas = await requisicaoSupabase(
    'produtos_codigo_barras?ativo=eq.true&select=*&order=atualizado_em.desc',
    { accessToken }
  );
  return Array.isArray(linhas) ? linhas.map(linhaParaProdutoCodigoBarras) : [];
}

/**
 * Consulta um produto específico pelo código de barras na tabela public.produtos_codigo_barras.
 */
export async function buscarProdutoCodigoBarrasRemoto(codigoBarras, accessToken) {
  const codigoLimpo = encodeURIComponent(String(codigoBarras || '').replace(/\D/g, ''));
  if (!codigoLimpo) {
    return null;
  }

  const linhas = await requisicaoSupabase(
    `produtos_codigo_barras?codigo_barras=eq.${codigoLimpo}&ativo=eq.true&select=*&limit=1`,
    { accessToken }
  );

  if (Array.isArray(linhas) && linhas[0]) {
    return linhaParaProdutoCodigoBarras(linhas[0]);
  }
  return null;
}
