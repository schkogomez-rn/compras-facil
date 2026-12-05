/**
 * Arquivo: src/components/CatalogoCodigoBarrasModal.js
 * Papel na arquitetura: Modal reutilizável que consulta a tabela produtos_codigo_barras
 * (sincronizada no Supabase e disponível offline) para pesquisar produtos já cadastrados
 * pelo código de barras, visualizar variações de preço e preencher o formulário para atualização.
 * Conceitos demonstrados: Modal, FlatList com keyExtractor e EstadoVazio, filtro com useMemo,
 * exibição de variação percentual e acessibilidade.
 */

import React, { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { bordas, cores, espacamentos, TAMANHO_MINIMO_TOQUE, tipografia } from '../theme';
import { formatarDataBR, formatarReais } from '../utils/preco';
import { CampoTexto } from './CampoTexto';
import { EstadoVazio } from './EstadoVazio';

export function CatalogoCodigoBarrasModal({
  visivel,
  produtos = [],
  aoSelecionar,
  aoFechar,
}) {
  const [busca, setBusca] = useState('');

  const produtosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) {
      return produtos;
    }

    return produtos.filter(
      (item) =>
        item.codigoBarras.includes(termo) ||
        item.nome.toLowerCase().includes(termo) ||
        (item.marca || '').toLowerCase().includes(termo) ||
        (item.melhorMercado || '').toLowerCase().includes(termo)
    );
  }, [busca, produtos]);

  function selecionarProduto(produto) {
    aoSelecionar(produto);
    setBusca('');
    aoFechar();
  }

  return (
    <Modal
      visible={visivel}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={aoFechar}
    >
      <SafeAreaView style={styles.container}>
        <View style={styles.cabecalho}>
          <View style={styles.blocoTitulo}>
            <Text style={styles.titulo}>Produtos por código de barras</Text>
            <Text style={styles.subtitulo}>
              Toque em um item para consultar variações e atualizar o preço
            </Text>
          </View>

          <Pressable
            onPress={aoFechar}
            accessibilityRole="button"
            accessibilityLabel="Fechar catálogo de códigos de barras"
            style={({ pressed }) => [styles.botaoFechar, pressed && styles.pressionado]}
          >
            <Ionicons name="close" size={24} color={cores.texto} />
          </Pressable>
        </View>

        <View style={styles.areaBusca}>
          <CampoTexto
            valor={busca}
            aoMudarTexto={setBusca}
            placeholder="Filtrar por código EAN, produto, marca ou mercado..."
            returnKeyType="search"
            accessibilityLabel="Filtrar produtos cadastrados por código de barras"
          />
        </View>

        {/* CONCEITO: FlatList com keyExtractor e EstadoVazio no ListEmptyComponent. */}
        <FlatList
          data={produtosFiltrados}
          keyExtractor={(item) => item.codigoBarras}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={
            produtosFiltrados.length === 0 ? styles.listaVazia : styles.conteudoLista
          }
          renderItem={({ item }) => {
            const temVariacao =
              item.variacaoPercentual !== null && item.variacaoPercentual !== undefined;
            const subiu = temVariacao && item.variacaoPercentual >= 5;
            const caiu = temVariacao && item.variacaoPercentual <= -5;

            return (
              <Pressable
                onPress={() => selecionarProduto(item)}
                accessibilityRole="button"
                accessibilityLabel={`Selecionar ${item.nome} código ${item.codigoBarras} para atualizar preço`}
                style={({ pressed }) => [styles.cartao, pressed && styles.pressionado]}
              >
                <View style={styles.topo}>
                  <View style={styles.blocoNome}>
                    <Text style={styles.nome}>
                      {item.nome}
                      {item.marca ? ` · ${item.marca}` : ''}
                    </Text>
                    <Text style={styles.ean}>
                      EAN: {item.codigoBarras} · {item.conteudoPadrao} {item.unidadePadrao}
                    </Text>
                  </View>

                  {temVariacao ? (
                    <View
                      style={[
                        styles.seloVariacao,
                        subiu && styles.seloAlta,
                        caiu && styles.seloQueda,
                      ]}
                    >
                      <Text
                        style={[
                          styles.textoVariacao,
                          subiu && styles.textoAlta,
                          caiu && styles.textoQueda,
                        ]}
                      >
                        {item.variacaoPercentual > 0
                          ? `+${Math.round(item.variacaoPercentual)}%`
                          : `${Math.round(item.variacaoPercentual)}%`}
                      </Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.blocoValores}>
                  <Text style={styles.linhaValor}>
                    Último preço:{' '}
                    <Text style={styles.valorDestaque}>
                      {formatarReais(item.ultimoPreco)}
                    </Text>{' '}
                    ({formatarReais(item.ultimoPrecoBase)}/{item.unidadeBase}) em{' '}
                    {item.ultimoMercado}
                  </Text>
                  <Text style={styles.linhaValor}>
                    Melhor preço:{' '}
                    <Text style={styles.valorMelhor}>
                      {formatarReais(item.menorPrecoBase)}/{item.unidadeBase}
                    </Text>{' '}
                    em {item.melhorMercado}
                  </Text>
                  <Text style={styles.meta}>
                    {item.totalRegistros}{' '}
                    {item.totalRegistros === 1 ? 'registro' : 'registros'} · Última atualização:{' '}
                    {formatarDataBR(item.ultimaData)}
                  </Text>
                </View>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <EstadoVazio
              icone="barcode-outline"
              titulo="Nenhum produto com código de barras"
              mensagem="Cadastre uma compra informando ou escaneando o código de barras para montar sua tabela de consulta rápida."
              textoBotao="Fechar"
              aoPressionarBotao={aoFechar}
            />
          }
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: cores.fundo,
  },
  cabecalho: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: espacamentos.lg,
    paddingVertical: espacamentos.md,
    backgroundColor: cores.superficie,
    borderBottomWidth: 1,
    borderBottomColor: cores.borda,
    gap: espacamentos.sm,
  },
  blocoTitulo: {
    flex: 1,
  },
  titulo: {
    fontSize: tipografia.subtitulo,
    fontWeight: '800',
    color: cores.texto,
  },
  subtitulo: {
    fontSize: tipografia.micro,
    color: cores.textoSecundario,
    marginTop: 2,
  },
  botaoFechar: {
    minWidth: TAMANHO_MINIMO_TOQUE,
    minHeight: TAMANHO_MINIMO_TOQUE,
    borderRadius: bordas.pilula,
    backgroundColor: cores.fundo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  areaBusca: {
    backgroundColor: cores.superficie,
    paddingHorizontal: espacamentos.lg,
    paddingTop: espacamentos.md,
    borderBottomWidth: 1,
    borderBottomColor: cores.borda,
  },
  conteudoLista: {
    padding: espacamentos.lg,
    paddingBottom: espacamentos.xl,
  },
  listaVazia: {
    flexGrow: 1,
    padding: espacamentos.lg,
  },
  cartao: {
    minHeight: TAMANHO_MINIMO_TOQUE,
    backgroundColor: cores.superficie,
    borderRadius: bordas.media,
    padding: espacamentos.md,
    marginBottom: espacamentos.sm,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  topo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: espacamentos.sm,
  },
  blocoNome: {
    flex: 1,
  },
  nome: {
    fontSize: tipografia.corpo,
    fontWeight: '700',
    color: cores.texto,
  },
  ean: {
    fontSize: tipografia.micro,
    color: cores.textoSecundario,
    marginTop: 2,
  },
  seloVariacao: {
    backgroundColor: cores.fundo,
    paddingHorizontal: espacamentos.sm,
    paddingVertical: 3,
    borderRadius: bordas.pilula,
  },
  seloAlta: {
    backgroundColor: cores.erroClaro,
  },
  seloQueda: {
    backgroundColor: cores.sucessoClaro,
  },
  textoVariacao: {
    fontSize: tipografia.micro,
    fontWeight: '700',
    color: cores.textoSecundario,
  },
  textoAlta: {
    color: cores.erro,
  },
  textoQueda: {
    color: cores.sucesso,
  },
  blocoValores: {
    marginTop: espacamentos.sm,
    paddingTop: espacamentos.sm,
    borderTopWidth: 1,
    borderTopColor: cores.fundo,
    gap: 3,
  },
  linhaValor: {
    fontSize: tipografia.pequeno,
    color: cores.texto,
  },
  valorDestaque: {
    fontWeight: '700',
    color: cores.texto,
  },
  valorMelhor: {
    fontWeight: '700',
    color: cores.sucesso,
  },
  meta: {
    fontSize: tipografia.micro,
    color: cores.textoSecundario,
    marginTop: 2,
  },
  pressionado: {
    opacity: 0.8,
  },
});
