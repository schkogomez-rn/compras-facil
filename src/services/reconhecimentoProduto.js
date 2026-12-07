/**
 * Arquivo: src/services/reconhecimentoProduto.js
 * Papel na arquitetura: Camada de serviço de reconhecimento visual de produtos via API do Gemini
 * (visão multimodal) + correspondência inteligente com o catálogo cadastrado do usuário.
 * Conceitos demonstrados: Consumo de API REST multimodal com base64, JSON estruturado,
 * timeout com AbortController, fallback de modelo e normalização de unidades/quantidades.
 */

import { UNIDADES_DISPONIVEIS } from '../utils/preco';

const GEMINI_API_KEY = String(process.env.EXPO_PUBLIC_GEMINI_API_KEY || '').trim();
const GEMINI_MODELO_CONFIGURADO = String(process.env.EXPO_PUBLIC_GEMINI_MODEL || '').trim();
const MODELOS_FALLBACK = [
  ...(GEMINI_MODELO_CONFIGURADO ? [GEMINI_MODELO_CONFIGURADO] : []),
  'gemini-flash-latest',
  'gemini-2.5-flash',
  'gemini-2.0-flash',
];
const TEMPO_LIMITE_MS = 30000;

const CODIGOS_UNIDADES_VALIDOS = new Set(UNIDADES_DISPONIVEIS.map((item) => item.codigo));

const PROMPT_RECONHECIMENTO = `Você é um assistente especialista em produtos de supermercado no Brasil.
Analise a imagem enviada e foque EXCLUSIVAMENTE no PRODUTO PRINCIPAL EM DESTAQUE no centro da foto (ignore produtos secundários ao fundo ou nas bordas).

Retorne APENAS um objeto JSON válido (sem markdown, sem comentários) seguindo exatamente este formato:
{
  "encontrado": true,
  "nome": "Nome claro do produto em português (ex.: Café torrado e moído, Leite UHT integral, Arroz branco tipo 1, Banana prata)",
  "marca": "Marca visível na embalagem ou string vazia",
  "conteudo": 500,
  "unidade": "g",
  "precoEtiqueta": null,
  "codigoBarras": "",
  "confianca": "alta",
  "observacao": "Resumo curto de 1 frase do que foi identificado no destaque."
}

Regras obrigatórias:
- "encontrado": false se não houver nenhum produto identificável no centro da imagem.
- "nome": inclua o tipo/variação principal do produto (sem repetir a marca, se a marca já estiver em "marca").
- "conteudo": número positivo referente ao peso, volume ou quantidade da embalagem (ex.: 500 para 500g, 1 para 1L, 12 para pacote c/ 12), ou null se não for visível.
- "unidade": use APENAS um destes valores exatos: "un", "kg", "g", "L", "ml", "pct", "cx", "dz". Se for hortifrúti/carne a granel sem peso impresso, use "kg" e conteudo null.
- "precoEtiqueta": número decimal (ex.: 14.90) SOMENTE se houver uma etiqueta de preço legível claramente associada ao produto em destaque; caso contrário, null.
- "codigoBarras": apenas dígitos (8 a 14 números) se um código EAN/UPC estiver legível na imagem; caso contrário, "".
- "confianca": "alta", "media" ou "baixa".`;

/**
 * Informa se a chave da API do Gemini foi configurada no arquivo .env.
 */
export function geminiEstaConfigurado() {
  return Boolean(
    GEMINI_API_KEY &&
      !GEMINI_API_KEY.includes('SUA_CHAVE') &&
      !GEMINI_API_KEY.includes('COLE_SUA_CHAVE') &&
      GEMINI_API_KEY.length >= 15
  );
}

/**
 * Normaliza texto para comparação tolerante a acentos, pontuação e maiúsculas.
 */
function normalizarTextoComparacao(texto) {
  return String(texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const PALAVRAS_IGNORADAS = new Set([
  'de',
  'da',
  'do',
  'das',
  'dos',
  'com',
  'sem',
  'para',
  'por',
  'em',
  'kg',
  'gr',
  'ml',
  'lt',
  'un',
  'pct',
  'cx',
  'tp',
  'tp1',
  'tipo',
  'resf',
  'cong',
]);

function extrairTokensSignificativos(texto) {
  return normalizarTextoComparacao(texto)
    .split(' ')
    .filter((token) => token.length >= 2 && !PALAVRAS_IGNORADAS.has(token) && !/^\d+$/.test(token));
}

/**
 * Converte uma unidade textual variada ("litros", "gr", "und", etc.) para um código suportado pelo app.
 */
export function normalizarUnidade(unidadeBruta) {
  const texto = String(unidadeBruta || '').trim();
  if (CODIGOS_UNIDADES_VALIDOS.has(texto)) {
    return texto;
  }

  const lower = texto.toLowerCase();
  if (lower === 'l' || lower === 'lt' || lower === 'litro' || lower === 'litros') return 'L';
  if (lower === 'ml' || lower === 'mililitro' || lower === 'mililitros') return 'ml';
  if (lower === 'g' || lower === 'gr' || lower === 'grama' || lower === 'gramas') return 'g';
  if (lower === 'kg' || lower === 'quilo' || lower === 'quilos' || lower === 'kilo') return 'kg';
  if (lower === 'pct' || lower === 'pacote' || lower === 'pacotes') return 'pct';
  if (lower === 'cx' || lower === 'caixa' || lower === 'caixas') return 'cx';
  if (lower === 'dz' || lower === 'duzia' || lower === 'dúzia') return 'dz';
  if (lower === 'un' || lower === 'und' || lower === 'unid' || lower === 'unidade' || lower === 'unidades') {
    return 'un';
  }
  return '';
}

/**
 * Extrai quantidade numérica e unidade de textos como "500 g", "1,5 L", "250ml" ou "c/ 12 un".
 */
export function extrairQuantidadeUnidadeDeTexto(texto) {
  const bruto = String(texto || '').trim();
  if (!bruto) {
    return { conteudo: null, unidade: '' };
  }

  const match = bruto.match(/(\d+(?:[.,]\d+)?)\s*(kg|g|gr|ml|l|lt|litros?|un|und|unid|unidades?|pct|pacotes?|cx|caixas?|dz)\b/i);
  if (!match) {
    return { conteudo: null, unidade: '' };
  }

  const numero = Number(match[1].replace(',', '.'));
  const unidade = normalizarUnidade(match[2]);

  if (!Number.isFinite(numero) || numero <= 0 || !unidade) {
    return { conteudo: null, unidade: '' };
  }

  return { conteudo: numero, unidade };
}

/**
 * Tenta vincular o produto reconhecido (por IA ou código de barras) a um item já cadastrado
 * no histórico do usuário, primeiro por EAN exato e depois por similaridade de nome e marca.
 */
export function encontrarProdutoNoCatalogo(dadosReconhecidos, produtosCadastrados = []) {
  if (!dadosReconhecidos || !Array.isArray(produtosCadastrados) || produtosCadastrados.length === 0) {
    return null;
  }

  const eanLimpo = String(dadosReconhecidos.codigoBarras || '').replace(/\D/g, '');
  if (eanLimpo.length >= 8) {
    const porEan = produtosCadastrados.find((item) => item.codigoBarras === eanLimpo);
    if (porEan) {
      return porEan;
    }
  }

  const tokensBusca = new Set(
    extrairTokensSignificativos(`${dadosReconhecidos.nome || ''} ${dadosReconhecidos.marca || ''}`)
  );
  if (tokensBusca.size === 0) {
    return null;
  }

  const marcaReconhecida = normalizarTextoComparacao(dadosReconhecidos.marca || '');
  let melhorCandidato = null;
  let melhorPontuacao = 0;

  for (const item of produtosCadastrados) {
    const tokensItem = extrairTokensSignificativos(`${item.nome || ''} ${item.marca || ''}`);
    if (tokensItem.length === 0) {
      continue;
    }

    let acertos = 0;
    for (const token of tokensBusca) {
      if (tokensItem.some((t) => t === token || (token.length >= 4 && t.includes(token)) || (t.length >= 4 && token.includes(t)))) {
        acertos += 1;
      }
    }

    if (acertos === 0) {
      continue;
    }

    const coberturaBusca = acertos / tokensBusca.size;
    const coberturaItem = acertos / tokensItem.length;
    let pontuacao = coberturaBusca * 0.65 + coberturaItem * 0.35;

    if (marcaReconhecida) {
      const textoItemNorm = normalizarTextoComparacao(`${item.nome || ''} ${item.marca || ''}`);
      if (textoItemNorm.includes(marcaReconhecida)) {
        pontuacao += 0.2;
      }
    }

    if (pontuacao > melhorPontuacao) {
      melhorPontuacao = pontuacao;
      melhorCandidato = item;
    }
  }

  // Exige correspondência consistente para evitar falsos positivos entre produtos diferentes.
  return melhorPontuacao >= 0.55 ? melhorCandidato : null;
}

/**
 * Extrai e faz parse seguro do JSON retornado pelo Gemini (mesmo se vier envolvido em blocos ```json).
 */
function interpretarRespostaJson(textoResposta) {
  const limpo = String(textoResposta || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  if (!limpo) {
    return null;
  }

  try {
    return JSON.parse(limpo);
  } catch {
    const inicio = limpo.indexOf('{');
    const fim = limpo.lastIndexOf('}');
    if (inicio !== -1 && fim > inicio) {
      try {
        return JSON.parse(limpo.slice(inicio, fim + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function chamarGeminiModelo(modelo, base64Limpo, signal) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    modelo
  )}:generateContent`;

  const resposta = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-goog-api-key': GEMINI_API_KEY,
    },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [
            { text: PROMPT_RECONHECIMENTO },
            {
              inline_data: {
                mime_type: 'image/jpeg',
                data: base64Limpo,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.15,
        responseMimeType: 'application/json',
      },
    }),
    signal,
  });

  return resposta;
}

/**
 * Envia a foto capturada pela câmera (com o produto em destaque) para a API do Gemini Vision
 * e retorna os dados estruturados do produto + correspondência opcional no histórico do usuário.
 */
export async function reconhecerProdutoPorImagem(base64Imagem, produtosCadastrados = []) {
  if (!geminiEstaConfigurado()) {
    const erro = new Error(
      'Chave do Gemini não configurada. Adicione EXPO_PUBLIC_GEMINI_API_KEY no arquivo .env e reinicie o Expo.'
    );
    erro.codigo = 'CHAVE_NAO_CONFIGURADA';
    throw erro;
  }

  const base64Limpo = String(base64Imagem || '').replace(/^data:image\/\w+;base64,/, '').trim();
  if (!base64Limpo) {
    throw new Error('Não foi possível capturar a imagem da câmera. Tente novamente.');
  }

  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), TEMPO_LIMITE_MS);

  try {
    const modelosUnicos = Array.from(new Set(MODELOS_FALLBACK));
    let resposta = null;
    let ultimoErroMensagem = '';

    for (let i = 0; i < modelosUnicos.length; i += 1) {
      const modeloAtual = modelosUnicos[i];
      resposta = await chamarGeminiModelo(modeloAtual, base64Limpo, controlador.signal);

      if (resposta.ok) {
        break;
      }

      let detalhe = '';
      try {
        const erroJson = await resposta.json();
        detalhe = erroJson?.error?.message || '';
      } catch {
        detalhe = '';
      }

      ultimoErroMensagem = detalhe || `HTTP ${resposta.status}`;

      // Se o modelo não existir ou estiver indisponível (404), tenta o próximo fallback.
      const tentarProximo = resposta.status === 404 && i < modelosUnicos.length - 1;
      if (!tentarProximo) {
        if (resposta.status === 400 || resposta.status === 401 || resposta.status === 403) {
          throw new Error(
            detalhe
              ? `Chave do Gemini inválida ou sem permissão: ${detalhe}`
              : 'Verifique se a EXPO_PUBLIC_GEMINI_API_KEY no arquivo .env está correta.'
          );
        }
        if (resposta.status === 429) {
          throw new Error(
            'Limite temporário da API do Gemini atingido. Aguarde alguns segundos e tente novamente.'
          );
        }
        throw new Error(`Falha ao analisar a imagem (${ultimoErroMensagem}).`);
      }
    }

    if (!resposta || !resposta.ok) {
      throw new Error(`Não foi possível consultar o serviço de reconhecimento (${ultimoErroMensagem}).`);
    }

    const dadosApi = await resposta.json();
    const textoBruto =
      dadosApi?.candidates?.[0]?.content?.parts
        ?.map((parte) => parte?.text || '')
        .join('')
        .trim() || '';

    const json = interpretarRespostaJson(textoBruto);
    if (!json || typeof json !== 'object') {
      throw new Error(
        'A análise retornou um formato inesperado. Centralize melhor o produto e tente novamente.'
      );
    }

    const nome = String(json.nome || '').trim();
    const marca = String(json.marca || '').trim();
    const encontrado = Boolean(json.encontrado) && Boolean(nome || marca);

    if (!encontrado) {
      return {
        encontrado: false,
        nome: '',
        marca: '',
        conteudo: null,
        unidade: '',
        precoEtiqueta: null,
        codigoBarras: '',
        confianca: 'baixa',
        observacao:
          String(json.observacao || '').trim() ||
          'Nenhum produto claramente visível no quadro em destaque. Aproxime o rótulo e tente novamente.',
        produtoCadastrado: null,
      };
    }

    const conteudoNum = Number(json.conteudo);
    let conteudo = Number.isFinite(conteudoNum) && conteudoNum > 0 ? conteudoNum : null;
    let unidade = normalizarUnidade(json.unidade);

    // Se o modelo colocou o peso no nome (ex.: "Café 500g") sem separar em conteudo/unidade, tenta extrair.
    if ((!conteudo || !unidade) && nome) {
      const extraido = extrairQuantidadeUnidadeDeTexto(nome);
      if (!conteudo && extraido.conteudo) conteudo = extraido.conteudo;
      if (!unidade && extraido.unidade) unidade = extraido.unidade;
    }

    const precoNum = Number(json.precoEtiqueta);
    const precoEtiqueta = Number.isFinite(precoNum) && precoNum > 0 ? precoNum : null;
    const codigoBarras = String(json.codigoBarras || '').replace(/\D/g, '');
    const confiancaBruta = String(json.confianca || 'media').toLowerCase();
    const confianca =
      confiancaBruta === 'alta' || confiancaBruta === 'media' || confiancaBruta === 'baixa'
        ? confiancaBruta
        : 'media';

    const resultado = {
      encontrado: true,
      nome,
      marca,
      conteudo,
      unidade: unidade || 'un',
      precoEtiqueta,
      codigoBarras: codigoBarras.length >= 8 ? codigoBarras : '',
      confianca,
      observacao: String(json.observacao || '').trim(),
      origem: 'ia',
    };

    const produtoCadastrado = encontrarProdutoNoCatalogo(resultado, produtosCadastrados);

    return {
      ...resultado,
      produtoCadastrado,
    };
  } catch (erro) {
    if (erro?.name === 'AbortError') {
      throw new Error(
        'A análise demorou demais. Verifique a conexão com a internet e tente novamente.'
      );
    }
    throw erro;
  } finally {
    clearTimeout(temporizador);
  }
}
