/**
 * Arquivo: src/services/openFoodFacts.js
 * Papel na arquitetura: Camada de serviço HTTP (Sprint 2) que consulta a API pública
 * Open Food Facts pelo código de barras para preencher nome e marca automaticamente.
 * Conceitos demonstrados: Consumo de API REST com fetch, AbortController (timeout),
 * tratamento de erro de rede/offline e ausência de chaves secretas no código.
 */

// URL pública oficial (não exige chave de API).
const BASE_URL_OPEN_FOOD_FACTS = 'https://world.openfoodfacts.org/api/v2/product';
const TEMPO_LIMITE_MS = 10000;

/**
 * Consulta um produto pelo código de barras (EAN-13, EAN-8 ou UPC-A).
 * Retorna { encontrado, nome, marca, quantidadeSugerida, mensagem }.
 */
export async function buscarProdutoPorCodigoBarras(codigoBarras) {
  const codigoLimpo = String(codigoBarras || '').replace(/\D/g, '');

  if (codigoLimpo.length < 8) {
    return {
      encontrado: false,
      nome: '',
      marca: '',
      quantidadeSugerida: '',
      mensagem: 'Código de barras inválido. Informe ao menos 8 dígitos.',
    };
  }

  // Por que usar AbortController? Se o celular estiver com sinal muito fraco no mercado,
  // evitamos que o ActivityIndicator fique girando indefinidamente.
  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), TEMPO_LIMITE_MS);

  // CONCEITO: Tratamento de erro em chamadas de rede — sempre envolvemos fetch em try/catch
  // e verificamos response.ok para lidar com queda de internet ou instabilidade da API.
  try {
    const url = `${BASE_URL_OPEN_FOOD_FACTS}/${codigoLimpo}.json?fields=product_name,product_name_pt,brands,quantity`;
    const resposta = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'ComprasFacilSenac/1.0 (projeto-educacional)',
      },
      signal: controlador.signal,
    });

    if (resposta.status === 404) {
      return {
        encontrado: false,
        nome: '',
        marca: '',
        quantidadeSugerida: '',
        mensagem:
          'Produto não encontrado no Open Food Facts. Você pode preencher nome e marca manualmente.',
      };
    }

    if (!resposta.ok) {
      throw new Error('O serviço Open Food Facts está temporariamente indisponível.');
    }

    const dados = await resposta.json();

    if (dados.status !== 1 || !dados.product) {
      return {
        encontrado: false,
        nome: '',
        marca: '',
        quantidadeSugerida: '',
        mensagem:
          'Código não cadastrado na base pública. Preencha nome e marca manualmente.',
      };
    }

    const produto = dados.product;
    const nome = (produto.product_name_pt || produto.product_name || '').trim();
    const marca = (produto.brands || '').split(',')[0].trim();
    const quantidadeSugerida = (produto.quantity || '').trim();

    if (!nome && !marca) {
      return {
        encontrado: false,
        nome: '',
        marca: '',
        quantidadeSugerida: '',
        mensagem:
          'Produto encontrado sem nome cadastrado. Preencha os campos manualmente.',
      };
    }

    return {
      encontrado: true,
      nome,
      marca,
      quantidadeSugerida,
      mensagem: 'Dados encontrados com sucesso.',
    };
  } catch (erro) {
    if (erro?.name === 'AbortError') {
      throw new Error(
        'A consulta demorou demais. Verifique sua internet ou preencha nome e marca manualmente.'
      );
    }

    throw new Error(
      'Sem conexão com a internet ou falha na consulta. Preencha nome e marca manualmente.'
    );
  } finally {
    clearTimeout(temporizador);
  }
}
