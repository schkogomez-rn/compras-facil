/**
 * Arquivo: src/components/LogoCestinha.js
 * Papel na arquitetura: Marca visual reutilizável do app (cesta de compras com alça curva
 * em Amarelo Oferta e marca de verificação central, em caixa com cantos arredondados em 25%).
 * Conceitos demonstrados: Composição vetorial/geométrica multiplataforma sem dependências nativas.
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { cores } from '../theme';

const VARIANTES = {
  verde: {
    fundo: cores.primaria,
    alca: cores.amareloOferta,
    cesta: cores.textoClaro,
    check: cores.primaria,
  },
  amarela: {
    fundo: cores.amareloOferta,
    alca: cores.verdeNoite,
    cesta: cores.textoClaro,
    check: cores.primaria,
  },
  amarelaEscura: {
    fundo: cores.amareloOferta,
    alca: cores.verdeNoite,
    cesta: cores.verdeNoite,
    check: cores.amareloOferta,
  },
  escura: {
    fundo: cores.verdeNoite,
    alca: cores.amareloOferta,
    cesta: cores.textoClaro,
    check: cores.verdeNoite,
  },
};

export function LogoCestinha({ tamanho = 56, variante = 'verde' }) {
  const paleta = VARIANTES[variante] || VARIANTES.verde;
  const raio = Math.round(tamanho * 0.25);
  const larguraCesta = Math.round(tamanho * 0.56);
  const alturaCesta = Math.round(tamanho * 0.36);
  const larguraAlca = Math.round(tamanho * 0.34);
  const alturaAlca = Math.round(tamanho * 0.24);
  const espessuraAlca = Math.max(2.5, Math.round(tamanho * 0.065));
  const tamanhoCheck = Math.max(12, Math.round(tamanho * 0.3));

  return (
    <View
      style={[
        styles.caixa,
        {
          width: tamanho,
          height: tamanho,
          borderRadius: raio,
          backgroundColor: paleta.fundo,
        },
      ]}
      accessible={false}
    >
      <View
        style={[
          styles.alca,
          {
            width: larguraAlca,
            height: alturaAlca,
            borderTopLeftRadius: larguraAlca / 2,
            borderTopRightRadius: larguraAlca / 2,
            borderWidth: espessuraAlca,
            borderBottomWidth: 0,
            borderColor: paleta.alca,
            marginBottom: -Math.max(2, Math.round(espessuraAlca * 0.55)),
          },
        ]}
      />

      <View
        style={[
          styles.cesta,
          {
            width: larguraCesta,
            height: alturaCesta,
            backgroundColor: paleta.cesta,
            borderTopLeftRadius: Math.max(3, Math.round(tamanho * 0.06)),
            borderTopRightRadius: Math.max(3, Math.round(tamanho * 0.06)),
            borderBottomLeftRadius: Math.max(6, Math.round(tamanho * 0.14)),
            borderBottomRightRadius: Math.max(6, Math.round(tamanho * 0.14)),
          },
        ]}
      >
        <Ionicons name="checkmark" size={tamanhoCheck} color={paleta.check} />
      </View>
    </View>
  );
}

export function MarcaCestinhaCabecalho({ titulo = 'Cestinha' }) {
  return (
    <View style={styles.marcaLinha}>
      <LogoCestinha tamanho={30} variante="amarela" />
      <Text style={styles.textoMarcaCabecalho}>{titulo}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  caixa: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  alca: {
    backgroundColor: 'transparent',
  },
  cesta: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  marcaLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  textoMarcaCabecalho: {
    color: cores.textoClaro,
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
});
