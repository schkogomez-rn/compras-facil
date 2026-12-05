/**
 * Arquivo: src/utils/preco.js
 * Papel na arquitetura: Funções puras de regra de negócio para conversão de unidades,
 * cálculo de preço por unidade base, agrupamento de produtos, formatação em reais e datas.
 * Conceitos demonstrados: Funções puras, separação de responsabilidades, conversão de unidades
 * e manipulação segura de números e datas sem depender de Intl.
 */

// Tabela de unidades suportadas pelo app.
// g converte para kg (fator 0.001), ml converte para L (fator 0.001) e dz converte para 12 un.
export const UNIDADES_DISPONIVEIS = [
  { codigo: 'un', rotulo: 'un', fator: 1, unidadeBase: 'un' },
  { codigo: 'kg', rotulo: 'kg', fator: 1, unidadeBase: 'kg' },
  { codigo: 'g', rotulo: 'g', fator: 0.001, unidadeBase: 'kg' },
  { codigo: 'L', rotulo: 'L', fator: 1, unidadeBase: 'L' },
  { codigo: 'ml', rotulo: 'ml', fator: 0.001, unidadeBase: 'L' },
  { codigo: 'pct', rotulo: 'pct', fator: 1, unidadeBase: 'pct' },
  { codigo: 'cx', rotulo: 'cx', fator: 1, unidadeBase: 'cx' },
  { codigo: 'dz', rotulo: 'dz', fator: 12, unidadeBase: 'un' },
];

const MAPA_UNIDADES = UNIDADES_DISPONIVEIS.reduce((acumulador, item) => {
  acumulador[item.codigo] = item;
  return acumulador;
}, {});

/**
 * Converte texto digitado pelo usuário para número decimal, aceitando vírgula ("7,50" -> 7.5).
 * Por que tratar isso? Teclados em português usam vírgula como separador decimal,
 * mas o JavaScript exige ponto para fazer contas.
 */
export function converterNumeroDecimal(valorTexto) {
  if (typeof valorTexto === 'number') {
    return Number.isFinite(valorTexto) ? valorTexto : NaN;
  }

  const limpo = String(valorTexto ?? '').trim().replace(/\s+/g, '');
  if (!limpo) {
    return NaN;
  }

  // Se houver vírgula e ponto (ex.: "1.250,50"), remove os pontos de milhar antes de trocar vírgula por ponto.
  const normalizado =
    limpo.includes(',') && limpo.includes('.')
      ? limpo.replace(/\./g, '').replace(',', '.')
      : limpo.replace(',', '.');

  const numero = Number(normalizado);
  return Number.isFinite(numero) ? numero : NaN;
}

/**
 * Formata um número em reais ("R$ 1.234,50") manualmente, sem usar Intl.
 * Por que evitar Intl? Em alguns dispositivos Android antigos com Hermes,
 * Intl.NumberFormat pode não vir habilitado ou formatar diferente do iOS.
 */
export function formatarReais(valor) {
  const numero = Number(valor);
  if (!Number.isFinite(numero)) {
    return 'R$ 0,00';
  }

  const negativo = numero < 0;
  const absoluto = Math.abs(numero).toFixed(2);
  const [parteInteira, parteDecimal] = absoluto.split('.');

  // Adiciona ponto a cada 3 dígitos da direita para a esquerda.
  const inteiraComMilhar = parteInteira.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${negativo ? '-' : ''}R$ ${inteiraComMilhar},${parteDecimal}`;
}

/**
 * Retorna a data de hoje no formato AAAA-MM-DD usando o fuso horário LOCAL do aparelho.
 * Por que não usar new Date().toISOString().slice(0, 10)?
 * Porque toISOString usa UTC: no Brasil (UTC-3), após 21h já apareceria o dia seguinte.
 */
export function hojeISO() {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const dia = String(agora.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

/**
 * Formata uma data AAAA-MM-DD para exibição brasileira DD/MM/AAAA.
 */
export function formatarDataBR(dataISO) {
  if (!dataISO || typeof dataISO !== 'string') {
    return '--/--/----';
  }
  const partes = dataISO.split('-');
  if (partes.length !== 3) {
    return dataISO;
  }
  return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

/**
 * Calcula o preço por unidade base: preco / (conteudo * fator da unidade).
 * Exemplo: 500 g por R$ 8,00 -> 8 / (500 * 0.001) = R$ 16,00 por kg.
 */
export function calcularPrecoBase(preco, conteudo, unidade) {
  const infoUnidade = MAPA_UNIDADES[unidade] || MAPA_UNIDADES.un;
  const quantidadeBase = Number(conteudo) * infoUnidade.fator;

  if (!Number.isFinite(quantidadeBase) || quantidadeBase <= 0) {
    return {
      precoBase: 0,
      unidadeBase: infoUnidade.unidadeBase,
    };
  }

  return {
    precoBase: Number(preco) / quantidadeBase,
    unidadeBase: infoUnidade.unidadeBase,
  };
}

/**
 * Gera uma chave serializável única para identificar um produto.
 * Prioriza código de barras; se não existir, usa nome + marca em minúsculas.
 */
export function gerarChaveProduto(compra) {
  const codigo = String(compra?.codigoBarras || '').trim();
  if (codigo) {
    return `ean:${codigo}`;
  }

  const nome = String(compra?.nome || '').trim().toLowerCase();
  const marca = String(compra?.marca || '').trim().toLowerCase();
  return `nm:${nome}|${marca}`;
}

/**
 * Compara duas compras para ordenação da mais recente para a mais antiga.
 */
export function ordenarMaisRecentePrimeiro(compraA, compraB) {
  const dataA = compraA.data || '';
  const dataB = compraB.data || '';
  if (dataA !== dataB) {
    return dataB.localeCompare(dataA);
  }
  // Desempate pelo id (que inclui timestamp de criação).
  return String(compraB.id).localeCompare(String(compraA.id));
}

/**
 * Agrupa compras pelo produto (código de barras ou nome+marca) e encontra a compra
 * com menor precoBase em cada grupo.
 */
export function agruparPorProduto(listaCompras) {
  const gruposMap = new Map();

  for (const compra of listaCompras) {
    const chave = gerarChaveProduto(compra);
    const { precoBase, unidadeBase } = calcularPrecoBase(
      compra.preco,
      compra.conteudo,
      compra.unidade
    );

    const compraEnriquecida = {
      ...compra,
      chaveProduto: chave,
      precoBase,
      unidadeBase,
    };

    if (!gruposMap.has(chave)) {
      gruposMap.set(chave, {
        chave,
        nome: compra.nome,
        marca: compra.marca || '',
        codigoBarras: compra.codigoBarras || '',
        unidadeBase,
        compras: [compraEnriquecida],
        melhorCompra: compraEnriquecida,
      });
    } else {
      const grupo = gruposMap.get(chave);
      grupo.compras.push(compraEnriquecida);

      if (compraEnriquecida.precoBase < grupo.melhorCompra.precoBase) {
        grupo.melhorCompra = compraEnriquecida;
      }
    }
  }

  const grupos = Array.from(gruposMap.values()).map((grupo) => {
    const comprasOrdenadas = [...grupo.compras].sort(ordenarMaisRecentePrimeiro);
    const mercadosUnicos = new Set(
      comprasOrdenadas.map((item) => item.mercado.trim().toLowerCase())
    );

    return {
      ...grupo,
      compras: comprasOrdenadas,
      totalRegistros: comprasOrdenadas.length,
      totalMercados: mercadosUnicos.size,
      ultimaData: comprasOrdenadas[0]?.data || '',
    };
  });

  // Ordena a vitrine de comparação colocando os produtos atualizados recentemente primeiro.
  return grupos.sort((a, b) => (b.ultimaData || '').localeCompare(a.ultimaData || ''));
}
