/**
 * Arquivo: src/components/CatalogoCodigoBarrasModal.js
 * Papel na arquitetura: Modal reutilizável de Produtos Cadastrados, interligado em tempo real
 * com o histórico de compras e a tabela produtos_codigo_barras do Supabase.
 * Permite pesquisar todos os produtos cadastrados (com ou sem código de barras),
 * filtrar por EAN, consultar variações de preço, abrir o histórico detalhado ou
 * preencher o formulário de registro para atualizar o preço.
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
  aoVerHistorico,
  aoFechar,
}) {
  const [busca, setBusca] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('todos'); // 'todos' | 'ean'

  const totalComEan = useMemo(
    () => produtos.filter((item) => Boolean(item.codigoBarras && item.codigoBarras.length >= 8)).length,
    [produtos]
  );

  const produtosFiltrados = useMemo(() => {
    const base =
      filtroTipo === 'ean'
        ? produtos.filter((item) => Boolean(item.codigoBarras && item.codigoBarras.length >= 8))
        : produtos;

    const termo = busca.trim().toLowerCase();
    if (!termo) {
      return base;
    }

    return base.filter(
      (item) =>
        (item.codigoBarras || '').includes(termo) ||
        (item.nome || '').toLowerCase().includes(termo) ||
        (item.marca || '').toLowerCase().includes(termo) ||
        (item.ultimoMercado || '').toLowerCase().includes(termo) ||
        (item.melhorMercado || '').toLowerCase().includes(termo)
    );
  }, [busca, filtroTipo, produtos]);

  function fecharModal() {
    setBusca('');
    aoFechar();
  }

  function selecionarProduto(produto) {
    setBusca('');
    aoFechar();
    if (aoSelecionar) {
      aoSelecionar(produto);
    }
  }

  function abrirHistoricoProduto(produto) {
    setBusca('');
    aoFechar();
    if (aoVerHistorico) {
      aoVerHistorico(produto);
    }
  }

  return (
    <Modal
      visible={visivel}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={fecharModal}
    >
      <SafeAreaView style={styles.container}>
        <View style={styles.cabecalho}>
          <View style={styles.blocoTitulo}>
            <Text style={styles.titulo}>Produtos cadastrados ({produtos.length})</Text>
            <Text style={styles.subtitulo}>
              Sincronizado com seu histórico — atualize o preço ou veja a evolução de cada item
            </Text>
          </View>

          <Pressable
            onPress={fecharModal}
            accessibilityRole="button"
            accessibilityLabel="Fechar lista de produtos cadastrados"
            style={({ pressed }) => [styles.botaoFechar, pressed && styles.pressionado]}
          >
            <Ionicons name="close" size={24} color={cores.texto} />
          </Pressable>
        </View>

        <View style={styles.areaBusca}>
          <CampoTexto
            valor={busca}
            aoMudarTexto={setBusca}
            placeholder="Filtrar por produto, marca, mercado ou código EAN..."
            returnKeyType="search"
            accessibilityLabel="Filtrar produtos cadastrados"
          />

          <View style={styles.linhaFiltros}>
            <Pressable
              onPress={() => setFiltroTipo('todos')}
              accessibilityRole="button"
              accessibilityState={{ selected: filtroTipo === 'todos' }}
              style={[styles.chipFiltro, filtroTipo === 'todos' && styles.chipFiltroAtivo]}
            >
              <Text
                style={[
                  styles.textoChipFiltro,
                  filtroTipo === 'todos' && styles.textoChipFiltroAtivo,
                ]}
              >
                Todos ({produtos.length})
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setFiltroTipo('ean')}
              accessibilityRole="button"
              accessibilityState={{ selected: filtroTipo === 'ean' }}
              style={[styles.chipFiltro, filtroTipo === 'ean' && styles.chipFiltroAtivo]}
            >
              <Ionicons
                name="barcode-outline"
                size={14}
                color={filtroTipo === 'ean' ? cores.textoClaro : cores.textoSecundario}
              />
              <Text
                style={[
                  styles.textoChipFiltro,
                  filtroTipo === 'ean' && styles.textoChipFiltroAtivo,
                ]}
              >
                Com EAN ({totalComEan})
              </Text>
            </Pressable>
          </View>
        </View>

        {/* CONCEITO: FlatList com keyExtractor e EstadoVazio no ListEmptyComponent. */}
        <FlatList
          data={produtosFiltrados}
          keyExtractor={(item) => item.chave || item.codigoBarras || item.nome}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={
            produtosFiltrados.length === 0 ? styles.listaVazia : styles.conteudoLista
          }
          renderItem={({ item }) => {
            const temVariacao =
              item.variacaoPercentual !== null && item.variacaoPercentual !== undefined;
            const subiu = temVariacao && item.variacaoPercentual >= 5;
            const caiu = temVariacao && item.variacaoPercentual <= -5;
            const temEan = Boolean(item.codigoBarras && item.codigoBarras.length >= 8);

            return (
              <Pressable
                onPress={() => selecionarProduto(item)}
                accessibilityRole="button"
                accessibilityLabel={`Selecionar ${item.nome} para atualizar preço`}
                style={({ pressed }) => [styles.cartao, pressed && styles.pressionado]}
              >
                <View style={styles.topo}>
                  <View style={styles.blocoNome}>
                    <Text style={styles.nome}>
                      {item.nome}
                      {item.marca ? ` · ${item.marca}` : ''}
                    </Text>
                    <Text style={styles.ean}>
                      {temEan ? `EAN: ${item.codigoBarras}` : 'Sem código EAN'} ·{' '}
                      {item.conteudoPadrao} {item.unidadePadrao}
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
                    {item.totalRegistros === 1 ? 'registro no histórico' : 'registros no histórico'}{' '}
                    · Última compra: {formatarDataBR(item.ultimaData)}
                  </Text>
                </View>

                <View style={styles.linhaAcoes}>
                  {aoSelecionar ? (
                    <Pressable
                      onPress={() => selecionarProduto(item)}
                      accessibilityRole="button"
                      accessibilityLabel={`Atualizar preço de ${item.nome}`}
                      style={({ pressed }) => [
                        styles.botaoAcaoPrincipal,
                        pressed && styles.pressionado,
                      ]}
                    >
                      <Ionicons name="add-circle-outline" size={16} color={cores.textoClaro} />
                      <Text style={styles.textoAcaoPrincipal}>Atualizar preço</Text>
                    </Pressable>
                  ) : null}

                  {aoVerHistorico && item.chave ? (
                    <Pressable
                      onPress={() => abrirHistoricoProduto(item)}
                      accessibilityRole="button"
                      accessibilityLabel={`Ver histórico de ${item.nome}`}
                      style={({ pressed }) => [
                        styles.botaoAcaoSecundaria,
                        pressed && styles.pressionado,
                      ]}
                    >
                      <Ionicons name="time-outline" size={16} color={cores.primariaEscura} />
                      <Text style={styles.textoAcaoSecundaria}>Ver histórico</Text>
                    </Pressable>
                  ) : null}
                </View>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <EstadoVazio
              icone={filtroTipo === 'ean' ? 'barcode-outline' : 'list-outline'}
              titulo={
                filtroTipo === 'ean'
                  ? 'Nenhum produto com código EAN'
                  : 'Nenhum produto encontrado'
              }
              mensagem={
                filtroTipo === 'ean'
                  ? 'Cadastre ou edite um produto informando o código de barras para encontrá-lo neste filtro.'
                  : 'Tente outro termo na busca ou registre uma nova compra para preencher seu catálogo.'
              }
              textoBotao={filtroTipo === 'ean' ? 'Mostrar todos' : 'Fechar'}
              aoPressionarBotao={
                filtroTipo === 'ean' ? () => setFiltroTipo('todos') : fecharModal
              }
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
    paddingBottom: espacamentos.sm,
    borderBottomWidth: 1,
    borderBottomColor: cores.borda,
  },
  linhaFiltros: {
    flexDirection: 'row',
    gap: espacamentos.sm,
    marginTop: espacamentos.xs,
  },
  chipFiltro: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: espacamentos.md,
    paddingVertical: 6,
    borderRadius: bordas.pilula,
    backgroundColor: cores.fundo,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  chipFiltroAtivo: {
    backgroundColor: cores.primaria,
    borderColor: cores.primaria,
  },
  textoChipFiltro: {
    fontSize: tipografia.micro,
    fontWeight: '700',
    color: cores.textoSecundario,
  },
  textoChipFiltroAtivo: {
    color: cores.textoClaro,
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
  linhaAcoes: {
    flexDirection: 'row',
    gap: espacamentos.sm,
    marginTop: espacamentos.md,
    paddingTop: espacamentos.sm,
    borderTopWidth: 1,
    borderTopColor: cores.fundo,
  },
  botaoAcaoPrincipal: {
    flex: 1,
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: cores.primaria,
    borderRadius: bordas.pequena,
    paddingHorizontal: espacamentos.sm,
  },
  textoAcaoPrincipal: {
    fontSize: tipografia.micro,
    fontWeight: '700',
    color: cores.textoClaro,
  },
  botaoAcaoSecundaria: {
    flex: 1,
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: cores.primariaClara,
    borderRadius: bordas.pequena,
    paddingHorizontal: espacamentos.sm,
  },
  textoAcaoSecundaria: {
    fontSize: tipografia.micro,
    fontWeight: '700',
    color: cores.primariaEscura,
  },
  pressionado: {
    opacity: 0.8,
  },
});
