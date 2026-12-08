/**
 * Arquivo: src/components/BotaoIcone.js
 * Papel na arquitetura: Botão circular/pílula centrado em ícone Ionicons com área mínima
 * de toque garantida (44px) e rótulo de acessibilidade obrigatório.
 * Conceitos demonstrados: Acessibilidade mobile (TAMANHO_MINIMO_TOQUE), variantes visuais
 * centralizadas no tema e feedback tátil/visual ao pressionar.
 */

import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  bordas,
  cores,
  status,
  tamanhosIcone,
  TAMANHO_MINIMO_TOQUE,
} from '../theme';

// CONCEITO: Padronização de toque — mesmo quando o ícone mede 18–22px, o Pressable
// mantém no mínimo TAMANHO_MINIMO_TOQUE (44x44px) para evitar erros de clique no celular.
export function BotaoIcone({
  icone,
  aoPressionar,
  accessibilityLabel,
  variante = 'fantasma', // 'fantasma' | 'cabecalho' | 'primario' | 'suave' | 'perigo'
  tamanhoIcone = tamanhosIcone.md,
  desabilitado = false,
  estilo,
}) {
  const corIcone =
    variante === 'cabecalho' || variante === 'primario'
      ? cores.textoClaro
      : variante === 'perigo'
      ? status.alta.texto
      : cores.primaria;

  const estiloVariante =
    variante === 'primario'
      ? styles.primario
      : variante === 'suave'
      ? styles.suave
      : variante === 'perigo'
      ? styles.perigo
      : styles.fantasma;

  return (
    <Pressable
      onPress={aoPressionar}
      disabled={desabilitado}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: desabilitado }}
      style={({ pressed }) => [
        styles.base,
        estiloVariante,
        desabilitado && styles.desabilitado,
        pressed && !desabilitado && styles.pressionado,
        estilo,
      ]}
    >
      <Ionicons name={icone} size={tamanhoIcone} color={corIcone} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minWidth: TAMANHO_MINIMO_TOQUE,
    minHeight: TAMANHO_MINIMO_TOQUE,
    borderRadius: bordas.pilula,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fantasma: {
    backgroundColor: 'transparent',
  },
  primario: {
    backgroundColor: cores.primaria,
  },
  suave: {
    backgroundColor: cores.primariaClara,
    borderWidth: 1,
    borderColor: cores.sucessoBorda,
  },
  perigo: {
    backgroundColor: status.alta.fundo,
    borderWidth: 1,
    borderColor: status.alta.borda,
  },
  pressionado: {
    opacity: 0.72,
  },
  desabilitado: {
    opacity: 0.45,
  },
});
