/**
 * Arquivo: src/components/SeletorMeses.js
 * Papel na arquitetura: Visão dos 12 meses do ano (com troca de ano), exibindo o
 * intervalo de datas e o valor gasto em cada mês. Ao selecionar um mês, abre a lista
 * de compras correspondente.
 * Conceitos demonstrados: Componentização, grade responsiva de 2 colunas,
 * acessibilidade (TAMANHO_MINIMO_TOQUE) e formatação monetária consistente.
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  bordas,
  cores,
  espacamentos,
  sombras,
  TAMANHO_MINIMO_TOQUE,
  tipografia,
} from '../theme';
import { formatarReais } from '../utils/preco';

export function SeletorMeses({
  anoSelecionado,
  aoMudarAno,
  prefixoMesAtualCalendario,
  aoAbrirMes,
  resumoMeses = [],
}) {
  return (
    <View style={styles.container}>
      <View style={styles.barraAno}>
        <View style={styles.seletorAno}>
          <Pressable
            onPress={() => aoMudarAno(anoSelecionado - 1)}
            accessibilityRole="button"
            accessibilityLabel={`Ano anterior (${anoSelecionado - 1})`}
            style={({ pressed }) => [styles.botaoAno, pressed && styles.pressionado]}
          >
            <Ionicons name="chevron-back" size={18} color={cores.primaria} />
          </Pressable>

          <Text style={styles.textoAno}>{anoSelecionado}</Text>

          <Pressable
            onPress={() => aoMudarAno(anoSelecionado + 1)}
            accessibilityRole="button"
            accessibilityLabel={`Próximo ano (${anoSelecionado + 1})`}
            style={({ pressed }) => [styles.botaoAno, pressed && styles.pressionado]}
          >
            <Ionicons name="chevron-forward" size={18} color={cores.primaria} />
          </Pressable>
        </View>

        <View style={styles.blocoOrientacao}>
          <Text style={styles.tituloSecao}>Meses de {anoSelecionado}</Text>
          <Text style={styles.subtituloSecao}>
            Toque em um mês para abrir a lista
          </Text>
        </View>
      </View>

      <View style={styles.gradeMeses}>
        {resumoMeses.map((mes) => {
          const temGasto = mes.quantidadeCompras > 0;
          const ehMesCorrente = mes.prefixoMes === prefixoMesAtualCalendario;

          return (
            <Pressable
              key={mes.prefixoMes}
              onPress={() => aoAbrirMes(mes.mesNumero)}
              accessibilityRole="button"
              accessibilityLabel={`Abrir lista de ${mes.nomeCompleto} de ${mes.ano}, gasto ${formatarReais(mes.totalGasto)}`}
              style={({ pressed }) => [
                styles.cartaoMes,
                temGasto && styles.cartaoMesComRegistro,
                ehMesCorrente && styles.cartaoMesCorrente,
                pressed && styles.pressionado,
              ]}
            >
              <View style={styles.topoCartao}>
                <Text style={styles.nomeMes} numberOfLines={1}>
                  {mes.nomeCompleto}
                </Text>

                <View style={styles.ladoDireitoTopo}>
                  {ehMesCorrente ? (
                    <View style={styles.seloAtual}>
                      <Text style={styles.textoSeloAtual}>Atual</Text>
                    </View>
                  ) : null}
                  <Ionicons
                    name="chevron-forward"
                    size={15}
                    color={temGasto ? cores.primaria : cores.inativo}
                  />
                </View>
              </View>

              <Text style={styles.datasMes} numberOfLines={1}>
                {mes.dataInicioBR.slice(0, 5)} a {mes.dataFimBR}
              </Text>

              <Text
                style={[styles.gastoMes, temGasto && styles.gastoMesAtivo]}
                numberOfLines={1}
              >
                {formatarReais(mes.totalGasto)}
              </Text>

              <Text style={styles.qtdCompras} numberOfLines={1}>
                {mes.quantidadeCompras === 0
                  ? 'Sem registros'
                  : mes.quantidadeCompras === 1
                  ? '1 registro'
                  : `${mes.quantidadeCompras} registros`}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: espacamentos.sm,
  },
  barraAno: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espacamentos.sm,
    backgroundColor: cores.superficie,
    borderRadius: bordas.grande,
    borderWidth: 1,
    borderColor: cores.bordaSuave,
    paddingHorizontal: espacamentos.sm,
    paddingVertical: espacamentos.sm,
    ...sombras.cartao,
  },
  seletorAno: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: cores.fundo,
    borderRadius: bordas.pilula,
    borderWidth: 1,
    borderColor: cores.borda,
    paddingHorizontal: 2,
  },
  botaoAno: {
    minWidth: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoAno: {
    fontSize: tipografia.corpo,
    fontWeight: '800',
    color: cores.texto,
    paddingHorizontal: 6,
  },
  blocoOrientacao: {
    flex: 1,
    alignItems: 'flex-end',
  },
  tituloSecao: {
    fontSize: tipografia.pequeno,
    fontWeight: '700',
    color: cores.texto,
  },
  subtituloSecao: {
    fontSize: 11,
    color: cores.textoSecundario,
  },
  gradeMeses: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: espacamentos.sm,
  },
  cartaoMes: {
    width: '48.5%',
    minHeight: TAMANHO_MINIMO_TOQUE,
    backgroundColor: cores.superficie,
    borderRadius: bordas.grande,
    borderWidth: 1,
    borderColor: cores.bordaSuave,
    padding: espacamentos.md,
    gap: 3,
    ...sombras.cartao,
  },
  cartaoMesComRegistro: {
    borderColor: cores.sucessoBordaSuave,
    backgroundColor: cores.sucessoSuperficieSuave,
  },
  cartaoMesCorrente: {
    borderColor: cores.primaria,
    borderWidth: 1.5,
  },
  topoCartao: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  nomeMes: {
    flex: 1,
    fontSize: tipografia.corpo,
    fontWeight: '700',
    color: cores.texto,
  },
  ladoDireitoTopo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  seloAtual: {
    backgroundColor: cores.primariaClara,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: bordas.pilula,
  },
  textoSeloAtual: {
    fontSize: 10,
    fontWeight: '700',
    color: cores.primaria,
  },
  datasMes: {
    fontSize: 11,
    color: cores.textoSecundario,
    fontWeight: '500',
  },
  gastoMes: {
    fontSize: tipografia.subtitulo,
    fontWeight: '800',
    color: cores.inativo,
    marginTop: 4,
  },
  gastoMesAtivo: {
    color: cores.primaria,
  },
  qtdCompras: {
    fontSize: 11,
    color: cores.textoSecundario,
    fontWeight: '600',
  },
  pressionado: {
    opacity: 0.82,
  },
});
