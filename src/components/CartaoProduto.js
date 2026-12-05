/**
 * Arquivo: src/components/CartaoProduto.js
 * Papel na arquitetura: Cartão reutilizável da lista de comparação. Exibe o produto,
 * o selo "Melhor preço", o menor preço por unidade base (por kg, L ou un) e o mercado vencedor.
 * Conceitos demonstrados: Componentização, props, acessibilidade e formatação de valores.
 */

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { bordas, cores, espacamentos, TAMANHO_MINIMO_TOQUE, tipografia } from '../theme';
import { formatarDataBR, formatarReais } from '../utils/preco';

// CONCEITO: Props — recebe o objeto agrupado "produto" e a função "aoPressionar"
// para manter o componente visual desacoplado da navegação.
export function CartaoProduto({ produto, variacao, aoPressionar }) {
  const { melhorCompra, nome, marca, totalRegistros, totalMercados } = produto;

  return (
    <Pressable
      onPress={aoPressionar}
      accessibilityRole="button"
      accessibilityLabel={`Ver histórico de preços de ${nome}${marca ? ` ${marca}` : ''}`}
      style={({ pressed }) => [styles.cartao, pressed && styles.cartaoPressionado]}
    >
      <View style={styles.topo}>
        <View style={styles.blocoTitulo}>
          <Text style={styles.nome} numberOfLines={2}>
            {nome}
          </Text>
          {marca ? (
            <Text style={styles.marca} numberOfLines={1}>
              {marca}
            </Text>
          ) : null}
        </View>

        <View style={styles.seloMelhorPreco}>
          <Ionicons name="trophy" size={14} color={cores.sucesso} />
          <Text style={styles.textoSelo}>Melhor preço</Text>
        </View>
      </View>

      <View style={styles.linhaPreco}>
        <View>
          <Text style={styles.precoBase}>
            {formatarReais(melhorCompra.precoBase)}
            <Text style={styles.unidadeBase}> / {melhorCompra.unidadeBase}</Text>
          </Text>
          <Text style={styles.detalheEmbalagem}>
            {formatarReais(melhorCompra.preco)} por {melhorCompra.conteudo} {melhorCompra.unidade}
          </Text>
        </View>

        <Ionicons name="chevron-forward" size={20} color={cores.inativo} />
      </View>

      <View style={styles.rodape}>
        <View style={styles.infoMercado}>
          <Ionicons name="storefront-outline" size={15} color={cores.primaria} />
          <Text style={styles.textoMercado} numberOfLines={1}>
            {melhorCompra.mercado}
          </Text>
        </View>

        <Text style={styles.meta}>
          {totalRegistros} {totalRegistros === 1 ? 'registro' : 'registros'} · {totalMercados}{' '}
          {totalMercados === 1 ? 'mercado' : 'mercados'} · {formatarDataBR(melhorCompra.data)}
        </Text>
      </View>

      {variacao && variacao.tipo === 'alta' ? (
        <View style={styles.alertaVariacao}>
          <Ionicons name="trending-up" size={14} color={cores.erro} />
          <Text style={styles.textoAlertaVariacao}>{variacao.mensagem}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cartao: {
    minHeight: TAMANHO_MINIMO_TOQUE,
    backgroundColor: cores.superficie,
    borderRadius: bordas.grande,
    padding: espacamentos.lg,
    marginBottom: espacamentos.md,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  cartaoPressionado: {
    opacity: 0.9,
    borderColor: cores.primaria,
  },
  topo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: espacamentos.sm,
  },
  blocoTitulo: {
    flex: 1,
  },
  nome: {
    fontSize: tipografia.subtitulo,
    fontWeight: '700',
    color: cores.texto,
  },
  marca: {
    fontSize: tipografia.pequeno,
    color: cores.textoSecundario,
    marginTop: 2,
  },
  seloMelhorPreco: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: cores.sucessoClaro,
    paddingHorizontal: espacamentos.sm,
    paddingVertical: espacamentos.xs,
    borderRadius: bordas.pilula,
  },
  textoSelo: {
    fontSize: tipografia.micro,
    fontWeight: '700',
    color: cores.sucesso,
  },
  linhaPreco: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: espacamentos.md,
    paddingTop: espacamentos.sm,
    borderTopWidth: 1,
    borderTopColor: cores.fundo,
  },
  precoBase: {
    fontSize: tipografia.titulo,
    fontWeight: '800',
    color: cores.primaria,
  },
  unidadeBase: {
    fontSize: tipografia.pequeno,
    fontWeight: '600',
    color: cores.textoSecundario,
  },
  detalheEmbalagem: {
    fontSize: tipografia.pequeno,
    color: cores.textoSecundario,
    marginTop: 2,
  },
  rodape: {
    marginTop: espacamentos.sm,
    gap: 4,
  },
  infoMercado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  textoMercado: {
    fontSize: tipografia.corpo,
    fontWeight: '600',
    color: cores.texto,
    flex: 1,
  },
  meta: {
    fontSize: tipografia.micro,
    color: cores.textoSecundario,
  },
  alertaVariacao: {
    marginTop: espacamentos.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: cores.erroClaro,
    paddingHorizontal: espacamentos.sm,
    paddingVertical: 6,
    borderRadius: bordas.pequena,
  },
  textoAlertaVariacao: {
    flex: 1,
    fontSize: tipografia.micro,
    color: cores.erro,
    fontWeight: '600',
  },
});
