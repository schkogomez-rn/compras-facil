/**
 * Arquivo: src/components/RankingMercados.js
 * Papel na arquitetura: Gráfico de barras horizontais + ranking dos supermercados mais baratos
 * para os produtos que o usuário compra, destacando a posição do mercado atual em DetalheMercado.
 * Conceitos demonstrados: Visualização proporcional comparativa, reutilização de Selo e
 * CabecalhoSecao, e transparência sobre dados reais do usuário.
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ICONES_DOMINIO } from '../navigation/icones';
import {
  bordas,
  cores,
  espacamentos,
  estilosTipografia,
  sombras,
  status,
  tipografia,
} from '../theme';
import { formatarReais } from '../utils/preco';
import { CabecalhoSecao } from './CabecalhoSecao';
import { Selo } from './Selo';

// CONCEITO: Gráfico horizontal comparativo — mostra a taxa de vitórias de menor preço
// e o desvio médio em relação ao menor preço base de cada produto comprado pelo usuário.
export function RankingMercados({
  ranking = [],
  nomeMercadoDestaque = '',
  limite = 6,
}) {
  const chaveDestaque = String(nomeMercadoDestaque || '').trim().toLowerCase();
  const itensExibidos = ranking.slice(0, limite);
  const maiorVitoria = Math.max(1, ...itensExibidos.map((item) => item.vitoriasMelhorPreco));

  return (
    <View style={styles.cartao}>
      <CabecalhoSecao
        titulo="Ranking de mercados mais baratos"
        subtitulo="Baseado no menor preço por unidade base dos produtos que você compra"
        icone={ICONES_DOMINIO.melhorPreco}
        contador={ranking.length}
      />

      {itensExibidos.length === 0 ? (
        <View style={styles.caixaVazia}>
          <Ionicons name={ICONES_DOMINIO.mercadosContorno} size={20} color={cores.inativo} />
          <Text style={styles.textoVazio}>
            Registre compras em diferentes mercados para montar automaticamente o ranking de onde
            seus produtos saem mais baratos.
          </Text>
        </View>
      ) : (
        <View style={styles.lista}>
          {itensExibidos.map((item, indice) => {
            const ehAtual = chaveDestaque && item.chave === chaveDestaque;
            const ehLider = indice === 0 && item.vitoriasMelhorPreco > 0;
            const larguraBarraPct = Math.max(
              10,
              Math.round((item.vitoriasMelhorPreco / maiorVitoria) * 100)
            );

            return (
              <View
                key={item.chave}
                accessible
                accessibilityLabel={`${indice + 1}º lugar: ${item.nome}, melhor preço em ${item.vitoriasMelhorPreco} produtos, gasto total ${formatarReais(item.totalGasto)}`}
                style={[
                  styles.linhaMercado,
                  ehAtual && styles.linhaMercadoDestaque,
                ]}
              >
                <View style={styles.topoLinha}>
                  <View style={styles.esquerdaLinha}>
                    <View
                      style={[
                        styles.posicaoBadge,
                        ehLider && styles.posicaoLider,
                      ]}
                    >
                      <Text
                        style={[
                          styles.textoPosicao,
                          ehLider && styles.textoPosicaoLider,
                        ]}
                      >
                        {indice + 1}º
                      </Text>
                    </View>

                    <View style={styles.blocoNome}>
                      <Text style={styles.nomeMercado} numberOfLines={1}>
                        {item.nome}
                        {ehAtual ? ' (atual)' : ''}
                      </Text>
                      <Text style={styles.detalheLinha} numberOfLines={1}>
                        {item.vitoriasMelhorPreco}{' '}
                        {item.vitoriasMelhorPreco === 1 ? 'melhor preço' : 'melhores preços'} ·{' '}
                        {item.produtosDistintos}{' '}
                        {item.produtosDistintos === 1 ? 'produto' : 'produtos'}
                      </Text>
                    </View>
                  </View>

                  <Selo
                    texto={
                      item.desvioMedioPercentual === 0
                        ? 'Mais barato'
                        : `+${item.desvioMedioPercentual}% média`
                    }
                    variante={
                      item.desvioMedioPercentual === 0
                        ? 'melhorPreco'
                        : item.desvioMedioPercentual <= 8
                        ? 'economia'
                        : 'alta'
                    }
                    destaque={ehLider}
                    icone={
                      item.desvioMedioPercentual === 0
                        ? ICONES_DOMINIO.melhorPreco
                        : ICONES_DOMINIO.alta
                    }
                  />
                </View>

                <View style={styles.trilhaBarra}>
                  <View
                    style={[
                      styles.preenchimentoBarra,
                      {
                        width: `${larguraBarraPct}%`,
                        backgroundColor: ehLider
                          ? cores.amareloOferta
                          : ehAtual
                          ? cores.primaria
                          : cores.hortela,
                      },
                    ]}
                  />
                </View>

                <View style={styles.rodapeLinha}>
                  <Text style={styles.textoRodape}>
                    {item.totalCompras} {item.totalCompras === 1 ? 'compra' : 'compras'}
                  </Text>
                  <Text style={styles.gastoRodape}>
                    Total: {formatarReais(item.totalGasto)}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      )}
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
  caixaVazia: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacamentos.sm,
    backgroundColor: cores.fundo,
    borderRadius: bordas.media,
    borderWidth: 1,
    borderColor: cores.bordaSuave,
    padding: espacamentos.md,
  },
  textoVazio: {
    flex: 1,
    fontSize: tipografia.pequeno,
    color: cores.textoSecundario,
    lineHeight: 18,
  },
  lista: {
    gap: espacamentos.sm,
  },
  linhaMercado: {
    backgroundColor: cores.fundo,
    borderRadius: bordas.media,
    borderWidth: 1,
    borderColor: cores.bordaSuave,
    padding: espacamentos.sm + 2,
    gap: espacamentos.xs + 2,
  },
  linhaMercadoDestaque: {
    backgroundColor: status.economia.fundo,
    borderColor: cores.primaria,
    borderWidth: 1.5,
  },
  topoLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espacamentos.sm,
  },
  esquerdaLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacamentos.sm,
    flex: 1,
  },
  posicaoBadge: {
    width: 28,
    height: 28,
    borderRadius: bordas.pilula,
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  posicaoLider: {
    backgroundColor: cores.amareloOferta,
    borderColor: cores.amareloBorda,
  },
  textoPosicao: {
    fontSize: tipografia.micro,
    fontWeight: '800',
    color: cores.textoSecundario,
    fontVariant: ['tabular-nums'],
  },
  textoPosicaoLider: {
    color: cores.verdeNoite,
  },
  blocoNome: {
    flex: 1,
  },
  nomeMercado: {
    fontSize: tipografia.pequeno,
    fontWeight: '800',
    color: cores.texto,
  },
  detalheLinha: {
    fontSize: tipografia.micro,
    color: cores.textoSecundario,
  },
  trilhaBarra: {
    height: 8,
    borderRadius: bordas.pilula,
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.bordaSuave,
    overflow: 'hidden',
  },
  preenchimentoBarra: {
    height: '100%',
    borderRadius: bordas.pilula,
  },
  rodapeLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  textoRodape: {
    fontSize: 11,
    color: cores.textoSecundario,
    fontWeight: '600',
  },
  gastoRodape: {
    fontSize: 11,
    ...estilosTipografia.preco,
    color: cores.primariaEscura,
  },
});
