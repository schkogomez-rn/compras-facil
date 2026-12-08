/**
 * Arquivo: src/utils/analises.js
 * Papel na arquitetura: Funções puras de análise financeira e comparativa do Compras Fácil.
 * Calcula métricas do painel inicial, economia estimada, séries temporais para gráficos SVG,
 * ranking de mercados mais baratos, insights em linguagem clara e relatório mensal em texto.
 * Conceitos demonstrados: Funções puras testáveis sem UI, separação entre regra de negócio
 * e camada visual, reaproveitamento de utilitários existentes e documentação matemática clara.
 */

import {
  calcularAcumuladoAnual,
  calcularResumoMensal,
  calcularResumoPorMesesDoAno,
  calcularVariacaoProduto,
  formatarMesAnoLegivel,
} from './alertasOrcamento';
import {
  calcularPrecoBase,
  formatarDataBR,
  formatarReais,
  hojeISO,
} from './preco';

/**
 * Calcula a economia estimada (oportunidade de economia) comparando o preço pago em cada
 * compra com o menor preço por unidade base já registrado para o mesmo produto.
 *
 * Fórmula documentada:
 *   Para cada produto agrupado com >= 2 registros e menor preço base `P_min`:
 *   Para cada compra `c` desse produto:
 *     - Se `c.precoBase > 0`, a quantidade em unidade base é `Q_base = c.preco / c.precoBase`.
 *     - O valor equivalente caso comprasse pelo menor preço base é `V_min = P_min * Q_base`.
 *     - A diferença (economia estimada naquela compra) é `max(0, c.preco - V_min)`.
 *   Soma-se essa diferença no histórico geral (`economiaEstimadaTotal`) e no mês de referência
 *   (`economiaEstimadaMes`).
 */
export function calcularEconomiaEstimada(produtosAgrupados = [], prefixoMesReferencia = '') {
  let economiaEstimadaTotal = 0;
  let economiaEstimadaMes = 0;
  let comprasComDiferenca = 0;

  // CONCEITO: Função pura — percorre produtos já agrupados sem mutar o array recebido.
  for (const grupo of produtosAgrupados) {
    if (!grupo || !Array.isArray(grupo.compras) || grupo.compras.length < 2) {
      continue;
    }

    const menorPrecoBase = Number(grupo.melhorCompra?.precoBase) || 0;
    if (menorPrecoBase <= 0) {
      continue;
    }

    for (const compra of grupo.compras) {
      const precoPago = Number(compra.preco) || 0;
      const precoBaseCompra = Number(compra.precoBase) || 0;
      if (precoPago <= 0 || precoBaseCompra <= 0) {
        continue;
      }

      const quantidadeBase = precoPago / precoBaseCompra;
      const valorNoMenorPreco = menorPrecoBase * quantidadeBase;
      const diferenca = Math.max(0, precoPago - valorNoMenorPreco);

      if (diferenca >= 0.01) {
        economiaEstimadaTotal += diferenca;
        comprasComDiferenca += 1;

        if (
          prefixoMesReferencia &&
          typeof compra.data === 'string' &&
          compra.data.startsWith(prefixoMesReferencia)
        ) {
          economiaEstimadaMes += diferenca;
        }
      }
    }
  }

  return {
    economiaEstimadaTotal: Number(economiaEstimadaTotal.toFixed(2)),
    economiaEstimadaMes: Number(economiaEstimadaMes.toFixed(2)),
    comprasComDiferenca,
  };
}

/**
 * Consolida os indicadores principais do painel inicial (aba Comparar),
 * reaproveitando calcularResumoMensal, calcularAcumuladoAnual e calcularVariacaoProduto.
 */
export function calcularMetricasPainel(
  compras = [],
  produtosAgrupados = [],
  dataReferenciaISO = hojeISO()
) {
  const prefixoMes = String(dataReferenciaISO).slice(0, 7);
  const anoAtual = Number(String(dataReferenciaISO).slice(0, 4)) || new Date().getFullYear();

  const resumoMes = calcularResumoMensal(compras, 0, dataReferenciaISO);
  const resumoAno = calcularAcumuladoAnual(compras, anoAtual);

  let produtosEmAlta = 0;
  let produtosEmQueda = 0;
  let produtosComMelhorPreco = 0;
  let produtosComparados = 0;

  for (const grupo of produtosAgrupados) {
    if (grupo?.melhorCompra && Number(grupo.melhorCompra.precoBase) > 0) {
      produtosComMelhorPreco += 1;
    }
    if (Array.isArray(grupo?.compras) && grupo.compras.length >= 2) {
      produtosComparados += 1;
    }
    const variacao = calcularVariacaoProduto(grupo);
    if (variacao?.tipo === 'alta') {
      produtosEmAlta += 1;
    } else if (variacao?.tipo === 'queda') {
      produtosEmQueda += 1;
    }
  }

  const economia = calcularEconomiaEstimada(produtosAgrupados, prefixoMes);

  return {
    prefixoMes,
    rotuloMes: formatarMesAnoLegivel(prefixoMes),
    anoAtual,
    gastoMes: resumoMes.totalGastoMes,
    quantidadeComprasMes: resumoMes.quantidadeComprasMes,
    acumuladoAno: resumoAno.totalAcumuladoAno,
    quantidadeComprasAno: resumoAno.quantidadeComprasAno,
    produtosEmAlta,
    produtosEmQueda,
    produtosComMelhorPreco,
    produtosComparados,
    economiaEstimada: economia.economiaEstimadaTotal,
    economiaEstimadaMes: economia.economiaEstimadaMes,
    comprasComDiferenca: economia.comprasComDiferenca,
  };
}

/**
 * Monta a série cronológica (mais antiga -> mais recente) de evolução do preço por
 * unidade base de um produto para plotagem no componente GraficoLinha.
 */
export function construirSerieEvolucaoProduto(grupoProduto) {
  if (!grupoProduto || !Array.isArray(grupoProduto.compras) || grupoProduto.compras.length === 0) {
    return {
      pontos: [],
      menorPrecoBase: 0,
      maiorPrecoBase: 0,
      unidadeBase: 'un',
      mercados: [],
    };
  }

  // CONCEITO: Ordenação cronológica — grupoProduto.compras vem do mais recente para o
  // mais antigo; invertendo garantimos o eixo X da esquerda (antigo) para a direita (recente).
  const cronologicas = [...grupoProduto.compras].reverse();
  const idMelhor = grupoProduto.melhorCompra?.id || null;

  let menorPrecoBase = Infinity;
  let maiorPrecoBase = 0;
  const mercadosSet = new Set();

  const pontos = cronologicas
    .filter((item) => Number.isFinite(Number(item.precoBase)) && Number(item.precoBase) > 0)
    .map((item, indice) => {
      const precoBase = Number(item.precoBase);
      if (precoBase < menorPrecoBase) {
        menorPrecoBase = precoBase;
      }
      if (precoBase > maiorPrecoBase) {
        maiorPrecoBase = precoBase;
      }

      const mercado = String(item.mercado || 'Mercado').trim();
      mercadosSet.add(mercado);
      const dataBR = formatarDataBR(item.data);

      return {
        id: item.id || `pt-${indice}`,
        data: item.data || '',
        rotuloX: dataBR.length >= 5 ? dataBR.slice(0, 5) : `#${indice + 1}`,
        dataBR,
        mercado,
        preco: Number(item.preco) || 0,
        precoBase,
        unidadeBase: item.unidadeBase || grupoProduto.unidadeBase || 'un',
        ehMenorPreco: idMelhor ? item.id === idMelhor : false,
      };
    });

  // Garante marcação do menor ponto mesmo se houver empate ou ausência de idMelhor.
  if (pontos.length > 0 && !pontos.some((p) => p.ehMenorPreco)) {
    const pontoMinimo = pontos.reduce((min, atual) =>
      atual.precoBase < min.precoBase ? atual : min
    );
    pontoMinimo.ehMenorPreco = true;
  }

  return {
    pontos,
    menorPrecoBase: Number.isFinite(menorPrecoBase) ? menorPrecoBase : 0,
    maiorPrecoBase,
    unidadeBase: grupoProduto.unidadeBase || pontos[0]?.unidadeBase || 'un',
    mercados: Array.from(mercadosSet),
  };
}

/**
 * Gera a série de 12 barras mensais de gasto no ano informado, reaproveitando
 * calcularResumoPorMesesDoAno (sem duplicar lógica de agrupamento mensal).
 */
export function construirSerieGastosMensais(compras = [], ano) {
  const anoAlvo = Number(ano) || Number(hojeISO().slice(0, 4));
  const meses = calcularResumoPorMesesDoAno(compras, anoAlvo);

  let totalAno = 0;
  let maiorValor = 0;
  let mesMaiorGasto = null;

  for (const mes of meses) {
    totalAno += mes.totalGasto;
    if (mes.totalGasto > maiorValor) {
      maiorValor = mes.totalGasto;
      mesMaiorGasto = mes;
    }
  }

  const barras = meses.map((mes) => ({
    id: mes.prefixoMes,
    mesNumero: mes.mesNumero,
    prefixoMes: mes.prefixoMes,
    rotulo: mes.nomeCurto,
    nomeCompleto: mes.nomeCompleto,
    valor: Number(mes.totalGasto.toFixed(2)),
    quantidadeCompras: mes.quantidadeCompras,
    ehMaior: maiorValor > 0 && mes.totalGasto === maiorValor,
  }));

  return {
    ano: anoAlvo,
    totalAno: Number(totalAno.toFixed(2)),
    maiorValor: Number(maiorValor.toFixed(2)),
    mesMaiorGasto,
    barras,
  };
}

/**
 * Calcula o ranking de mercados mais baratos para os produtos que o usuário compra.
 * Avalia vitórias de melhor preço por unidade base em produtos comparados (e também
 * considera o índice médio de preço em relação ao menor preço base de cada produto).
 */
export function calcularRankingMercadosMaisBaratos(compras = [], produtosAgrupados = []) {
  if (!Array.isArray(compras) || compras.length === 0) {
    return [];
  }

  const mapaMercados = new Map();

  function garantirMercado(nomeOriginal) {
    const nome = String(nomeOriginal || '').trim();
    if (!nome) {
      return null;
    }
    const chave = nome.toLowerCase();
    if (!mapaMercados.has(chave)) {
      mapaMercados.set(chave, {
        chave,
        nome,
        totalGasto: 0,
        totalCompras: 0,
        produtosSet: new Set(),
        vitoriasMelhorPreco: 0,
        produtosComparadosParticipou: 0,
        somaDesvioPercentual: 0,
        qtdAmostrasDesvio: 0,
      });
    }
    return mapaMercados.get(chave);
  }

  // 1) Agrega gasto e volume por mercado a partir das compras reais do usuário.
  for (const compra of compras) {
    const registro = garantirMercado(compra.mercado);
    if (!registro) {
      continue;
    }
    registro.totalGasto += Number(compra.preco) || 0;
    registro.totalCompras += 1;
  }

  // 2) Analisa cada produto agrupado para contabilizar vitórias de melhor preço e desvio médio.
  for (const grupo of produtosAgrupados) {
    if (!grupo || !Array.isArray(grupo.compras) || grupo.compras.length === 0) {
      continue;
    }

    const menorPrecoBase = Number(grupo.melhorCompra?.precoBase) || 0;
    if (menorPrecoBase <= 0) {
      continue;
    }

    // Melhor preço por mercado dentro deste produto
    const melhorPorMercado = new Map();
    for (const compra of grupo.compras) {
      const chaveMercado = String(compra.mercado || '').trim().toLowerCase();
      if (!chaveMercado) {
        continue;
      }
      const precoBase =
        Number(compra.precoBase) ||
        calcularPrecoBase(compra.preco, compra.conteudo, compra.unidade).precoBase;
      if (precoBase <= 0) {
        continue;
      }

      const atual = melhorPorMercado.get(chaveMercado);
      if (!atual || precoBase < atual.precoBase) {
        melhorPorMercado.set(chaveMercado, { nome: compra.mercado.trim(), precoBase });
      }
    }

    const ehComparadoEntreMercados = melhorPorMercado.size >= 2;

    for (const [chaveMercado, info] of melhorPorMercado.entries()) {
      const entrada = garantirMercado(info.nome);
      if (!entrada) {
        continue;
      }
      entrada.produtosSet.add(grupo.chave);

      const desvioPct = ((info.precoBase - menorPrecoBase) / menorPrecoBase) * 100;
      entrada.somaDesvioPercentual += Math.max(0, desvioPct);
      entrada.qtdAmostrasDesvio += 1;

      if (ehComparadoEntreMercados) {
        entrada.produtosComparadosParticipou += 1;
      }

      if (Math.abs(info.precoBase - menorPrecoBase) < 0.001) {
        entrada.vitoriasMelhorPreco += 1;
      }
    }
  }

  const ranking = Array.from(mapaMercados.values()).map((item) => {
    const desvioMedioPercentual =
      item.qtdAmostrasDesvio > 0
        ? Math.round(item.somaDesvioPercentual / item.qtdAmostrasDesvio)
        : 0;
    const taxaMelhorPreco =
      item.produtosSet.size > 0
        ? Math.round((item.vitoriasMelhorPreco / item.produtosSet.size) * 100)
        : 0;

    return {
      chave: item.chave,
      nome: item.nome,
      totalGasto: Number(item.totalGasto.toFixed(2)),
      totalCompras: item.totalCompras,
      produtosDistintos: item.produtosSet.size,
      vitoriasMelhorPreco: item.vitoriasMelhorPreco,
      produtosComparadosParticipou: item.produtosComparadosParticipou,
      desvioMedioPercentual,
      taxaMelhorPreco,
    };
  });

  // CONCEITO: Critério de ordenação do ranking — prioriza menor desvio percentual médio
  // em relação ao menor preço base, desempatando por vitórias de melhor preço e volume.
  return ranking.sort((a, b) => {
    if (a.desvioMedioPercentual !== b.desvioMedioPercentual) {
      return a.desvioMedioPercentual - b.desvioMedioPercentual;
    }
    if (b.vitoriasMelhorPreco !== a.vitoriasMelhorPreco) {
      return b.vitoriasMelhorPreco - a.vitoriasMelhorPreco;
    }
    return b.produtosDistintos - a.produtosDistintos;
  });
}

/**
 * Gera insights curtos em linguagem clara para o painel inicial a partir dos dados reais.
 * Nunca cria dados fictícios: se não houver histórico suficiente, retorna lista vazia.
 */
export function gerarInsightsEmLinguagemClara(
  compras = [],
  produtosAgrupados = [],
  dataReferenciaISO = hojeISO()
) {
  if (!Array.isArray(compras) || compras.length === 0) {
    return [];
  }

  const insights = [];

  // 1) Maior alta percentual recente entre os produtos acompanhados.
  let maiorAlta = null;
  for (const grupo of produtosAgrupados) {
    const variacao = calcularVariacaoProduto(grupo);
    if (variacao && variacao.tipo === 'alta') {
      if (!maiorAlta || variacao.percentual > maiorAlta.variacao.percentual) {
        maiorAlta = { grupo, variacao };
      }
    }
  }

  if (maiorAlta) {
    const nomeCompleto = maiorAlta.grupo.marca
      ? `${maiorAlta.grupo.nome} ${maiorAlta.grupo.marca}`
      : maiorAlta.grupo.nome;
    insights.push({
      id: `insight-alta-${maiorAlta.grupo.chave}`,
      tipo: 'alta',
      titulo: 'Maior alta recente',
      mensagem: `${nomeCompleto} está ${maiorAlta.variacao.percentual}% mais caro que na compra anterior.`,
      acao: {
        tela: 'DetalheProduto',
        params: { chaveProduto: maiorAlta.grupo.chave },
      },
    });
  }

  // 2) Maior diferença de preço por unidade base entre mercados para o mesmo produto.
  let maiorDiferencaMercado = null;
  for (const grupo of produtosAgrupados) {
    if (!Array.isArray(grupo.compras) || grupo.compras.length < 2 || !grupo.melhorCompra) {
      continue;
    }

    const maisCara = grupo.compras.reduce((max, atual) =>
      atual.precoBase > max.precoBase ? atual : max
    );
    const diferencaBase = maisCara.precoBase - grupo.melhorCompra.precoBase;
    const mercadosDiferentes =
      String(maisCara.mercado || '').trim().toLowerCase() !==
      String(grupo.melhorCompra.mercado || '').trim().toLowerCase();

    if (diferencaBase >= 0.05 && mercadosDiferentes) {
      if (!maiorDiferencaMercado || diferencaBase > maiorDiferencaMercado.diferencaBase) {
        maiorDiferencaMercado = { grupo, diferencaBase, maisCara };
      }
    }
  }

  if (maiorDiferencaMercado) {
    const { grupo, diferencaBase } = maiorDiferencaMercado;
    const nomeCompleto = grupo.marca ? `${grupo.nome} ${grupo.marca}` : grupo.nome;
    insights.push({
      id: `insight-oferta-${grupo.chave}`,
      tipo: 'melhorPreco',
      titulo: 'Onde economizar mais',
      mensagem: `No ${grupo.melhorCompra.mercado}, ${nomeCompleto} sai ${formatarReais(diferencaBase)}/${grupo.unidadeBase} mais barato.`,
      acao: {
        tela: 'DetalheProduto',
        params: { chaveProduto: grupo.chave },
      },
    });
  }

  // 3) Mercado mais econômico no ranking dos produtos do usuário.
  const ranking = calcularRankingMercadosMaisBaratos(compras, produtosAgrupados);
  const lider = ranking.find((item) => item.vitoriasMelhorPreco > 0);
  if (lider && ranking.length >= 2) {
    insights.push({
      id: `insight-mercado-${lider.chave}`,
      tipo: 'economia',
      titulo: 'Mercado mais competitivo',
      mensagem: `${lider.nome} teve o menor preço em ${lider.vitoriasMelhorPreco} ${
        lider.vitoriasMelhorPreco === 1 ? 'produto' : 'produtos'
      } que você compra.`,
      acao: {
        tela: 'Mercados',
        params: {},
      },
    });
  }

  // 4) Comparação de gasto do mês atual com o mês anterior (se ambos tiverem registros).
  const prefixoMesAtual = String(dataReferenciaISO).slice(0, 7);
  const [anoTexto, mesTexto] = prefixoMesAtual.split('-');
  const dataMesAnterior = new Date(Number(anoTexto), Number(mesTexto) - 2, 1);
  const prefixoMesAnterior = `${dataMesAnterior.getFullYear()}-${String(
    dataMesAnterior.getMonth() + 1
  ).padStart(2, '0')}`;

  const gastoAtual = calcularResumoMensal(compras, 0, `${prefixoMesAtual}-01`).totalGastoMes;
  const gastoAnterior = calcularResumoMensal(compras, 0, `${prefixoMesAnterior}-01`).totalGastoMes;

  if (gastoAtual > 0 && gastoAnterior > 0) {
    const difPct = Math.round(((gastoAtual - gastoAnterior) / gastoAnterior) * 100);
    if (Math.abs(difPct) >= 3) {
      insights.push({
        id: `insight-mes-${prefixoMesAtual}`,
        tipo: difPct > 0 ? 'alta' : 'economia',
        titulo: 'Ritmo de gastos no mês',
        mensagem:
          difPct > 0
            ? `Em ${formatarMesAnoLegivel(prefixoMesAtual)} você gastou ${difPct}% a mais que em ${formatarMesAnoLegivel(prefixoMesAnterior)}.`
            : `Em ${formatarMesAnoLegivel(prefixoMesAtual)} você gastou ${Math.abs(difPct)}% a menos que em ${formatarMesAnoLegivel(prefixoMesAnterior)}.`,
        acao: {
          tela: 'Historico',
          params: { prefixoMes: prefixoMesAtual, filtradoEm: Date.now() },
        },
      });
    }
  }

  return insights.slice(0, 4);
}

/**
 * Gera texto formatado do relatório mensal para compartilhamento via Share do React Native.
 */
export function gerarRelatorioMensalTexto(
  compras = [],
  produtosAgrupados = [],
  dataReferenciaISO = hojeISO()
) {
  const metricas = calcularMetricasPainel(compras, produtosAgrupados, dataReferenciaISO);
  const insights = gerarInsightsEmLinguagemClara(compras, produtosAgrupados, dataReferenciaISO);
  const ranking = calcularRankingMercadosMaisBaratos(compras, produtosAgrupados).slice(0, 3);

  const comprasMes = compras.filter(
    (item) => typeof item.data === 'string' && item.data.startsWith(metricas.prefixoMes)
  );

  const linhas = [
    `COMPRAS FÁCIL — Relatório de ${metricas.rotuloMes}`,
    '----------------------------------------',
    `Gasto no mês: ${formatarReais(metricas.gastoMes)} (${metricas.quantidadeComprasMes} ${
      metricas.quantidadeComprasMes === 1 ? 'registro' : 'registros'
    })`,
    `Acumulado em ${metricas.anoAtual}: ${formatarReais(metricas.acumuladoAno)}`,
    `Produtos acompanhados: ${metricas.produtosComMelhorPreco}`,
    `Produtos em alta recente: ${metricas.produtosEmAlta}`,
    `Economia estimada (vs. menor preço base): ${formatarReais(metricas.economiaEstimada)}`,
  ];

  if (ranking.length > 0) {
    linhas.push('', 'Mercados mais competitivos nas suas compras:');
    ranking.forEach((mercado, indice) => {
      linhas.push(
        `${indice + 1}. ${mercado.nome} — melhor preço em ${mercado.vitoriasMelhorPreco} ${
          mercado.vitoriasMelhorPreco === 1 ? 'produto' : 'produtos'
        } (gasto: ${formatarReais(mercado.totalGasto)})`
      );
    });
  }

  if (insights.length > 0) {
    linhas.push('', 'Destaques e alertas:');
    insights.forEach((insight) => {
      linhas.push(`• ${insight.mensagem}`);
    });
  }

  if (comprasMes.length > 0) {
    linhas.push('', `Últimas compras em ${metricas.rotuloMes}:`);
    comprasMes.slice(0, 8).forEach((item) => {
      const { precoBase, unidadeBase } = calcularPrecoBase(
        item.preco,
        item.conteudo,
        item.unidade
      );
      linhas.push(
        `- ${item.nome} (${item.mercado}): ${formatarReais(item.preco)} (${formatarReais(
          precoBase
        )}/${unidadeBase}) em ${formatarDataBR(item.data)}`
      );
    });
  }

  linhas.push('', 'Gerado pelo app Compras Fácil (Natal/RN).');
  return linhas.join('\n');
}
