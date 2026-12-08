/**
 * Arquivo: src/services/reconhecimentoProduto.js
 * Papel na arquitetura: Camada de serviço de reconhecimento visual + leitura de textos (OCR)
 * de produtos via API multimodal do Gemini, com dedução de nome do produto, marca/fabricante,
 * peso/unidade, preço em etiqueta, código de barras, supermercado e cruzamento automático
 * com produtos semelhantes já cadastrados.
 * Conceitos demonstrados: API REST multimodal (visão + OCR), dedução estruturada em JSON,
 * pós-processamento determinístico de textos lidos, busca por similaridade e normalização.
 */

import { UNIDADES_DISPONIVEIS } from '../utils/preco';

const GEMINI_API_KEY = String(process.env.EXPO_PUBLIC_GEMINI_API_KEY || '').trim();
const GEMINI_MODELO_CONFIGURADO = String(process.env.EXPO_PUBLIC_GEMINI_MODEL || '').trim();
const MODELOS_FALLBACK = [
  ...(GEMINI_MODELO_CONFIGURADO ? [GEMINI_MODELO_CONFIGURADO] : []),
  'gemini-flash-lite-latest',
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.6-flash',
  'gemini-flash-latest',
];
const TEMPO_LIMITE_POR_MODELO_MS = 18000;
const STATUS_TENTAR_PROXIMO_MODELO = new Set([404, 429, 500, 502, 503, 504]);

const CODIGOS_UNIDADES_VALIDOS = new Set(UNIDADES_DISPONIVEIS.map((item) => item.codigo));

const PROMPT_BASE_RECONHECIMENTO = `Você é um especialista em leitura visual (OCR) e identificação de produtos de supermercado no Brasil.
Analise cuidadosamente a imagem enviada focando no OBJETO / PRODUTO PRINCIPAL EM DESTAQUE no centro da foto (embalagem, rótulo, garrafa, caixa, hortifrúti, etiqueta de prateleira ou código de barras).

SIGA ESTAS 2 ETAPAS INTERNAS ANTES DE RESPONDER:
1) LEITURA DE TEXTOS (OCR): leia todos os textos legíveis no produto em destaque e em sua etiqueta próxima (título do rótulo, logotipo, marca, fabricante/indústria, sabor/tipo, peso líquido/volume/quantidade, preço na etiqueta, código EAN e eventual nome do mercado).
2) DEDUÇÃO INTELIGENTE: combinando o objeto visual + os textos lidos, deduza o nome completo do produto, a marca comercial, o fabricante/indústria (quando reconhecível pelo rótulo ou marca conhecida no Brasil), a embalagem (conteúdo + unidade), o preço e o mercado.

Retorne APENAS um objeto JSON válido (sem markdown, sem comentários) seguindo exatamente este formato:
{
  "encontrado": true,
  "objetoVisual": "Descrição curta do objeto/embalagem visto na foto (ex.: Pacote de café torrado a vácuo, Garrafa PET de refrigerante)",
  "textosLidos": ["Texto 1 lido na embalagem", "Texto 2", "Peso/Preço lido"],
  "nome": "Nome claro e completo do produto em português (ex.: Café torrado e moído tradicional, Leite UHT integral, Detergente líquido limão)",
  "marca": "Marca comercial principal (ex.: Pilão, Ninho, Santa Clara, Soya, Veja, Ypê) ou string vazia",
  "fabricante": "Nome do fabricante/indústria se visível no rótulo ou deduzível com segurança (ex.: Nestlé, JDE, Bunge, 3corações, Unilever, Química Amparo) ou string vazia",
  "conteudo": 500,
  "unidade": "g",
  "precoEtiqueta": null,
  "codigoBarras": "",
  "mercado": "",
  "confianca": "alta",
  "observacao": "Resumo curto de 1 frase explicando o que foi lido e deduzido na imagem."
}

Regras obrigatórias:
- "encontrado": false SOMENTE se não houver nenhum objeto, produto, embalagem ou etiqueta identificável no centro da imagem.
- "textosLidos": array com até 10 trechos curtos de textos efetivamente lidos na imagem (títulos, marcas, pesos, preços, fabricante). Se não houver texto (ex.: fruta avulsa), retorne [].
- "nome": sempre deduza um nome útil para cadastro no supermercado em português, incluindo tipo/sabor/variação (ex.: "Arroz branco tipo 1", "Biscoito recheado chocolate", "Banana prata"). Evite duplicar a marca se ela já estiver em "marca".
- "marca": priorize a marca comercial destacada na frente da embalagem. Se apenas o fabricante aparecer, preencha tanto "marca" quanto "fabricante".
- "fabricante": extraia de textos como "Fabricado por...", "Ind. Bras.", selos ou deduza com segurança quando a marca pertencer a fabricante conhecido; se incerto, deixe "".
- "conteudo": número positivo do peso líquido, volume ou quantidade (ex.: 500 para 500g, 1 para 1L, 1.5 para 1,5L, 12 para pacote c/ 12). Se for multipack (ex.: "6 x 350 ml"), informe o total (2100) ou a quantidade total correspondente à unidade escolhida. Se não houver peso impresso em item a granel, use null.
- "unidade": use APENAS um destes valores exatos: "un", "kg", "g", "L", "ml", "pct", "cx", "dz". Se for hortifrúti/carne a granel sem peso impresso, use "kg" e conteudo null. Se não for possível deduzir, use "".
- "precoEtiqueta": número decimal (ex.: 14.90) SOMENTE se houver preço legível claramente ligado ao produto em destaque (se houver preço normal e promocional, prefira o menor/promocional); caso contrário, null.
- "codigoBarras": apenas dígitos (8 a 14 números) se um código EAN/UPC estiver legível na imagem; caso contrário, "".
- "mercado": nome do supermercado SOMENTE se estiver escrito em etiqueta de prateleira, cartaz ou sacola na foto; caso contrário, "".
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
export function normalizarTextoComparacao(texto) {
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
  'na',
  'no',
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
  'pet',
  'bdj',
  'sun',
  'peso',
  'liq',
  'liquido',
  'contem',
  'c',
  's',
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
 * Extrai quantidade numérica e unidade de textos como "500 g", "1,5 L", "250ml",
 * multipacks "6 x 350 ml" ou "c/ 12 un".
 */
export function extrairQuantidadeUnidadeDeTexto(texto) {
  const bruto = String(texto || '').trim();
  if (!bruto) {
    return { conteudo: null, unidade: '' };
  }

  // Multipack: ex. "6 x 350 ml", "12x200g", "3 x 1 L"
  const matchMulti = bruto.match(
    /(\d+)\s*[xX×]\s*(\d+(?:[.,]\d+)?)\s*(kg|g|gr|ml|l|lt|litros?|un|und|unid|unidades?)\b/i
  );
  if (matchMulti) {
    const fator = Number(matchMulti[1]);
    const porUnidade = Number(matchMulti[2].replace(',', '.'));
    const unidade = normalizarUnidade(matchMulti[3]);
    const total = Number((fator * porUnidade).toFixed(3));
    if (Number.isFinite(total) && total > 0 && unidade) {
      return { conteudo: total, unidade };
    }
  }

  const match = bruto.match(
    /(\d+(?:[.,]\d+)?)\s*(kg|g|gr|ml|l|lt|litros?|un|und|unid|unidades?|pct|pacotes?|cx|caixas?|dz)\b/i
  );
  if (match) {
    const numero = Number(match[1].replace(',', '.'));
    const unidade = normalizarUnidade(match[2]);
    if (Number.isFinite(numero) && numero > 0 && unidade) {
      return { conteudo: numero, unidade };
    }
  }

  // Padrão brasileiro comum em pacotes: "c/ 12", "com 30", "leve 4 pague 3"
  const matchPack = bruto.match(/(?:c\/|com|cont[eé]m)\s*(\d+)\s*(?:un|und|rolos?|saches?|unidades?)?\b/i);
  if (matchPack) {
    const numero = Number(matchPack[1]);
    if (Number.isFinite(numero) && numero > 0) {
      return { conteudo: numero, unidade: 'un' };
    }
  }

  return { conteudo: null, unidade: '' };
}

/**
 * Extrai preço em reais (ex.: "R$ 14,90", "POR 9,99", "19,95") a partir dos textos lidos na imagem.
 */
export function extrairPrecoDeTextosLidos(textosLidos = []) {
  const textoUnido = Array.isArray(textosLidos) ? textosLidos.join(' | ') : String(textosLidos || '');
  if (!textoUnido.trim()) {
    return null;
  }

  // Prioriza valores explícitos com "R$" ou palavras de preço ("por", "oferta", "preço").
  const regexExplicito = /(?:r\$\s*|por\s+|oferta\s+|pre[çc]o\s*:?\s*)(\d{1,4}[.,]\d{2})\b/gi;
  const candidatos = [];
  let match = regexExplicito.exec(textoUnido);
  while (match) {
    const valor = Number(match[1].replace(',', '.'));
    if (Number.isFinite(valor) && valor > 0.1 && valor < 5000) {
      candidatos.push(valor);
    }
    match = regexExplicito.exec(textoUnido);
  }

  if (candidatos.length > 0) {
    // Em etiquetas com "De R$ X por R$ Y", o menor valor costuma ser o preço promocional vigente.
    return Math.min(...candidatos);
  }

  return null;
}

/**
 * Extrai código de barras numérico (8 a 14 dígitos, padrão EAN/UPC) a partir dos textos lidos na imagem.
 */
export function extrairCodigoBarrasDeTextosLidos(textosLidos = []) {
  const textoUnido = Array.isArray(textosLidos) ? textosLidos.join(' ') : String(textosLidos || '');
  if (!textoUnido.trim()) {
    return '';
  }

  // Junta dígitos separados por espaços curtos típicos de EAN impresso (ex.: "7 891000 100103").
  const candidatosEspacados = textoUnido.match(/(?:\d[\s-]?){8,14}/g) || [];
  for (const bruto of candidatosEspacados) {
    const limpo = bruto.replace(/\D/g, '');
    if (limpo.length === 13 || limpo.length === 12 || limpo.length === 8 || limpo.length === 14) {
      return limpo;
    }
  }
  return '';
}

/**
 * Tenta deduzir o supermercado a partir do nome lido pela IA ou dos textos transcritos da etiqueta,
 * comparando com a lista de mercados cadastrados no app.
 */
export function deduzirMercadoDeTextos(mercadoSugerido = '', textosLidos = [], mercados = []) {
  const textoCombinado = normalizarTextoComparacao(
    [mercadoSugerido, ...(Array.isArray(textosLidos) ? textosLidos : [])].filter(Boolean).join(' ')
  );
  if (!textoCombinado) {
    return '';
  }

  if (Array.isArray(mercados) && mercados.length > 0) {
    // 1) Correspondência pelo nome completo ou parcial do mercado cadastrado.
    for (const item of mercados) {
      const nomeMercadoNorm = normalizarTextoComparacao(item?.nome || '');
      const redeNorm = normalizarTextoComparacao(item?.rede || '');
      if (nomeMercadoNorm && textoCombinado.includes(nomeMercadoNorm)) {
        return item.nome;
      }
      if (mercadoSugerido && nomeMercadoNorm && nomeMercadoNorm.includes(normalizarTextoComparacao(mercadoSugerido))) {
        return item.nome;
      }
      if (redeNorm && redeNorm.length >= 4 && textoCombinado.includes(redeNorm)) {
        return item.nome;
      }
    }
  }

  return String(mercadoSugerido || '').trim();
}

/**
 * Deduz informações faltantes (peso, unidade, preço, código EAN, fabricante e mercado)
 * fazendo pós-processamento determinístico sobre os textos lidos (OCR) da imagem.
 */
export function deduzirDadosComplementaresDeTextos(dadosIniciais = {}, mercados = []) {
  const textosLidos = Array.isArray(dadosIniciais.textosLidos)
    ? dadosIniciais.textosLidos.map((t) => String(t || '').trim()).filter(Boolean).slice(0, 12)
    : [];
  const textoConsolidado = [dadosIniciais.nome, dadosIniciais.marca, dadosIniciais.fabricante, ...textosLidos]
    .filter(Boolean)
    .join(' ');

  let nome = String(dadosIniciais.nome || '').trim();
  let marca = String(dadosIniciais.marca || '').trim();
  const fabricante = String(dadosIniciais.fabricante || '').trim();

  // Se o fabricante foi identificado e a marca veio vazia, aproveita o fabricante no campo Marca.
  if (!marca && fabricante) {
    marca = fabricante;
  }

  // Se o nome veio vazio mas houve leitura de textos ou descrição do objeto, deduz um nome inicial.
  if (!nome) {
    const primeiroTextoUtil = textosLidos.find(
      (t) =>
        t.length >= 3 &&
        !/^(?:r\$\s*)?\d+[.,]\d{2}$/i.test(t) &&
        !/^\d{8,14}$/.test(t.replace(/\D/g, ''))
    );
    nome = primeiroTextoUtil || String(dadosIniciais.objetoVisual || '').trim();
  }

  let conteudo =
    Number.isFinite(Number(dadosIniciais.conteudo)) && Number(dadosIniciais.conteudo) > 0
      ? Number(dadosIniciais.conteudo)
      : null;
  let unidade = normalizarUnidade(dadosIniciais.unidade);

  if (!conteudo || !unidade) {
    const extraido = extrairQuantidadeUnidadeDeTexto(textoConsolidado);
    if (!conteudo && extraido.conteudo) conteudo = extraido.conteudo;
    if (!unidade && extraido.unidade) unidade = extraido.unidade;
  }

  let precoEtiqueta =
    Number.isFinite(Number(dadosIniciais.precoEtiqueta)) && Number(dadosIniciais.precoEtiqueta) > 0
      ? Number(dadosIniciais.precoEtiqueta)
      : null;
  if (!precoEtiqueta && textosLidos.length > 0) {
    precoEtiqueta = extrairPrecoDeTextosLidos(textosLidos);
  }

  let codigoBarras = String(dadosIniciais.codigoBarras || '').replace(/\D/g, '');
  if (codigoBarras.length < 8 && textosLidos.length > 0) {
    codigoBarras = extrairCodigoBarrasDeTextosLidos(textosLidos);
  }

  const mercado = deduzirMercadoDeTextos(dadosIniciais.mercado || '', textosLidos, mercados);

  return {
    nome,
    marca,
    fabricante,
    conteudo,
    unidade,
    precoEtiqueta,
    codigoBarras: codigoBarras.length >= 8 ? codigoBarras : '',
    mercado,
    textosLidos,
  };
}

/**
 * Busca produtos semelhantes já cadastrados no catálogo do usuário, ordenados por relevância.
 * Usa nome, marca, fabricante, código de barras e textos lidos (OCR) para ampliar a precisão.
 * Retorna lista de { produto, pontuacao, tipoCorrespondencia: 'ean_exato' | 'exato' | 'semelhante' }.
 */
export function encontrarProdutosSemelhantesNoCatalogo(
  dadosBusca,
  produtosCadastrados = [],
  limite = 4
) {
  if (!dadosBusca || !Array.isArray(produtosCadastrados) || produtosCadastrados.length === 0) {
    return [];
  }

  const eanLimpo = String(dadosBusca.codigoBarras || '').replace(/\D/g, '');
  const nomeNorm = normalizarTextoComparacao(dadosBusca.nome || '');
  const marcaNorm = normalizarTextoComparacao(dadosBusca.marca || '');
  const fabricanteNorm = normalizarTextoComparacao(dadosBusca.fabricante || '');
  const textosExtras = Array.isArray(dadosBusca.textosLidos)
    ? dadosBusca.textosLidos.slice(0, 6).join(' ')
    : '';
  const tokensBusca = Array.from(
    new Set(
      extrairTokensSignificativos(
        `${dadosBusca.nome || ''} ${dadosBusca.marca || ''} ${dadosBusca.fabricante || ''} ${textosExtras}`
      )
    )
  );

  const candidatos = [];

  for (const item of produtosCadastrados) {
    const eanItem = String(item?.codigoBarras || '').replace(/\D/g, '');

    // 1) Correspondência exata por código de barras (máxima prioridade).
    if (eanLimpo.length >= 8 && eanItem === eanLimpo) {
      candidatos.push({
        produto: item,
        pontuacao: 1,
        tipoCorrespondencia: 'ean_exato',
      });
      continue;
    }

    if (tokensBusca.length === 0) {
      continue;
    }

    const textoItemCompleto = normalizarTextoComparacao(`${item.nome || ''} ${item.marca || ''}`);
    const tokensItem = Array.from(new Set(extrairTokensSignificativos(textoItemCompleto)));
    if (tokensItem.length === 0) {
      continue;
    }

    // 2) Correspondência exata por nome + marca normalizados.
    const nomeItemNorm = normalizarTextoComparacao(item.nome || '');
    const marcaItemNorm = normalizarTextoComparacao(item.marca || '');
    if (nomeNorm && nomeItemNorm === nomeNorm && (!marcaNorm || !marcaItemNorm || marcaNorm === marcaItemNorm)) {
      candidatos.push({
        produto: item,
        pontuacao: 0.96,
        tipoCorrespondencia: 'exato',
      });
      continue;
    }

    // 3) Similaridade por tokens significativos (suporta variação de ordem, acentos e prefixos).
    let acertos = 0;
    let primeiroTokenBateu = false;

    tokensBusca.forEach((token, indice) => {
      const corresponde = tokensItem.some(
        (t) =>
          t === token ||
          (token.length >= 4 && t.startsWith(token)) ||
          (t.length >= 4 && token.startsWith(t)) ||
          (token.length >= 5 && t.includes(token)) ||
          (t.length >= 5 && token.includes(t))
      );
      if (corresponde) {
        acertos += 1;
        if (indice === 0) {
          primeiroTokenBateu = true;
        }
      }
    });

    if (acertos === 0) {
      continue;
    }

    const coberturaBusca = acertos / tokensBusca.length;
    const coberturaItem = acertos / tokensItem.length;
    let pontuacao = coberturaBusca * 0.55 + coberturaItem * 0.45;

    // Bônus quando a categoria principal (primeiro token, ex.: "cafe", "arroz", "leite") coincide.
    if (primeiroTokenBateu) {
      pontuacao += 0.1;
    }

    // Bônus quando a marca ou fabricante aparece no item cadastrado (mesmo se salva dentro de item.nome).
    if (marcaNorm && textoItemCompleto.includes(marcaNorm)) {
      pontuacao += 0.22;
    } else if (fabricanteNorm && textoItemCompleto.includes(fabricanteNorm)) {
      pontuacao += 0.16;
    }

    // Bônus leve quando a unidade base / embalagem também coincide.
    const unidadeBusca = normalizarUnidade(dadosBusca.unidade);
    if (unidadeBusca && item.unidadePadrao && unidadeBusca === item.unidadePadrao) {
      pontuacao += 0.05;
    }

    const limiarMinimo = tokensBusca.length === 1 ? 0.42 : 0.38;
    if (pontuacao >= limiarMinimo) {
      candidatos.push({
        produto: item,
        pontuacao: Math.min(0.95, Number(pontuacao.toFixed(3))),
        tipoCorrespondencia: pontuacao >= 0.72 ? 'exato' : 'semelhante',
      });
    }
  }

  return candidatos
    .sort((a, b) => {
      if (b.pontuacao !== a.pontuacao) {
        return b.pontuacao - a.pontuacao;
      }
      return (b.produto?.ultimaData || '').localeCompare(a.produto?.ultimaData || '');
    })
    .slice(0, limite);
}

/**
 * Retorna o melhor produto correspondente no catálogo do usuário (EAN exato ou alta similaridade).
 */
export function encontrarProdutoNoCatalogo(dadosReconhecidos, produtosCadastrados = []) {
  const semelhantes = encontrarProdutosSemelhantesNoCatalogo(
    dadosReconhecidos,
    produtosCadastrados,
    1
  );
  if (semelhantes.length === 0) {
    return null;
  }

  const melhor = semelhantes[0];
  if (melhor.tipoCorrespondencia === 'ean_exato' || melhor.pontuacao >= 0.5) {
    return melhor.produto;
  }
  return null;
}

/**
 * Mescla as informações capturadas (imagem + textos OCR e/ou código de barras) com um produto
 * semelhante já cadastrado, preenchendo automaticamente lacunas (marca/fabricante, mercado, peso,
 * unidade, EAN) sem descartar dados novos recém-lidos da imagem ou da etiqueta.
 */
export function mesclarDadosComProdutoSemelhante(dadosCapturados = {}, produtoSemelhante = null) {
  const nomeCapturado = String(dadosCapturados.nome || '').trim();
  const marcaCapturada = String(dadosCapturados.marca || '').trim();
  const fabricanteCapturado = String(dadosCapturados.fabricante || '').trim();
  const codigoCapturado = String(dadosCapturados.codigoBarras || '').replace(/\D/g, '');
  const mercadoCapturado = String(dadosCapturados.mercado || '').trim();
  const conteudoCapturadoNum = Number(dadosCapturados.conteudo);
  const conteudoCapturado =
    Number.isFinite(conteudoCapturadoNum) && conteudoCapturadoNum > 0
      ? conteudoCapturadoNum
      : null;
  const unidadeCapturada = normalizarUnidade(dadosCapturados.unidade);
  const precoCapturadoNum = Number(dadosCapturados.preco ?? dadosCapturados.precoEtiqueta);
  const precoCapturado =
    Number.isFinite(precoCapturadoNum) && precoCapturadoNum > 0 ? precoCapturadoNum : null;

  const nome = nomeCapturado || String(produtoSemelhante?.nome || '').trim();
  const marca =
    marcaCapturada || fabricanteCapturado || String(produtoSemelhante?.marca || '').trim();
  const fabricante = fabricanteCapturado;
  const codigoBarras =
    codigoCapturado.length >= 8
      ? codigoCapturado
      : String(produtoSemelhante?.codigoBarras || '').replace(/\D/g, '');
  const mercado = mercadoCapturado || String(produtoSemelhante?.ultimoMercado || '').trim();
  const conteudo = conteudoCapturado || Number(produtoSemelhante?.conteudoPadrao) || null;
  const unidade =
    (conteudoCapturado && unidadeCapturada) ||
    (!produtoSemelhante?.unidadePadrao ? unidadeCapturada : '') ||
    normalizarUnidade(produtoSemelhante?.unidadePadrao) ||
    unidadeCapturada ||
    'un';
  const preco = precoCapturado;

  const camposPreenchidos = [];
  if (nome) camposPreenchidos.push('produto');
  if (marca) camposPreenchidos.push(fabricante && marca === fabricante ? 'fabricante' : 'marca');
  if (codigoBarras) camposPreenchidos.push('código de barras');
  if (conteudo) camposPreenchidos.push('peso/quantidade');
  if (mercado) camposPreenchidos.push('mercado');
  if (preco) camposPreenchidos.push('preço da etiqueta');

  const completouComSemelhante = Boolean(
    produtoSemelhante &&
      ((!nomeCapturado && produtoSemelhante.nome) ||
        (!marcaCapturada && !fabricanteCapturado && produtoSemelhante.marca) ||
        (!mercadoCapturado && produtoSemelhante.ultimoMercado) ||
        (!conteudoCapturado && produtoSemelhante.conteudoPadrao) ||
        (codigoCapturado.length < 8 && produtoSemelhante.codigoBarras))
  );

  return {
    chave: produtoSemelhante?.chave || dadosCapturados.chave || '',
    nome,
    marca,
    fabricante,
    codigoBarras,
    mercado,
    conteudo,
    unidade,
    preco,
    camposPreenchidos,
    completouComSemelhante,
  };
}

/**
 * Monta o prompt contextualizado com nomes resumidos dos produtos já cadastrados
 * e redes de supermercados conhecidas para melhorar deduções de rótulos e etiquetas.
 */
function montarPromptComCatalogo(produtosCadastrados = [], mercados = []) {
  const blocos = [PROMPT_BASE_RECONHECIMENTO];

  if (Array.isArray(produtosCadastrados) && produtosCadastrados.length > 0) {
    const exemplos = produtosCadastrados
      .slice(0, 35)
      .map((item) => {
        const partes = [item.nome, item.marca].filter(Boolean).join(' · ');
        return item.codigoBarras ? `${partes} (EAN ${item.codigoBarras})` : partes;
      })
      .filter(Boolean);

    if (exemplos.length > 0) {
      blocos.push(
        `Contexto opcional de produtos já cadastrados pelo usuário (use apenas se o objeto/texto na foto corresponder claramente a um deles, mantendo sempre os dados reais lidos na embalagem/etiqueta):\n- ${exemplos.join('\n- ')}`
      );
    }
  }

  if (Array.isArray(mercados) && mercados.length > 0) {
    const nomesMercados = Array.from(
      new Set(mercados.map((m) => String(m?.rede || m?.nome || '').trim()).filter(Boolean))
    ).slice(0, 15);
    if (nomesMercados.length > 0) {
      blocos.push(
        `Redes/supermercados comuns da região (preencha "mercado" somente se aparecer escrito na etiqueta/sacola da imagem): ${nomesMercados.join(', ')}.`
      );
    }
  }

  return blocos.join('\n\n');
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

async function chamarGeminiModelo(modelo, base64Limpo, promptFinal, signal) {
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
            { text: promptFinal },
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
 * Envia a foto capturada pela câmera (com o produto em destaque) para a API do Gemini Vision,
 * lê os textos contidos na imagem, deduz produto/fabricante/embalagem/preço/mercado e cruza
 * com produtos semelhantes já cadastrados.
 */
export async function reconhecerProdutoPorImagem(
  base64Imagem,
  produtosCadastrados = [],
  mercados = []
) {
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

  const promptFinal = montarPromptComCatalogo(produtosCadastrados, mercados);
  const modelosUnicos = Array.from(new Set(MODELOS_FALLBACK));
  let resposta = null;
  let ultimoStatus = 0;
  let ultimoErroMensagem = '';
  let houveTimeout = false;

  for (let i = 0; i < modelosUnicos.length; i += 1) {
    const modeloAtual = modelosUnicos[i];
    const controlador = new AbortController();
    const temporizador = setTimeout(() => controlador.abort(), TEMPO_LIMITE_POR_MODELO_MS);
    const haProximoModelo = i < modelosUnicos.length - 1;

    try {
      resposta = await chamarGeminiModelo(modeloAtual, base64Limpo, promptFinal, controlador.signal);
    } catch (erroRede) {
      clearTimeout(temporizador);
      if (erroRede?.name === 'AbortError') {
        houveTimeout = true;
        ultimoErroMensagem = 'tempo limite excedido';
        if (haProximoModelo) {
          continue;
        }
        throw new Error(
          'A análise demorou demais porque o servidor está ocupado. Tente novamente em alguns segundos.'
        );
      }
      if (haProximoModelo) {
        ultimoErroMensagem = erroRede?.message || 'falha de rede';
        continue;
      }
      throw new Error(
        'Sem conexão com a internet ou falha ao conectar no serviço de IA. Verifique sua conexão e tente novamente.'
      );
    } finally {
      clearTimeout(temporizador);
    }

    if (resposta.ok) {
      break;
    }

    ultimoStatus = resposta.status;
    let detalhe = '';
    try {
      const erroJson = await resposta.json();
      detalhe = erroJson?.error?.message || '';
    } catch {
      detalhe = '';
    }

    ultimoErroMensagem = detalhe || `HTTP ${resposta.status}`;

    // Faz fallback automático quando o modelo está com alta demanda (503), cota (429), erro interno (5xx) ou indisponível (404).
    const tentarProximo = STATUS_TENTAR_PROXIMO_MODELO.has(resposta.status) && haProximoModelo;
    if (tentarProximo) {
      continue;
    }

    if (resposta.status === 400 || resposta.status === 401 || resposta.status === 403) {
      throw new Error(
        detalhe
          ? `Chave do Gemini inválida ou sem permissão: ${detalhe}`
          : 'Verifique se a EXPO_PUBLIC_GEMINI_API_KEY no arquivo .env está correta.'
      );
    }
    if (resposta.status === 503 || resposta.status === 500 || resposta.status === 502 || resposta.status === 504) {
      throw new Error(
        'O servidor de IA está com pico temporário de demanda. Toque em "Reconhecer produto" novamente em alguns segundos ou use o modo Código.'
      );
    }
    if (resposta.status === 429) {
      throw new Error(
        'Limite temporário de requisições da IA atingido. Aguarde alguns segundos e tente novamente.'
      );
    }
    throw new Error(`Falha ao analisar a imagem (${ultimoErroMensagem}).`);
  }

  if (!resposta || !resposta.ok) {
    if (ultimoStatus === 503 || ultimoStatus === 429 || houveTimeout) {
      throw new Error(
        'O serviço de IA está temporariamente congestionado. Tente novamente em alguns segundos ou use o modo Código.'
      );
    }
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

  const deduzido = deduzirDadosComplementaresDeTextos(json, mercados);
  const objetoVisual = String(json.objetoVisual || '').trim();
  const encontrado =
    Boolean(json.encontrado) &&
    Boolean(
      deduzido.nome ||
        deduzido.marca ||
        deduzido.codigoBarras.length >= 8 ||
        deduzido.textosLidos.length > 0
    );

  if (!encontrado) {
    return {
      encontrado: false,
      objetoVisual: '',
      textosLidos: [],
      nome: '',
      marca: '',
      fabricante: '',
      conteudo: null,
      unidade: '',
      precoEtiqueta: null,
      codigoBarras: '',
      mercado: '',
      confianca: 'baixa',
      observacao:
        String(json.observacao || '').trim() ||
        'Nenhum produto ou texto legível foi encontrado no quadro em destaque. Aproxime o rótulo e tente novamente.',
      produtoCadastrado: null,
      produtosSemelhantes: [],
    };
  }

  const confiancaBruta = String(json.confianca || 'media').toLowerCase();
  const confianca =
    confiancaBruta === 'alta' || confiancaBruta === 'media' || confiancaBruta === 'baixa'
      ? confiancaBruta
      : 'media';

  const resultado = {
    encontrado: true,
    objetoVisual,
    textosLidos: deduzido.textosLidos,
    nome: deduzido.nome,
    marca: deduzido.marca,
    fabricante: deduzido.fabricante,
    conteudo: deduzido.conteudo,
    unidade: deduzido.unidade || '',
    precoEtiqueta: deduzido.precoEtiqueta,
    codigoBarras: deduzido.codigoBarras,
    mercado: deduzido.mercado,
    confianca,
    observacao: String(json.observacao || '').trim(),
    origem: 'ia',
  };

  const semelhantes = encontrarProdutosSemelhantesNoCatalogo(resultado, produtosCadastrados, 4);
  const melhorMatch =
    semelhantes[0] &&
    (semelhantes[0].tipoCorrespondencia === 'ean_exato' || semelhantes[0].pontuacao >= 0.48)
      ? semelhantes[0].produto
      : null;

  return {
    ...resultado,
    unidade: resultado.unidade || melhorMatch?.unidadePadrao || 'un',
    produtoCadastrado: melhorMatch,
    produtosSemelhantes: semelhantes,
  };
}
