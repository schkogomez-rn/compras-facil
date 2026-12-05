/**
 * Arquivo: src/screens/HistoricoScreen.js
 * Papel na arquitetura: Exibe o histórico cronológico de todas as compras registradas,
 * totalmente interligado aos Produtos Cadastrados, à tela de Detalhe do Produto e ao formulário
 * de Registro/Atualização de preço.
 * Conceitos demonstrados: FlatList, filtro com useMemo, navegação com parâmetros serializáveis,
 * acesso rápido ao catálogo de cadastrados, confirmação destrutiva com Alert e acessibilidade.
 */

import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CatalogoCodigoBarrasModal } from '../components/CatalogoCodigoBarrasModal';
import { EstadoVazio } from '../components/EstadoVazio';
import { useCompras } from '../context/ComprasContext';
import {
  bordas,
  cores,
  espacamentos,
  TAMANHO_MINIMO_TOQUE,
  tipografia,
} from '../theme';
import {
  calcularPrecoBase,
  formatarDataBR,
  formatarReais,
  gerarChaveProduto,
} from '../utils/preco';

export function HistoricoScreen({ navigation }) {
  const {
    compras,
    produtosAgrupados,
    produtosCadastrados,
    removerCompra,
    sincronizando,
    sincronizarComNuvem,
  } = useCompras();

  const [busca, setBusca] = useState('');
  const [modalCadastradosAberto, setModalCadastradosAberto] = useState(false);

  const mapaGruposPorChave = useMemo(() => {
    const mapa = new Map();
    for (const grupo of produtosAgrupados) {
      mapa.set(grupo.chave, grupo);
    }
    return mapa;
  }, [produtosAgrupados]);

  const comprasFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) {
      return compras;
    }

    return compras.filter(
      (item) =>
        (item.nome || '').toLowerCase().includes(termo) ||
        (item.marca || '').toLowerCase().includes(termo) ||
        (item.mercado || '').toLowerCase().includes(termo) ||
        (item.codigoBarras || '').includes(termo) ||
        formatarDataBR(item.data).includes(termo)
    );
  }, [busca, compras]);

  const totalGastoFiltrado = useMemo(
    () => comprasFiltradas.reduce((soma, item) => soma + (Number(item.preco) || 0), 0),
    [comprasFiltradas]
  );

  function abrirDetalhe(compraOuProduto) {
    const chaveProduto = compraOuProduto.chave || gerarChaveProduto(compraOuProduto);
    navigation.navigate('DetalheProduto', { chaveProduto });
  }

  function atualizarPrecoNoRegistro(item) {
    const chave = item.chave || gerarChaveProduto(item);
    navigation.navigate('Registrar', {
      produtoParaAtualizar: {
        chave,
        codigoBarras: item.codigoBarras || '',
        nome: item.nome,
        marca: item.marca || '',
        mercado: item.mercado || item.ultimoMercado || '',
        conteudo: item.conteudo || item.conteudoPadrao || '',
        unidade: item.unidade || item.unidadePadrao || 'un',
      },
      atualizadoEm: Date.now(),
    });
  }

  function confirmarExclusao(compra) {
    Alert.alert(
      'Excluir compra',
      `Deseja remover "${compra.nome}" (${formatarReais(compra.preco)} em ${compra.mercado}) do histórico e atualizar os cadastrados?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: async () => {
            try {
              await removerCompra(compra.id);
            } catch (erro) {
              Alert.alert('Erro', erro.message || 'Não foi possível excluir o registro.');
            }
          },
        },
      ]
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      {compras.length > 0 ? (
        <View style={styles.cabecalhoFiltros}>
          <View style={styles.linhaResumo}>
            <View style={styles.blocoMetricas}>
              <Text style={styles.textoMetricaPrincipal}>
                {comprasFiltradas.length}{' '}
                {comprasFiltradas.length === 1 ? 'registro' : 'registros'} ·{' '}
                {formatarReais(totalGastoFiltrado)}
              </Text>
              <Text style={styles.textoMetricaSecundaria}>
                Toque em uma compra para ver o histórico do produto ou atualizar o preço
              </Text>
            </View>

            <Pressable
              onPress={() => setModalCadastradosAberto(true)}
              accessibilityRole="button"
              accessibilityLabel={`Abrir lista de ${produtosCadastrados.length} produtos cadastrados`}
              style={({ pressed }) => [
                styles.botaoCadastrados,
                pressed && styles.botaoPressionado,
              ]}
            >
              <Ionicons name="list-outline" size={16} color={cores.primariaEscura} />
              <Text style={styles.textoBotaoCadastrados}>
                Cadastrados ({produtosCadastrados.length})
              </Text>
            </Pressable>
          </View>

          <View style={styles.caixaBusca}>
            <Ionicons name="search-outline" size={17} color={cores.textoSecundario} />
            <TextInput
              value={busca}
              onChangeText={setBusca}
              placeholder="Buscar no histórico por produto, mercado, data ou EAN..."
              placeholderTextColor={cores.inativo}
              returnKeyType="search"
              accessibilityLabel="Buscar no histórico de compras"
              style={styles.inputBusca}
            />
            {busca.length > 0 ? (
              <Pressable
                onPress={() => setBusca('')}
                accessibilityRole="button"
                accessibilityLabel="Limpar busca do histórico"
                style={styles.botaoLimparBusca}
              >
                <Ionicons name="close-circle" size={18} color={cores.inativo} />
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      {/* CONCEITO: FlatList — toda listagem do app usa FlatList com keyExtractor e EstadoVazio. */}
      <FlatList
        data={comprasFiltradas}
        keyExtractor={(item) => item.id}
        refreshing={sincronizando}
        onRefresh={sincronizarComNuvem}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={
          comprasFiltradas.length === 0 ? styles.listaVazia : styles.conteudoLista
        }
        renderItem={({ item }) => {
          const { precoBase, unidadeBase } = calcularPrecoBase(
            item.preco,
            item.conteudo,
            item.unidade
          );
          const chaveProduto = gerarChaveProduto(item);
          const grupo = mapaGruposPorChave.get(chaveProduto);
          const ehMelhorPreco = Boolean(grupo && grupo.melhorCompra?.id === item.id);
          const totalRegistrosProduto = grupo?.totalRegistros || 1;

          return (
            <View style={[styles.cartao, ehMelhorPreco && styles.cartaoMelhor]}>
              <Pressable
                onPress={() => abrirDetalhe(item)}
                accessibilityRole="button"
                accessibilityLabel={`Ver detalhes e histórico de ${item.nome}`}
                style={({ pressed }) => [styles.blocoInfo, pressed && styles.botaoPressionado]}
              >
                <View style={styles.linhaTituloCard}>
                  <Text style={styles.nome} numberOfLines={2}>
                    {item.nome}
                    {item.marca ? ` · ${item.marca}` : ''}
                  </Text>
                </View>

                <Text style={styles.mercado} numberOfLines={1}>
                  {item.mercado} · {formatarDataBR(item.data)}
                </Text>

                <Text style={styles.valores}>
                  {formatarReais(item.preco)} ({item.conteudo} {item.unidade}) —{' '}
                  <Text style={styles.precoBase}>
                    {formatarReais(precoBase)}/{unidadeBase}
                  </Text>
                </Text>

                <View style={styles.linhaSelos}>
                  {ehMelhorPreco ? (
                    <View style={styles.seloMelhor}>
                      <Ionicons name="trophy-outline" size={11} color={cores.sucesso} />
                      <Text style={styles.textoSeloMelhor}>Melhor preço</Text>
                    </View>
                  ) : null}

                  <View style={styles.seloRegistros}>
                    <Ionicons name="layers-outline" size={11} color={cores.primariaEscura} />
                    <Text style={styles.textoSeloRegistros}>
                      {totalRegistrosProduto}{' '}
                      {totalRegistrosProduto === 1 ? 'registro' : 'registros'}
                    </Text>
                  </View>

                  {item.codigoBarras ? (
                    <View style={styles.seloEan}>
                      <Ionicons name="barcode-outline" size={11} color={cores.textoSecundario} />
                      <Text style={styles.textoSeloEan}>{item.codigoBarras}</Text>
                    </View>
                  ) : null}
                </View>
              </Pressable>

              <View style={styles.colunaAcoes}>
                <Pressable
                  onPress={() => atualizarPrecoNoRegistro(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`Registrar novo preço para ${item.nome}`}
                  style={({ pressed }) => [
                    styles.botaoAtualizar,
                    pressed && styles.botaoPressionado,
                  ]}
                >
                  <Ionicons name="add-circle-outline" size={20} color={cores.primariaEscura} />
                </Pressable>

                <Pressable
                  onPress={() => confirmarExclusao(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`Excluir compra de ${item.nome} no mercado ${item.mercado}`}
                  style={({ pressed }) => [
                    styles.botaoExcluir,
                    pressed && styles.botaoPressionado,
                  ]}
                >
                  <Ionicons name="trash-outline" size={19} color={cores.erro} />
                </Pressable>
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          busca.trim() ? (
            <EstadoVazio
              icone="search-outline"
              titulo="Nenhum registro encontrado"
              mensagem={`Nenhuma compra no histórico corresponde a "${busca.trim()}".`}
              textoBotao="Limpar busca"
              aoPressionarBotao={() => setBusca('')}
            />
          ) : (
            <EstadoVazio
              icone="receipt-outline"
              titulo="Seu histórico está vazio"
              mensagem="Todas as compras cadastradas aparecerão aqui em ordem da mais recente para a mais antiga."
              textoBotao="Cadastrar compra"
              aoPressionarBotao={() => navigation.navigate('Registrar')}
            />
          )
        }
      />

      <CatalogoCodigoBarrasModal
        visivel={modalCadastradosAberto}
        produtos={produtosCadastrados}
        aoSelecionar={atualizarPrecoNoRegistro}
        aoVerHistorico={abrirDetalhe}
        aoFechar={() => setModalCadastradosAberto(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: cores.fundo,
  },
  cabecalhoFiltros: {
    backgroundColor: cores.superficie,
    paddingHorizontal: espacamentos.lg,
    paddingTop: espacamentos.md,
    paddingBottom: espacamentos.md,
    borderBottomWidth: 1,
    borderBottomColor: cores.borda,
    gap: espacamentos.sm,
  },
  linhaResumo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espacamentos.sm,
  },
  blocoMetricas: {
    flex: 1,
  },
  textoMetricaPrincipal: {
    fontSize: tipografia.pequeno,
    fontWeight: '800',
    color: cores.texto,
  },
  textoMetricaSecundaria: {
    fontSize: 11,
    color: cores.textoSecundario,
    marginTop: 2,
  },
  botaoCadastrados: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: cores.primariaClara,
    borderRadius: bordas.pilula,
    paddingHorizontal: espacamentos.md,
    borderWidth: 1,
    borderColor: cores.primaria,
  },
  textoBotaoCadastrados: {
    fontSize: tipografia.micro,
    fontWeight: '700',
    color: cores.primariaEscura,
  },
  caixaBusca: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: cores.fundo,
    borderRadius: bordas.media,
    borderWidth: 1,
    borderColor: cores.borda,
    paddingHorizontal: espacamentos.md,
    minHeight: 42,
    gap: espacamentos.sm,
  },
  inputBusca: {
    flex: 1,
    fontSize: tipografia.pequeno,
    color: cores.texto,
    paddingVertical: 8,
  },
  botaoLimparBusca: {
    padding: 4,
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
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: cores.superficie,
    borderRadius: bordas.media,
    padding: espacamentos.md,
    marginBottom: espacamentos.sm,
    borderWidth: 1,
    borderColor: cores.borda,
    gap: espacamentos.sm,
  },
  cartaoMelhor: {
    borderColor: cores.sucesso,
  },
  blocoInfo: {
    flex: 1,
    gap: 4,
  },
  linhaTituloCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  nome: {
    fontSize: tipografia.corpo,
    fontWeight: '700',
    color: cores.texto,
  },
  mercado: {
    fontSize: tipografia.pequeno,
    color: cores.textoSecundario,
  },
  valores: {
    fontSize: tipografia.pequeno,
    color: cores.texto,
  },
  precoBase: {
    fontWeight: '700',
    color: cores.primaria,
  },
  linhaSelos: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  seloMelhor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: cores.sucessoClaro,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: bordas.pilula,
  },
  textoSeloMelhor: {
    fontSize: 11,
    fontWeight: '700',
    color: cores.sucesso,
  },
  seloRegistros: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: cores.primariaClara,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: bordas.pilula,
  },
  textoSeloRegistros: {
    fontSize: 11,
    fontWeight: '700',
    color: cores.primariaEscura,
  },
  seloEan: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: cores.fundo,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: bordas.pilula,
  },
  textoSeloEan: {
    fontSize: 11,
    color: cores.textoSecundario,
  },
  colunaAcoes: {
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoAtualizar: {
    minWidth: TAMANHO_MINIMO_TOQUE,
    minHeight: TAMANHO_MINIMO_TOQUE,
    borderRadius: bordas.media,
    backgroundColor: cores.primariaClara,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoExcluir: {
    minWidth: TAMANHO_MINIMO_TOQUE,
    minHeight: TAMANHO_MINIMO_TOQUE,
    borderRadius: bordas.media,
    backgroundColor: cores.erroClaro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoPressionado: {
    opacity: 0.75,
  },
});
