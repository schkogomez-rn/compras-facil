/**
 * Arquivo: src/components/Selo.js
 * Papel na arquitetura: Selo (badge) semântico reutilizável com ícone Ionicons opcional
 * para destacar status de preço (melhor preço, economia/queda, alta ou neutro).
 * Conceitos demonstrados: Design tokens semânticos (WCAG AA), composição de componentes
 * e variação visual controlada por props.
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { bordas, espacamentos, status, tamanhosIcone, tipografia } from '../theme';

// CONCEITO: Mapeamento declarativo — conecta variantes semânticas aos tokens de theme.js
// evitando cores soltas espalhadas pelas telas.
export function Selo({
  texto,
  variante = 'neutro', // 'melhorPreco' | 'economia' | 'alta' | 'neutro'
  destaque = false,
  icone,
  tamanho = 'pequeno', // 'pequeno' | 'medio'
  estilo,
}) {
  const token = status[variante] || status.neutro;
  const corFundo = destaque ? token.fundoDestaque : token.fundo;
  const corTexto = destaque ? token.textoDestaque : token.texto;
  const corBorda = destaque ? token.fundoDestaque : token.borda;
  const ehMedio = tamanho === 'medio';

  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={texto}
      style={[
        styles.container,
        ehMedio && styles.containerMedio,
        {
          backgroundColor: corFundo,
          borderColor: corBorda,
        },
        estilo,
      ]}
    >
      {icone ? (
        <Ionicons
          name={icone}
          size={ehMedio ? tamanhosIcone.xs : 12}
          color={corTexto}
        />
      ) : null}
      <Text
        numberOfLines={1}
        style={[
          styles.texto,
          ehMedio && styles.textoMedio,
          { color: corTexto },
        ]}
      >
        {texto}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: espacamentos.xs,
    paddingHorizontal: espacamentos.sm + 1,
    paddingVertical: 3,
    borderRadius: bordas.pilula,
    borderWidth: 1,
  },
  containerMedio: {
    paddingHorizontal: espacamentos.md - 2,
    paddingVertical: 5,
  },
  texto: {
    fontSize: tipografia.micro,
    fontWeight: '800',
  },
  textoMedio: {
    fontSize: tipografia.pequeno,
  },
});
