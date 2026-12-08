/**
 * Arquivo: src/components/EstadoVazio.js
 * Papel na arquitetura: Componente reutilizável exibido no ListEmptyComponent de todas
 * as FlatLists quando ainda não há itens ou o filtro não encontrou resultados.
 * Conceitos demonstrados: Componentização com props, uso de @expo/vector-icons (Ionicons)
 * e boa experiência do usuário em estados vazios.
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { bordas, cores, espacamentos, TAMANHO_MINIMO_TOQUE, tipografia } from '../theme';

// CONCEITO: Props — título, mensagem, ícone e botão opcional vêm por props,
// permitindo adaptar o mesmo componente para Comparar, Histórico, Detalhe e Mercados.
export function EstadoVazio({
  icone = 'basket-outline',
  titulo,
  mensagem,
  textoBotao,
  aoPressionarBotao,
}) {
  return (
    <View style={styles.container}>
      <View style={styles.circuloIcone}>
        <Ionicons name={icone} size={36} color={cores.primaria} />
      </View>

      <Text style={styles.titulo}>{titulo}</Text>
      <Text style={styles.mensagem}>{mensagem}</Text>

      {textoBotao && aoPressionarBotao ? (
        <Pressable
          onPress={aoPressionarBotao}
          accessibilityRole="button"
          accessibilityLabel={textoBotao}
          style={({ pressed }) => [styles.botao, pressed && styles.botaoPressionado]}
        >
          <Text style={styles.textoBotao}>{textoBotao}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: espacamentos.xl,
    paddingVertical: 40,
  },
  circuloIcone: {
    width: 72,
    height: 72,
    borderRadius: 18,
    backgroundColor: cores.hortela,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: espacamentos.md,
  },
  titulo: {
    fontSize: tipografia.subtitulo,
    fontWeight: '800',
    letterSpacing: -0.2,
    color: cores.texto,
    textAlign: 'center',
    marginBottom: espacamentos.xs,
  },
  mensagem: {
    fontSize: tipografia.corpo,
    color: cores.textoSecundario,
    textAlign: 'center',
    lineHeight: 21,
  },
  botao: {
    marginTop: espacamentos.lg,
    minHeight: TAMANHO_MINIMO_TOQUE + 2,
    paddingHorizontal: espacamentos.xl,
    backgroundColor: cores.primaria,
    borderRadius: bordas.pilula,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoPressionado: {
    opacity: 0.85,
  },
  textoBotao: {
    color: cores.textoClaro,
    fontSize: tipografia.corpo,
    fontWeight: '700',
  },
});
