/**
 * Arquivo: src/components/CabecalhoSecao.js
 * Papel na arquitetura: Cabeçalho padronizado para seções de conteúdo (título, subtítulo,
 * ícone Ionicons, contador opcional e ação à direita).
 * Conceitos demonstrados: Padronização tipográfica, hierarquia visual e slot de ação via props.
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { bordas, cores, espacamentos, tamanhosIcone, tipografia } from '../theme';

// CONCEITO: Componente de layout reutilizável — garante espaçamento e contraste idênticos
// nos títulos de seção em Comparar, Histórico, DetalheProduto e DetalheMercado.
export function CabecalhoSecao({
  titulo,
  subtitulo,
  icone,
  contador,
  acaoDireita,
  estilo,
}) {
  const temContador = typeof contador === 'number' && contador > 0;

  return (
    <View style={[styles.container, estilo]}>
      <View style={styles.linhaPrincipal}>
        <View style={styles.blocoEsquerda}>
          {icone ? (
            <Ionicons name={icone} size={tamanhosIcone.sm + 2} color={cores.primaria} />
          ) : null}
          <Text style={styles.titulo} numberOfLines={1}>
            {titulo}
          </Text>
          {temContador ? (
            <View style={styles.badgeContador}>
              <Text style={styles.textoContador}>{contador}</Text>
            </View>
          ) : null}
        </View>

        {acaoDireita ? <View style={styles.blocoDireita}>{acaoDireita}</View> : null}
      </View>

      {subtitulo ? (
        <Text style={styles.subtitulo}>{subtitulo}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: espacamentos.xs,
  },
  linhaPrincipal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espacamentos.sm,
  },
  blocoEsquerda: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacamentos.xs + 2,
    flex: 1,
  },
  blocoDireita: {
    flexShrink: 0,
  },
  titulo: {
    fontSize: tipografia.corpo,
    fontWeight: '800',
    letterSpacing: -0.2,
    color: cores.texto,
    flexShrink: 1,
  },
  badgeContador: {
    minWidth: 22,
    paddingHorizontal: espacamentos.xs + 2,
    paddingVertical: 2,
    borderRadius: bordas.pilula,
    backgroundColor: cores.primaria,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoContador: {
    fontSize: tipografia.micro - 1,
    fontWeight: '800',
    color: cores.textoClaro,
    fontVariant: ['tabular-nums'],
  },
  subtitulo: {
    fontSize: tipografia.micro,
    color: cores.textoSecundario,
    lineHeight: 17,
  },
});
