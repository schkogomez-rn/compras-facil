/**
 * Arquivo: src/components/EsqueletoCarregando.js
 * Papel na arquitetura: Placeholder animado (skeleton loading) nativo para telas, listas
 * e gráficos enquanto os dados locais ou do Supabase estão carregando.
 * Conceitos demonstrados: Animated API do React Native (useNativeDriver), limpeza de animação
 * no unmount e feedback visual progressivo sem bibliotecas extras.
 */

import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { bordas, cores, espacamentos, sombras } from '../theme';

// CONCEITO: Animated.loop com useNativeDriver: true — roda a pulsação de opacidade na thread
// nativa sem bloquear o JavaScript durante o carregamento inicial do AsyncStorage/Supabase.
export function BlocoEsqueleto({ altura = 16, largura = '100%', raio = bordas.pequena, estilo }) {
  const opacidade = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const animacao = Animated.loop(
      Animated.sequence([
        Animated.timing(opacidade, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(opacidade, {
          toValue: 0.45,
          duration: 700,
          useNativeDriver: true,
        }),
      ])
    );

    animacao.start();
    return () => {
      animacao.stop();
    };
  }, [opacidade]);

  return (
    <Animated.View
      accessible={false}
      style={[
        styles.bloco,
        {
          height: altura,
          width: largura,
          borderRadius: raio,
          opacity: opacidade,
        },
        estilo,
      ]}
    />
  );
}

export function EsqueletoCarregando({ quantidade = 3, mostrarGradeResumo = false, estilo }) {
  const itens = Array.from({ length: quantidade }, (_, indice) => indice);

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Carregando conteúdo"
      style={[styles.container, estilo]}
    >
      {mostrarGradeResumo ? (
        <View style={styles.grade}>
          <View style={styles.cartaoPequeno}>
            <BlocoEsqueleto altura={12} largura="55%" />
            <BlocoEsqueleto altura={24} largura="78%" />
            <BlocoEsqueleto altura={11} largura="62%" />
          </View>
          <View style={styles.cartaoPequeno}>
            <BlocoEsqueleto altura={12} largura="55%" />
            <BlocoEsqueleto altura={24} largura="72%" />
            <BlocoEsqueleto altura={11} largura="68%" />
          </View>
        </View>
      ) : null}

      {itens.map((chave) => (
        <View key={chave} style={styles.cartaoLista}>
          <View style={styles.linhaTopo}>
            <BlocoEsqueleto altura={16} largura="60%" />
            <BlocoEsqueleto altura={20} largura="24%" raio={bordas.pilula} />
          </View>
          <BlocoEsqueleto altura={22} largura="42%" />
          <BlocoEsqueleto altura={12} largura="82%" />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: espacamentos.sm,
    paddingHorizontal: espacamentos.md,
    paddingVertical: espacamentos.sm,
  },
  bloco: {
    backgroundColor: cores.esqueletoBase,
  },
  grade: {
    flexDirection: 'row',
    gap: espacamentos.sm,
  },
  cartaoPequeno: {
    flex: 1,
    backgroundColor: cores.superficie,
    borderRadius: bordas.grande,
    borderWidth: 1,
    borderColor: cores.bordaSuave,
    padding: espacamentos.md,
    gap: espacamentos.sm,
    ...sombras.cartao,
  },
  cartaoLista: {
    backgroundColor: cores.superficie,
    borderRadius: bordas.grande,
    borderWidth: 1,
    borderColor: cores.bordaSuave,
    padding: espacamentos.md,
    gap: espacamentos.sm,
    ...sombras.cartao,
  },
  linhaTopo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: espacamentos.sm,
  },
});
