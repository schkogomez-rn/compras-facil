/**
 * Arquivo: src/utils/alertasOrcamento.js
 * Papel na arquitetura: Regras de negócio da Sprint 2 para alertas de variação de preço
 * e acompanhamento do orçamento mensal de supermercado.
 * Conceitos demonstrados: Funções puras de análise financeira, reaproveitamento de utilitários
 * e separação entre cálculo e interface.
 */

import {
  agruparPorProduto,
  calcularPrecoBase,
  formatarDataBR,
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

/**
 * Gera notificações comparativas de alterações de valores a cada mês:
 * 1) Compara o gasto total de cada mês com o mês anterior que possui registros;
 * 2) Compara a evolução de preço de cada produto entre compras/meses consecutivos.
 * Cada notificação recebe um id determinístico para permitir limpeza persistente sem ocultar novas alterações.
 */
export function gerarNotificacoesComparativasMensais(compras = []) {
  if (!Array.isArray(compras) || compras.length === 0) {
    return [];
  }

  const notificacoes = [];

  // 1) Comparativo mensal do gasto total (mês vs mês anterior com compras).
  const totaisPorMes = new Map();
  for (const compra of compras) {
    if (typeof compra?.data !== 'string' || compra.data.length < 7) {
      continue;
    }
    const prefixoMes = compra.data.slice(0, 7);
    const acumulado = totaisPorMes.get(prefixoMes) || { total: 0, quantidade: 0 };
    acumulado.total += Number(compra.preco) || 0;
    acumulado.quantidade += 1;
    totaisPorMes.set(prefixoMes, acumulado);
  }

  const mesesOrdenados = Array.from(totaisPorMes.keys()).sort((a, b) => a.localeCompare(b));
  for (let i = 1; i < mesesOrdenados.length; i += 1) {
    const mesAnterior = mesesOrdenados[i - 1];
    const mesAtual = mesesOrdenados[i];
    const dadosAnterior = totaisPorMes.get(mesAnterior);
    const dadosAtual = totaisPorMes.get(mesAtual);

    if (!dadosAnterior || dadosAnterior.total <= 0 || !dadosAtual) {
      continue;
    }

    const diferenca = dadosAtual.total - dadosAnterior.total;
    if (Math.abs(diferenca) < 0.01) {
      continue;
    }

    const percentual = Math.round((diferenca / dadosAnterior.total) * 100);
    const direcao = diferenca > 0 ? 'alta' : 'queda';
    const nomeMesAtual = formatarMesAnoLegivel(mesAtual);
    const nomeMesAnterior = formatarMesAnoLegivel(mesAnterior);

    notificacoes.push({
      id: `mes:${mesAtual}:${mesAnterior}:${dadosAtual.total.toFixed(2)}:${dadosAnterior.total.toFixed(2)}`,
      categoria: 'mensal',
      direcao,
      mesAtual,
      mesAnterior,
      rotuloMes: nomeMesAtual,
      dataReferencia: `${mesAtual}-31`,
      percentual,
      diferencaReais: diferenca,
      valorAnteriorTexto: formatarReais(dadosAnterior.total),
      valorAtualTexto: formatarReais(dadosAtual.total),
      titulo:
        direcao === 'alta'
          ? `Gasto mensal subiu ${Math.abs(percentual)}% em ${nomeMesAtual}`
          : `Gasto mensal caiu ${Math.abs(percentual)}% em ${nomeMesAtual}`,
      descricao: `Passou de ${formatarReais(dadosAnterior.total)} (${nomeMesAnterior}) para ${formatarReais(dadosAtual.total)} (${
        direcao === 'alta' ? '+' : '-'
      }${formatarReais(Math.abs(diferenca))}).`,
    });
  }

  // 2) Comparativo de alteração de preço por produto entre compras/meses.
  const produtosAgrupados = agruparPorProduto(compras);
  for (const grupo of produtosAgrupados) {
    if (!Array.isArray(grupo.compras) || grupo.compras.length < 2) {
      continue;
    }

    // Ordena cronologicamente (mais antiga -> mais recente) para gerar cada variação detectada.
    const cronologicas = [...grupo.compras].reverse();
    for (let i = 1; i < cronologicas.length; i += 1) {
      const anterior = cronologicas[i - 1];
      const atual = cronologicas[i];

      if (!anterior?.precoBase || anterior.precoBase <= 0 || !atual?.precoBase) {
        continue;
      }

      const diferencaBase = atual.precoBase - anterior.precoBase;
      if (Math.abs(diferencaBase) < 0.01) {
        continue;
      }

      const percentual = Math.round((diferencaBase / anterior.precoBase) * 100);
      const direcao = diferencaBase > 0 ? 'alta' : 'queda';
      const mesAtual = String(atual.data || '').slice(0, 7);
      const mesAnterior = String(anterior.data || '').slice(0, 7);
      const nomeMesAtual = formatarMesAnoLegivel(mesAtual);
      const nomeMesAnterior = formatarMesAnoLegivel(mesAnterior);
      const mesmoMes = mesAtual === mesAnterior;

      const rotuloPercentual =
        Math.abs(percentual) >= 1
          ? `${Math.abs(percentual)}%`
          : formatarReais(Math.abs(diferencaBase));

      notificacoes.push({
        id: `prod:${grupo.chave}:${atual.id}:${anterior.id}`,
        categoria: 'produto',
        chaveProduto: grupo.chave,
        nomeProduto: grupo.nome,
        marca: grupo.marca || '',
        direcao,
        mesAtual,
        mesAnterior,
        rotuloMes: nomeMesAtual || formatarDataBR(atual.data),
        dataReferencia: atual.data || '',
        percentual,
        diferencaReais: diferencaBase,
        valorAnteriorTexto: `${formatarReais(anterior.precoBase)}/${anterior.unidadeBase}`,
        valorAtualTexto: `${formatarReais(atual.precoBase)}/${atual.unidadeBase}`,
        mercadoAtual: atual.mercado || '',
        mercadoAnterior: anterior.mercado || '',
        titulo:
          direcao === 'alta'
            ? `${grupo.nome} subiu ${rotuloPercentual}`
            : `${grupo.nome} caiu ${rotuloPercentual}`,
        descricao: mesmoMes
          ? `De ${formatarReais(anterior.precoBase)}/${anterior.unidadeBase} (${formatarDataBR(anterior.data)}) para ${formatarReais(atual.precoBase)}/${atual.unidadeBase} (${formatarDataBR(atual.data)}) em ${atual.mercado}.`
          : `De ${formatarReais(anterior.precoBase)}/${anterior.unidadeBase} (${nomeMesAnterior}) para ${formatarReais(atual.precoBase)}/${atual.unidadeBase} (${nomeMesAtual}) em ${atual.mercado}.`,
      });
    }
  }

  return notificacoes.sort((a, b) => {
    const cmpData = (b.dataReferencia || '').localeCompare(a.dataReferencia || '');
    if (cmpData !== 0) {
      return cmpData;
    }
    // Prioriza resumo mensal no topo de cada mês.
    if (a.categoria !== b.categoria) {
      return a.categoria === 'mensal' ? -1 : 1;
    }
    return Math.abs(b.percentual || 0) - Math.abs(a.percentual || 0);
  });
}
