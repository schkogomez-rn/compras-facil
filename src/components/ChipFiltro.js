/**
 * Arquivo: src/components/ChipFiltro.js
 * Papel na arquitetura: Chip de filtro acessível e reutilizável para filtros de tipo,
 * mês, bairro ou categoria com suporte a ícone, contador e variante semântica.
 * Conceitos demonstrados: Estado selecionado acessível (accessibilityState.selected),
 * área mínima de toque (TAMANHO_MINIMO_TOQUE) e feedback visual de pressionamento.
 */

import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  bordas,
  cores,
  espacamentos,
  status,
  tamanhosIcone,
  TAMANHO_MINIMO_TOQUE,
  tipografia,
} from '../theme';

// CONCEITO: Acessibilidade — informa ao leitor de tela se o filtro está ativo via
// accessibilityState={{ selected: ativo }} e respeita TAMANHO_MINIMO_TOQUE (44px).
export function ChipFiltro({
  rotulo,
  ativo = false,
  destaqueSuave = false,
  variante = 'primaria', // 'primaria' | 'alta' | 'economia' | 'melhorPreco'
  icone,
  aoPressionar,
  accessibilityLabel,
  estilo,
}) {
  const corAtiva =
    variante === 'alta'
      ? status.alta.fundoDestaque
      : variante === 'economia'
      ? status.economia.fundoDestaque
      : variante === 'melhorPreco'
      ? status.melhorPreco.fundoDestaque
      : cores.primaria;

  const corTextoAtivo =
    variante === 'melhorPreco' ? status.melhorPreco.textoDestaque : cores.textoClaro;

  const corIconeInativo =
    variante === 'alta'
      ? cores.erro
      : variante === 'economia'
      ? cores.sucesso
      : variante === 'melhorPreco'
      ? cores.amareloTextoContraste
      : cores.textoSecundario;

  return (
    <Pressable
      onPress={aoPressionar}
      accessibilityRole="button"
      accessibilityState={{ selected: ativo }}
      accessibilityLabel={accessibilityLabel || `Filtrar por ${rotulo}`}
      style={({ pressed }) => [
        styles.chip,
        destaqueSuave && !ativo && styles.chipDestaqueSuave,
        ativo && { backgroundColor: corAtiva, borderColor: corAtiva },
        pressed && styles.pressionado,
        estilo,
      ]}
    >
      {icone ? (
        <Ionicons
          name={icone}
          size={tamanhosIcone.xs}
          color={ativo ? corTextoAtivo : corIconeInativo}
        />
      ) : null}
      <Text
        numberOfLines={1}
        style={[
          styles.texto,
          destaqueSuave && !ativo && styles.textoDestaqueSuave,
          ativo && { color: corTextoAtivo },
        ]}
      >
        {rotulo}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: TAMANHO_MINIMO_TOQUE - 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espacamentos.xs + 1,
    paddingHorizontal: espacamentos.md,
    paddingVertical: espacamentos.xs + 2,
    borderRadius: bordas.pilula,
    backgroundColor: cores.fundo,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  chipDestaqueSuave: {
    backgroundColor: cores.primariaClara,
    borderColor: cores.sucessoBorda,
  },
  texto: {
    fontSize: tipografia.micro,
    fontWeight: '700',
    color: cores.textoSecundario,
  },
  textoDestaqueSuave: {
    color: cores.primariaEscura,
  },
  pressionado: {
    opacity: 0.82,
  },
});
