/**
 * Arquivo: src/components/CartaoResumo.js
 * Papel na arquitetura: Cartão padronizado de KPI/resumo analítico seguindo a hierarquia
 * visual oficial do app: título -> valor principal -> detalhes secundários (com selo opcional).
 * Conceitos demonstrados: Hierarquia tipográfica, números tabulares (tabular-nums),
 * acessibilidade em cartões interativos e reutilização do componente Selo.
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  bordas,
  cores,
  espacamentos,
  estilosTipografia,
  sombras,
  status,
  tamanhosIcone,
  TAMANHO_MINIMO_TOQUE,
  tipografia,
} from '../theme';
import { Selo } from './Selo';

// CONCEITO: Ordem visual consistente — título contextual no topo, valor principal em destaque
// e detalhe secundário (ou variação) na base, facilitando a leitura rápida no mercado.
export function CartaoResumo({
  titulo,
  valor,
  detalhe,
  icone,
  variante = 'neutro', // 'neutro' | 'economia' | 'melhorPreco' | 'alta'
  variacaoTexto,
  variacaoVariante,
  variacaoIcone,
  aoPressionar,
  accessibilityLabel,
  estilo,
}) {
  const token = status[variante] || status.neutro;
  const corValor =
    variante === 'economia'
      ? cores.primaria
      : variante === 'alta'
      ? cores.erroEscuro
      : variante === 'melhorPreco'
      ? cores.amareloTextoContraste
      : cores.texto;

  const conteudo = (
    <>
      <View style={styles.linhaTopo}>
        {icone ? (
          <View style={[styles.iconeCaixa, { backgroundColor: token.fundo, borderColor: token.borda }]}>
            <Ionicons name={icone} size={tamanhosIcone.xs} color={token.texto} />
          </View>
        ) : null}
        <Text style={styles.titulo} numberOfLines={1}>
          {titulo}
        </Text>
        {aoPressionar ? (
          <Ionicons name="chevron-forward" size={tamanhosIcone.xs} color={cores.inativo} />
        ) : null}
      </View>

      <Text style={[styles.valor, { color: corValor }]} numberOfLines={1} adjustsFontSizeToFit>
        {valor}
      </Text>

      <View style={styles.rodape}>
        {variacaoTexto ? (
          <Selo
            texto={variacaoTexto}
            variante={variacaoVariante || variante}
            icone={variacaoIcone}
          />
        ) : null}
        {detalhe ? (
          <Text style={styles.detalhe} numberOfLines={2}>
            {detalhe}
          </Text>
        ) : null}
      </View>
    </>
  );

  if (aoPressionar) {
    return (
      <Pressable
        onPress={aoPressionar}
        accessibilityRole="button"
        accessibilityLabel={
          accessibilityLabel || `${titulo}: ${valor}${detalhe ? `. ${detalhe}` : ''}`
        }
        style={({ pressed }) => [
          styles.cartao,
          pressed && styles.cartaoPressionado,
          estilo,
        ]}
      >
        {conteudo}
      </Pressable>
    );
  }

  return (
    <View
      accessible
      accessibilityLabel={
        accessibilityLabel || `${titulo}: ${valor}${detalhe ? `. ${detalhe}` : ''}`
      }
      style={[styles.cartao, estilo]}
    >
      {conteudo}
    </View>
  );
}

const styles = StyleSheet.create({
  cartao: {
    minHeight: TAMANHO_MINIMO_TOQUE,
    backgroundColor: cores.superficie,
    borderRadius: bordas.grande,
    borderWidth: 1,
    borderColor: cores.borda,
    padding: espacamentos.md,
    gap: espacamentos.xs + 2,
    ...sombras.cartao,
  },
  cartaoPressionado: {
    opacity: 0.88,
    borderColor: cores.primaria,
  },
  linhaTopo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacamentos.xs + 2,
  },
  iconeCaixa: {
    width: 24,
    height: 24,
    borderRadius: bordas.pequena - 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titulo: {
    flex: 1,
    fontSize: tipografia.micro,
    fontWeight: '700',
    color: cores.textoSecundario,
  },
  valor: {
    fontSize: tipografia.titulo,
    ...estilosTipografia.preco,
  },
  rodape: {
    gap: espacamentos.xs,
  },
  detalhe: {
    fontSize: tipografia.micro,
    color: cores.textoSecundario,
    fontWeight: '500',
    lineHeight: 16,
  },
});
