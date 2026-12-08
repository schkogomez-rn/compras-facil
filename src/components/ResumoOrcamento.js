/**
 * Arquivo: src/components/ResumoOrcamento.js
 * Papel na arquitetura: Cartão de resumo de gastos exibido na aba Comparar.
 * Mostra exclusivamente os valores gastos por mês e o acumulado no ano selecionado
 * (reiniciando zerado a cada término de ano), sem limite ou cálculos de saldo restante.
 * Conceitos demonstrados: Componentização, memoização de métricas financeiras e acessibilidade.
 */

import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ICONES_DOMINIO } from '../navigation/icones';
import {
  bordas,
  cores,
  espacamentos,
  estilosTipografia,
  sombras,
  status,
  TAMANHO_MINIMO_TOQUE,
  tipografia,
} from '../theme';
import { toqueLeve } from '../utils/haptics';
import {
  calcularAcumuladoAnual,
  calcularResumoMensal,
  formatarMesAnoLegivel,
} from '../utils/alertasOrcamento';
import { formatarReais, hojeISO } from '../utils/preco';

export function ResumoOrcamento({
  compras,
  totalProdutosEmAlta = 0,
  mesReferenciaISO = hojeISO(),
  anoReferencia,
  aoAbrirMes,
  aoAbrirAno,
}) {
  const anoCalculo = useMemo(
    () => Number(anoReferencia || String(mesReferenciaISO).slice(0, 4)) || Number(hojeISO().slice(0, 4)),
    [anoReferencia, mesReferenciaISO]
  );

  const resumoMes = useMemo(
    () => calcularResumoMensal(compras, 0, mesReferenciaISO),
    [compras, mesReferenciaISO]
  );

  const resumoAno = useMemo(
    () => calcularAcumuladoAnual(compras, anoCalculo),
    [compras, anoCalculo]
  );

  function abrirHistoricoMes() {
    if (!aoAbrirMes) {
      return;
    }
    toqueLeve();
    aoAbrirMes(resumoMes.mesReferencia);
  }

  function abrirHistoricoAno() {
    if (!aoAbrirAno) {
      return;
    }
    toqueLeve();
    aoAbrirAno(`${resumoAno.ano}-todos`);
  }

  return (
    <View style={styles.cartao}>
      <View style={styles.gradeGastos}>
        <Pressable
          onPress={abrirHistoricoMes}
          disabled={!aoAbrirMes}
          accessibilityRole={aoAbrirMes ? 'button' : 'text'}
          accessibilityLabel={`Gasto em ${formatarMesAnoLegivel(resumoMes.mesReferencia)}: ${formatarReais(resumoMes.totalGastoMes)}. Toque para abrir o histórico filtrado pelo mês.`}
          style={({ pressed }) => [
            styles.blocoGastoMes,
            aoAbrirMes && pressed && styles.blocoPressionado,
          ]}
        >
          <View style={styles.topoBloco}>
            <Ionicons name={ICONES_DOMINIO.orcamentoContorno} size={14} color={cores.primaria} />
            <Text style={styles.rotuloBloco} numberOfLines={1}>
              Gasto em {formatarMesAnoLegivel(resumoMes.mesReferencia)}
            </Text>
            {aoAbrirMes ? (
              <Ionicons name={ICONES_DOMINIO.avancar} size={13} color={cores.inativo} />
            ) : null}
          </View>
          <Text style={styles.valorMes}>{formatarReais(resumoMes.totalGastoMes)}</Text>
          <Text style={styles.detalheBloco}>
            {resumoMes.quantidadeComprasMes}{' '}
            {resumoMes.quantidadeComprasMes === 1 ? 'registro no mês' : 'registros no mês'}
            {aoAbrirMes ? ' · Ver histórico' : ''}
          </Text>
        </Pressable>

        <View style={styles.divisorVertical} />

        <Pressable
          onPress={abrirHistoricoAno}
          disabled={!aoAbrirAno}
          accessibilityRole={aoAbrirAno ? 'button' : 'text'}
          accessibilityLabel={`Acumulado de ${resumoAno.ano}: ${formatarReais(resumoAno.totalAcumuladoAno)}`}
          style={({ pressed }) => [
            styles.blocoGastoAno,
            aoAbrirAno && pressed && styles.blocoPressionado,
          ]}
        >
          <View style={styles.topoBloco}>
            <Ionicons name={ICONES_DOMINIO.estatisticas} size={14} color={cores.primariaEscura} />
            <Text style={styles.rotuloBloco} numberOfLines={1}>
              Acumulado {resumoAno.ano}
            </Text>
            {aoAbrirAno ? (
              <Ionicons name={ICONES_DOMINIO.avancar} size={13} color={cores.inativo} />
            ) : null}
          </View>
          <Text style={styles.valorAno}>{formatarReais(resumoAno.totalAcumuladoAno)}</Text>
          <Text style={styles.detalheAno}>Zera a cada fim de ano</Text>
        </Pressable>
      </View>

      {totalProdutosEmAlta > 0 ? (
        <View style={styles.bannerAlta}>
          <Ionicons name={ICONES_DOMINIO.alta} size={15} color={status.alta.texto} />
          <Text style={styles.textoBannerAlta}>
            {totalProdutosEmAlta}{' '}
            {totalProdutosEmAlta === 1
              ? 'produto subiu de preço na última compra.'
              : 'produtos subiram de preço na última compra.'}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  cartao: {
    backgroundColor: cores.superficie,
    borderRadius: bordas.grande,
    paddingHorizontal: espacamentos.md,
    paddingVertical: espacamentos.md,
    marginBottom: espacamentos.sm,
    borderWidth: 1,
    borderColor: cores.borda,
    ...sombras.cartao,
  },
  gradeGastos: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: espacamentos.sm,
  },
  blocoGastoMes: {
    flex: 1,
    minHeight: TAMANHO_MINIMO_TOQUE,
    gap: 2,
  },
  blocoGastoAno: {
    flex: 1,
    minHeight: TAMANHO_MINIMO_TOQUE,
    gap: 2,
  },
  blocoPressionado: {
    opacity: 0.78,
  },
  divisorVertical: {
    width: 1,
    backgroundColor: cores.bordaSuave,
    marginVertical: 2,
  },
  topoBloco: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  rotuloBloco: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    color: cores.textoSecundario,
  },
  valorMes: {
    fontSize: 20,
    ...estilosTipografia.preco,
    color: cores.primaria,
    marginTop: 2,
  },
  valorAno: {
    fontSize: 20,
    ...estilosTipografia.preco,
    color: cores.texto,
    marginTop: 2,
  },
  detalheBloco: {
    fontSize: 11,
    color: cores.textoSecundario,
    fontWeight: '500',
  },
  detalheAno: {
    fontSize: 11,
    color: cores.primariaEscura,
    fontWeight: '600',
  },
  bannerAlta: {
    marginTop: espacamentos.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: status.alta.fundo,
    borderWidth: 1,
    borderColor: status.alta.borda,
    paddingHorizontal: espacamentos.sm,
    paddingVertical: 7,
    borderRadius: bordas.media,
  },
  textoBannerAlta: {
    flex: 1,
    fontSize: 12,
    color: status.alta.texto,
    fontWeight: '700',
  },
});
