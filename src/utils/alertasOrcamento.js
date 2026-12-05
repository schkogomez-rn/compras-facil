/**
 * Arquivo: src/utils/alertasOrcamento.js
 * Papel na arquitetura: Regras de negócio da Sprint 2 para alertas de variação de preço
 * e acompanhamento do orçamento mensal de supermercado.
 * Conceitos demonstrados: Funções puras de análise financeira, reaproveitamento de utilitários
 * e separação entre cálculo e interface.
 */

import {
  calcularPrecoBase,
  formatarReais,
  gerarChaveProduto,
  hojeISO,
  ordenarMaisRecentePrimeiro,
} from './preco';

const LIMIAR_VARIACAO_PERCENTUAL = 5;

export const NOMES_MESES_CURTOS = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

export const NOMES_MESES_COMPLETOS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

/**
 * Formata um prefixo AAAA-MM para exibição legível (ex.: "2026-12" -> "Dezembro/2026").
 */
export function formatarMesAnoLegivel(prefixoMes) {
  const [anoTexto, mesTexto] = String(prefixoMes || '').split('-');
  const indiceMes = Number(mesTexto) - 1;
  if (!anoTexto || !Number.isInteger(indiceMes) || indiceMes < 0 || indiceMes > 11) {
    return String(prefixoMes || '');
  }
  return `${NOMES_MESES_COMPLETOS[indiceMes]}/${anoTexto}`;
}

/**
 * Gera o resumo dos 12 meses de um ano específico, com intervalo de datas e total gasto em cada mês.
 */
export function calcularResumoPorMesesDoAno(compras, ano) {
  const anoNumerico = Number(ano) || Number(hojeISO().slice(0, 4));
  const totaisPorMes = Array.from({ length: 12 }, () => ({
    totalGasto: 0,
    quantidadeCompras: 0,
  }));

  for (const compra of compras) {
    if (typeof compra?.data !== 'string') {
      continue;
    }
    const [anoCompra, mesCompra] = compra.data.split('-');
    if (Number(anoCompra) !== anoNumerico) {
      continue;
    }
    const indiceMes = Number(mesCompra) - 1;
    if (indiceMes >= 0 && indiceMes < 12) {
      totaisPorMes[indiceMes].totalGasto += Number(compra.preco) || 0;
      totaisPorMes[indiceMes].quantidadeCompras += 1;
    }
  }

  return NOMES_MESES_CURTOS.map((nomeCurto, indice) => {
    const mesNumero = String(indice + 1).padStart(2, '0');
    const ultimoDia = new Date(anoNumerico, indice + 1, 0).getDate();
    const ultimoDiaTexto = String(ultimoDia).padStart(2, '0');

    return {
      mesNumero,
      ano: anoNumerico,
      prefixoMes: `${anoNumerico}-${mesNumero}`,
      nomeCurto,
      nomeCompleto: NOMES_MESES_COMPLETOS[indice],
      dataInicioBR: `01/${mesNumero}/${anoNumerico}`,
      dataFimBR: `${ultimoDiaTexto}/${mesNumero}/${anoNumerico}`,
      totalGasto: totaisPorMes[indice].totalGasto,
      quantidadeCompras: totaisPorMes[indice].quantidadeCompras,
    };
  });
}

/**
 * Calcula o gasto acumulado apenas dentro do ano informado (reinicia zerado a cada virada de ano).
 */
export function calcularAcumuladoAnual(compras, ano) {
  const anoNumerico = Number(ano) || Number(hojeISO().slice(0, 4));
  const prefixoAno = `${anoNumerico}-`;

  let totalAcumuladoAno = 0;
  let quantidadeComprasAno = 0;

  for (const compra of compras) {
    if (typeof compra?.data === 'string' && compra.data.startsWith(prefixoAno)) {
      totalAcumuladoAno += Number(compra.preco) || 0;
      quantidadeComprasAno += 1;
    }
  }

  return {
    ano: anoNumerico,
    totalAcumuladoAno,
    quantidadeComprasAno,
  };
}

/**
 * Calcula o total gasto no mês atual (AAAA-MM) e compara com o orçamento mensal definido.
 */
export function calcularResumoMensal(compras, orcamentoMensal, dataReferenciaISO = hojeISO()) {
  const prefixoMes = String(dataReferenciaISO).slice(0, 7);

  const comprasDoMes = compras.filter(
    (compra) => typeof compra.data === 'string' && compra.data.startsWith(prefixoMes)
  );

  const totalGastoMes = comprasDoMes.reduce(
    (soma, compra) => soma + (Number(compra.preco) || 0),
    0
  );

  if (!orcamentoMensal || orcamentoMensal <= 0) {
    return {
      mesReferencia: prefixoMes,
      totalGastoMes,
      quantidadeComprasMes: comprasDoMes.length,
      percentualUsado: 0,
      saldoRestante: 0,
      status: 'sem_orcamento',
    };
  }

  const percentualUsado = Math.round((totalGastoMes / orcamentoMensal) * 100);
  const saldoRestante = orcamentoMensal - totalGastoMes;

  let status = 'ok';
  if (totalGastoMes > orcamentoMensal) {
    status = 'excedido';
  } else if (percentualUsado >= 80) {
    status = 'atencao';
  }

  return {
    mesReferencia: prefixoMes,
    totalGastoMes,
    quantidadeComprasMes: comprasDoMes.length,
    percentualUsado,
    saldoRestante,
    status,
  };
}

/**
 * Compara o registro mais recente de um produto com a compra imediatamente anterior.
 * Retorna alerta de alta, queda ou estabilidade com o percentual calculado.
 */
export function calcularVariacaoProduto(grupoProduto) {
  if (!grupoProduto || !Array.isArray(grupoProduto.compras) || grupoProduto.compras.length < 2) {
    return null;
  }

  const maisRecente = grupoProduto.compras[0];
  const anterior = grupoProduto.compras[1];

  if (!anterior.precoBase || anterior.precoBase <= 0) {
    return null;
  }

  const percentual = Math.round(
    ((maisRecente.precoBase - anterior.precoBase) / anterior.precoBase) * 100
  );

  if (percentual >= LIMIAR_VARIACAO_PERCENTUAL) {
    return {
      tipo: 'alta',
      percentual,
      mensagem: `Alerta de alta: subiu ${percentual}% em relação à compra anterior.`,
    };
  }

  if (percentual <= -LIMIAR_VARIACAO_PERCENTUAL) {
    return {
      tipo: 'queda',
      percentual,
      mensagem: `Boa economia: caiu ${Math.abs(percentual)}% em relação à compra anterior.`,
    };
  }

  return {
    tipo: 'estavel',
    percentual,
    mensagem: 'Preço estável em relação à compra anterior.',
  };
}

/**
 * Avalia se uma nova compra registrada representa alta de preço ou um novo recorde de economia.
 */
export function avaliarVariacaoNovaCompra(novaCompra, comprasExistentes) {
  const chaveNova = gerarChaveProduto(novaCompra);
  const historicoMesmoProduto = comprasExistentes
    .filter((item) => gerarChaveProduto(item) === chaveNova)
    .sort(ordenarMaisRecentePrimeiro);

  if (historicoMesmoProduto.length === 0) {
    return null;
  }

  const novaBase = calcularPrecoBase(
    novaCompra.preco,
    novaCompra.conteudo,
    novaCompra.unidade
  );
  const ultimaAnterior = historicoMesmoProduto[0];
  const anteriorBase = calcularPrecoBase(
    ultimaAnterior.preco,
    ultimaAnterior.conteudo,
    ultimaAnterior.unidade
  );

  if (!anteriorBase.precoBase || anteriorBase.precoBase <= 0) {
    return null;
  }

  const variacaoPercentual = Math.round(
    ((novaBase.precoBase - anteriorBase.precoBase) / anteriorBase.precoBase) * 100
  );

  if (variacaoPercentual >= LIMIAR_VARIACAO_PERCENTUAL) {
    return `Alerta de variação: este item ficou ${variacaoPercentual}% mais caro por ${novaBase.unidadeBase} do que na compra anterior (${formatarReais(anteriorBase.precoBase)}/${anteriorBase.unidadeBase}).`;
  }

  if (variacaoPercentual <= -LIMIAR_VARIACAO_PERCENTUAL) {
    return `Economia detectada: este item ficou ${Math.abs(variacaoPercentual)}% mais barato por ${novaBase.unidadeBase} do que na compra anterior!`;
  }

  return null;
}
