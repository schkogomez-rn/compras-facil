/**
 * Arquivo: src/components/PainelInsights.js
 * Papel na arquitetura: Exibe insights financeiros em linguagem clara gerados por função pura
 * (gerarInsightsEmLinguagemClara), com navegação contextual ao toque para o detalhe relevante.
 * Conceitos demonstrados: Desacoplamento entre cálculo puro e UI, uso de tokens semânticos
 * (status) e navegação contextual acessível.
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ICONES_DOMINIO } from '../navigation/icones';
import {
  bordas,
  cores,
  espacamentos,
  sombras,
  status,
  TAMANHO_MINIMO_TOQUE,
  tipografia,
} from '../theme';
import { CabecalhoSecao } from './CabecalhoSecao';

// CONCEITO: Mapeamento de ícones por tipo de insight usando ICONES_DOMINIO.
function obterIconeInsight(tipo) {
  if (tipo === 'alta') {
    return ICONES_DOMINIO.alta;
  }
  if (tipo === 'melhorPreco') {
    return ICONES_DOMINIO.melhorPreco;
  }
  if (tipo === 'economia') {
    return ICONES_DOMINIO.queda;
  }
  return ICONES_DOMINIO.insights;
}

export function PainelInsights({ insights = [], aoPressionarInsight }) {
  if (!Array.isArray(insights) || insights.length === 0) {
    return null;
  }

  return (
    <View style={styles.cartao}>
      <CabecalhoSecao
        titulo="Insights das suas compras"
        subtitulo="Destaques automáticos a partir do seu histórico real"
        icone={ICONES_DOMINIO.insights}
        contador={insights.length}
      />

      <View style={styles.lista}>
        {insights.map((insight) => {
          const token = status[insight.tipo] || status.neutro;
          const icone = obterIconeInsight(insight.tipo);

          return (
            <Pressable
              key={insight.id}
              onPress={() => aoPressionarInsight && aoPressionarInsight(insight)}
              accessibilityRole="button"
              accessibilityLabel={`${insight.titulo}: ${insight.mensagem}`}
              style={({ pressed }) => [
                styles.itemInsight,
                {
                  backgroundColor: token.fundo,
                  borderColor: token.borda,
                },
                pressed && styles.pressionado,
              ]}
            >
              <View style={[styles.circuloIcone, { backgroundColor: cores.superficie }]}>
                <Ionicons name={icone} size={16} color={token.texto} />
              </View>

              <View style={styles.blocoTexto}>
                <Text style={[styles.tituloInsight, { color: token.texto }]}>
                  {insight.titulo}
                </Text>
                <Text style={styles.mensagemInsight}>{insight.mensagem}</Text>
              </View>

              <Ionicons name={ICONES_DOMINIO.avancar} size={16} color={token.texto} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cartao: {
    backgroundColor: cores.superficie,
    borderRadius: bordas.grande,
    borderWidth: 1,
    borderColor: cores.borda,
    padding: espacamentos.md,
    gap: espacamentos.sm,
    ...sombras.cartao,
  },
  lista: {
    gap: espacamentos.xs + 2,
  },
  itemInsight: {
    minHeight: TAMANHO_MINIMO_TOQUE,
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacamentos.sm,
    paddingHorizontal: espacamentos.md,
    paddingVertical: espacamentos.sm,
    borderRadius: bordas.media,
    borderWidth: 1,
  },
  circuloIcone: {
    width: 32,
    height: 32,
    borderRadius: bordas.pilula,
    alignItems: 'center',
    justifyContent: 'center',
  },
  blocoTexto: {
    flex: 1,
    gap: 2,
  },
  tituloInsight: {
    fontSize: tipografia.micro,
    fontWeight: '800',
  },
  mensagemInsight: {
    fontSize: tipografia.pequeno,
    color: cores.texto,
    fontWeight: '600',
    lineHeight: 18,
  },
  pressionado: {
    opacity: 0.84,
  },
});
