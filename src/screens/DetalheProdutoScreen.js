/**
 * Arquivo: src/screens/DetalheProdutoScreen.js
 * Papel na arquitetura: Tela da pilha (Stack) que mostra os detalhes e o histórico de
 * preços de um único produto após sua seleção na lista, destacando o melhor preço por
 * unidade base e o total gasto no período.
 * Conceitos demonstrados: Leitura de route.params, filtragem com useMemo,
 * FlatList com cabeçalho e EstadoVazio.
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CampoTexto } from '../components/CampoTexto';
import { EstadoVazio } from '../components/EstadoVazio';
import { GraficoLinha } from '../components/GraficoLinha';
import { Selo } from '../components/Selo';
import { useCompras } from '../context/ComprasContext';
import { ICONES_DOMINIO } from '../navigation/icones';
import {
  bordas,
  cores,
  espacamentos,
  estilosTipografia,
  sombras,
  TAMANHO_MINIMO_TOQUE,
  tipografia,
} from '../theme';
import { calcularVariacaoProduto, formatarMesAnoLegivel } from '../utils/alertasOrcamento';
import { construirSerieEvolucaoProduto } from '../utils/analises';
import { feedbackSucesso, toqueLeve } from '../utils/haptics';
import {
  agruparPorProduto,
  converterNumeroDecimal,
  formatarDataBR,
  formatarReais,
  gerarChaveProduto,
  UNIDADES_DISPONIVEIS,
} from '../utils/preco';

export function DetalheProdutoScreen({ route, navigation }) {
  // CONCEITO: route.params — recebemos apenas chaves serializáveis (chaveProduto e prefixoMes opcional)
  // e buscamos os dados atualizados diretamente no Contexto.
  const chaveProduto = route?.params?.chaveProduto;
  const prefixoMes = route?.params?.prefixoMes || null;
  const { buscarProdutoPorChave, atualizarCompra, removerCompra } = useCompras();

  const [mostrarHistoricoGeral, setMostrarHistoricoGeral] = useState(false);
  const [modalEdicaoVisivel, setModalEdicaoVisivel] = useState(false);
  const [salvandoEdicao, setSalvandoEdicao] = useState(false);
  const [compraEmEdicao, setCompraEmEdicao] = useState(null);
  const [editNome, setEditNome] = useState('');
  const [editMarca, setEditMarca] = useState('');
  const [editMercado, setEditMercado] = useState('');
  const [editPreco, setEditPreco] = useState('');
  const [editConteudo, setEditConteudo] = useState('');
  const [editUnidade, setEditUnidade] = useState('un');
  const [editCodigoBarras, setEditCodigoBarras] = useState('');
  const [editData, setEditData] = useState('');

  const produtoGeral = useMemo(
    () => buscarProdutoPorChave(chaveProduto),
    [buscarProdutoPorChave, chaveProduto]
  );

  const produto = useMemo(() => {
    if (!produtoGeral) {
      return null;
    }
    if (!prefixoMes || mostrarHistoricoGeral) {
      return produtoGeral;
    }

    const comprasDoMes = produtoGeral.compras.filter(
      (item) => typeof item.data === 'string' && item.data.startsWith(prefixoMes)
    );
    if (comprasDoMes.length === 0) {
      return produtoGeral;
    }
    return agruparPorProduto(comprasDoMes)[0] || produtoGeral;
  }, [produtoGeral, prefixoMes, mostrarHistoricoGeral]);

  const possuiOutrosMeses = Boolean(
    prefixoMes &&
      produtoGeral &&
      produto &&
      produtoGeral.totalRegistros >
        produtoGeral.compras.filter(
          (item) => typeof item.data === 'string' && item.data.startsWith(prefixoMes)
        ).length
  );

  const totalGastoExibido = useMemo(() => {
    if (!produto) {
      return 0;
    }
    return produto.compras.reduce((soma, item) => soma + (Number(item.preco) || 0), 0);
  }, [produto]);

  const quantidadeCompradaTexto = useMemo(() => {
    if (!produto || produto.compras.length === 0) {
      return '0 un';
    }
    const unidadePrincipal = produto.compras[0].unidade || 'un';
    const soma = produto.compras.reduce((acc, item) => acc + (Number(item.conteudo) || 0), 0);
    const formatada = Number.isInteger(soma)
      ? String(soma)
      : Number(soma.toFixed(3)).toString().replace('.', ',');
    return `${formatada} ${unidadePrincipal}`;
  }, [produto]);

  function abrirEdicao(compraAlvo) {
    if (!compraAlvo) {
      return;
    }
    setCompraEmEdicao(compraAlvo);
    setEditNome(compraAlvo.nome || '');
    setEditMarca(compraAlvo.marca || '');
    setEditMercado(compraAlvo.mercado || '');
    setEditPreco(String(compraAlvo.preco ?? '').replace('.', ','));
    setEditConteudo(String(compraAlvo.conteudo ?? '').replace('.', ','));
    setEditUnidade(compraAlvo.unidade || 'un');
    setEditCodigoBarras(compraAlvo.codigoBarras || '');
    setEditData(compraAlvo.data || '');
    setModalEdicaoVisivel(true);
  }

  async function salvarEdicao() {
    if (!compraEmEdicao) {
      return;
    }
    const precoNum = converterNumeroDecimal(editPreco);
    const conteudoNum = converterNumeroDecimal(editConteudo);

    if (!editNome.trim() || !editMercado.trim()) {
      Alert.alert('Campos obrigatórios', 'Informe o nome do produto e o supermercado.');
      return;
    }
    if (!Number.isFinite(precoNum) || precoNum <= 0) {
      Alert.alert('Preço inválido', 'Informe um valor pago maior que zero.');
      return;
    }
    if (!Number.isFinite(conteudoNum) || conteudoNum <= 0) {
      Alert.alert('Quantidade inválida', 'Informe uma quantidade comprada maior que zero.');
      return;
    }

    setSalvandoEdicao(true);
    try {
      const compraAtualizada = await atualizarCompra({
        ...compraEmEdicao,
        nome: editNome.trim(),
        marca: editMarca.trim(),
        mercado: editMercado.trim(),
        preco: precoNum,
        conteudo: conteudoNum,
        unidade: editUnidade,
        codigoBarras: editCodigoBarras.replace(/\D/g, ''),
        data: /^\d{4}-\d{2}-\d{2}$/.test(editData.trim())
          ? editData.trim()
          : compraEmEdicao.data,
      });
      const novaChave = gerarChaveProduto(compraAtualizada);
      if (novaChave && novaChave !== chaveProduto) {
        navigation.setParams({ chaveProduto: novaChave });
      }
      setModalEdicaoVisivel(false);
      feedbackSucesso();
      Alert.alert('Registro atualizado', 'As alterações do produto foram salvas com sucesso.');
    } catch (erro) {
      Alert.alert('Erro ao salvar', erro?.message || 'Não foi possível atualizar o produto.');
    } finally {
      setSalvandoEdicao(false);
    }
  }

  function confirmarExclusaoRegistro(registro) {
    Alert.alert(
      'Excluir registro',
      `Deseja excluir a compra de ${formatarReais(registro.preco)} em ${registro.mercado} (${formatarDataBR(registro.data)})?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: async () => {
            try {
              const eraUltimo = (produtoGeral?.totalRegistros || 0) <= 1;
              await removerCompra(registro.id);
              if (eraUltimo) {
                navigation.goBack();
              }
            } catch (erro) {
              Alert.alert('Erro', erro?.message || 'Não foi possível excluir o registro.');
            }
          },
        },
      ]
    );
  }

  function confirmarExclusaoProduto() {
    if (!produto) {
      return;
    }
    Alert.alert(
      'Excluir produto',
      `Deseja excluir "${produto.nome}" (${produto.compras.length} ${
        produto.compras.length === 1 ? 'registro' : 'registros'
      })? Esta ação também remove do Supabase.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: async () => {
            try {
              await Promise.all(produto.compras.map((item) => removerCompra(item.id)));
              navigation.goBack();
            } catch (erro) {
              Alert.alert('Erro', erro?.message || 'Não foi possível excluir o produto.');
            }
          },
        },
      ]
    );
  }

  const variacao = useMemo(
    () => (produto ? calcularVariacaoProduto(produto) : null),
    [produto]
  );

  const serieEvolucao = useMemo(
    () => construirSerieEvolucaoProduto(produto),
    [produto]
  );

  useEffect(() => {
    if (produto?.nome) {
      navigation.setOptions({ title: produto.nome });
    }
  }, [navigation, produto?.nome]);

  if (!produto) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <EstadoVazio
          icone="alert-circle-outline"
          titulo="Produto não encontrado"
          mensagem="Os registros deste produto podem ter sido removidos do histórico."
          textoBotao="Voltar"
          aoPressionarBotao={() => navigation.goBack()}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <FlatList
        data={produto.compras}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.conteudoLista}
        ListHeaderComponent={
          <View style={styles.cabecalho}>
            <View style={styles.cartaoTopo}>
              <View style={styles.linhaTitulo}>
                <View style={styles.blocoTitulo}>
                  <Text style={styles.titulo}>{produto.nome}</Text>
                  {produto.marca ? <Text style={styles.marca}>{produto.marca}</Text> : null}
                </View>

                <View style={styles.blocoSelosTopo}>
                  <View style={styles.seloMercados}>
                    <Text style={styles.textoSeloMercados}>
                      {produto.totalMercados}{' '}
                      {produto.totalMercados === 1 ? 'mercado' : 'mercados'}
                    </Text>
                  </View>

                  {prefixoMes ? (
                    <View style={styles.seloPeriodo}>
                      <Ionicons name="calendar-outline" size={11} color={cores.primariaEscura} />
                      <Text style={styles.textoSeloPeriodo}>
                        {mostrarHistoricoGeral
                          ? 'Todos os meses'
                          : formatarMesAnoLegivel(prefixoMes)}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>

              {produto.codigoBarras ? (
                <View style={styles.chipEan}>
                  <Ionicons name="barcode-outline" size={13} color={cores.textoSecundario} />
                  <Text style={styles.codigo}>EAN: {produto.codigoBarras}</Text>
                </View>
              ) : null}

              <View style={styles.destaqueResumo}>
                <View style={styles.blocoTextoResumo}>
                  <Text style={styles.rotuloMelhor} numberOfLines={1}>
                    {produto.melhorCompra.mercado}
                  </Text>
                  <Text style={styles.detalheMelhor}>
                    Mais barato · {formatarDataBR(produto.melhorCompra.data)} ·{' '}
                    {produto.melhorCompra.conteudo} {produto.melhorCompra.unidade}
                  </Text>
                </View>

                <View style={styles.blocoValorMelhor}>
                  <Text style={styles.valorMelhor}>
                    {formatarReais(produto.melhorCompra.preco)}
                  </Text>
                  <Text style={styles.valorBaseMelhor}>
                    {formatarReais(produto.melhorCompra.precoBase)}/{produto.unidadeBase}
                  </Text>
                </View>
              </View>

              <View style={styles.gradeMetricas}>
                <View style={styles.cartaoMetrica}>
                  <Text style={styles.rotuloMetrica}>Valor total pago</Text>
                  <Text style={styles.valorMetrica}>{formatarReais(totalGastoExibido)}</Text>
                </View>

                <View style={styles.cartaoMetrica}>
                  <Text style={styles.rotuloMetrica}>Quantidade comprada</Text>
                  <Text style={styles.valorMetrica}>{quantidadeCompradaTexto}</Text>
                </View>
              </View>

              {variacao ? (
                <View
                  style={[
                    styles.caixaVariacao,
                    variacao.tipo === 'alta' && styles.variacaoAlta,
                    variacao.tipo === 'queda' && styles.variacaoQueda,
                  ]}
                >
                  <Selo
                    texto={
                      variacao.tipo === 'alta'
                        ? `+${Math.abs(variacao.percentual)}%`
                        : variacao.tipo === 'queda'
                        ? `-${Math.abs(variacao.percentual)}%`
                        : 'Estável'
                    }
                    variante={
                      variacao.tipo === 'alta'
                        ? 'alta'
                        : variacao.tipo === 'queda'
                        ? 'economia'
                        : 'neutro'
                    }
                    icone={
                      variacao.tipo === 'alta'
                        ? ICONES_DOMINIO.alta
                        : variacao.tipo === 'queda'
                        ? ICONES_DOMINIO.queda
                        : ICONES_DOMINIO.estavel
                    }
                  />
                  <Text style={styles.textoVariacao}>{variacao.mensagem}</Text>
                </View>
              ) : null}

              <Pressable
                onPress={() => {
                  toqueLeve();
                  const maisRecente = produto.compras[0] || produto.melhorCompra;
                  navigation.navigate('AbasPrincipais', {
                    screen: 'Registrar',
                    params: {
                      produtoParaAtualizar: {
                        chave: produto.chave,
                        codigoBarras: produto.codigoBarras || '',
                        nome: produto.nome,
                        marca: produto.marca || '',
                        mercado: maisRecente?.mercado || '',
                        conteudo: maisRecente?.conteudo || '',
                        unidade: maisRecente?.unidade || 'un',
                      },
                      atualizadoEm: Date.now(),
                    },
                  });
                }}
                accessibilityRole="button"
                accessibilityLabel={`Registrar atualização de preço para ${produto.nome}`}
                style={({ pressed }) => [
                  styles.botaoAtualizarPreco,
                  pressed && styles.botaoPressionado,
                ]}
              >
                <Ionicons name={ICONES_DOMINIO.registrarContorno} size={20} color={cores.textoClaro} />
                <Text style={styles.textoBotaoAtualizar}>Registrar nova compra</Text>
              </Pressable>

              <View style={styles.linhaAcoesSecundarias}>
                <Pressable
                  onPress={() => abrirEdicao(produto.compras[0] || produto.melhorCompra)}
                  accessibilityRole="button"
                  accessibilityLabel={`Editar todos os campos de ${produto.nome}`}
                  style={({ pressed }) => [
                    styles.botaoEditarProduto,
                    pressed && styles.botaoPressionado,
                  ]}
                >
                  <Ionicons name="create-outline" size={18} color={cores.primaria} />
                  <Text style={styles.textoBotaoEditar}>Editar produto</Text>
                </Pressable>

                <Pressable
                  onPress={confirmarExclusaoProduto}
                  accessibilityRole="button"
                  accessibilityLabel={`Excluir ${produto.nome}`}
                  style={({ pressed }) => [
                    styles.botaoExcluirProduto,
                    pressed && styles.botaoPressionado,
                  ]}
                >
                  <Ionicons name="trash-outline" size={18} color={cores.erro} />
                  <Text style={styles.textoBotaoExcluir}>Excluir</Text>
                </Pressable>
              </View>

              {possuiOutrosMeses ? (
                <Pressable
                  onPress={() => setMostrarHistoricoGeral((atual) => !atual)}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.botaoAlternarEscopo,
                    pressed && styles.botaoPressionado,
                  ]}
                >
                  <Text style={styles.textoAlternarEscopo}>
                    {mostrarHistoricoGeral
                      ? `Filtrar apenas ${formatarMesAnoLegivel(prefixoMes)}`
                      : `Ver histórico de todos os meses (${produtoGeral.totalRegistros})`}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            <GraficoLinha
              pontos={serieEvolucao.pontos}
              unidadeBase={serieEvolucao.unidadeBase}
              menorPrecoBase={serieEvolucao.menorPrecoBase}
              maiorPrecoBase={serieEvolucao.maiorPrecoBase}
              subtitulo={
                serieEvolucao.mercados.length > 1
                  ? `Evolução entre ${serieEvolucao.mercados.length} mercados · toque em um ponto`
                  : undefined
              }
            />

            <Text style={styles.tituloHistorico}>
              Histórico de preços (mais recente primeiro)
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const ehMelhor = item.id === produto.melhorCompra.id;
          const diferencaVsMelhorPct =
            !ehMelhor && produto.melhorCompra.precoBase > 0
              ? Math.round(
                  ((item.precoBase - produto.melhorCompra.precoBase) /
                    produto.melhorCompra.precoBase) *
                    100
                )
              : 0;

          return (
            <View style={[styles.itemHistorico, ehMelhor && styles.itemMelhor]}>
              <View style={styles.topoItem}>
                <View style={styles.blocoInfoItem}>
                  <Text style={styles.mercado} numberOfLines={1}>
                    {item.mercado}
                  </Text>
                  <Text style={[styles.subtituloItem, ehMelhor && styles.subtituloItemMelhor]}>
                    {ehMelhor
                      ? `Mais barato · ${formatarDataBR(item.data)}`
                      : formatarDataBR(item.data)}
                    {!ehMelhor && diferencaVsMelhorPct > 0 ? (
                      <Text style={styles.diferencaVsMelhor}>
                        {'  '}+{diferencaVsMelhorPct}% vs. menor
                      </Text>
                    ) : null}
                  </Text>
                </View>

                <View style={styles.blocoPrecoItem}>
                  <Text style={[styles.precoPagoItem, ehMelhor && styles.precoPagoItemMelhor]}>
                    {formatarReais(item.preco)}
                  </Text>
                  <Text style={[styles.precoBaseItem, ehMelhor && styles.precoBaseItemMelhor]}>
                    {formatarReais(item.precoBase)}/{item.unidadeBase} · {item.conteudo} {item.unidade}
                  </Text>
                </View>
              </View>

              <View style={[styles.acoesRegistro, ehMelhor && styles.acoesRegistroMelhor]}>
                <Pressable
                  onPress={() => abrirEdicao(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`Editar registro de ${formatarDataBR(item.data)} em ${item.mercado}`}
                  style={({ pressed }) => [
                    styles.botaoRegistroEditar,
                    ehMelhor && styles.botaoRegistroEditarMelhor,
                    pressed && styles.botaoPressionado,
                  ]}
                >
                  <Ionicons
                    name="create-outline"
                    size={15}
                    color={ehMelhor ? cores.verdeNoite : cores.primariaEscura}
                  />
                  <Text
                    style={[
                      styles.textoRegistroEditar,
                      ehMelhor && styles.textoRegistroEditarMelhor,
                    ]}
                  >
                    Editar
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => confirmarExclusaoRegistro(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`Excluir registro de ${formatarDataBR(item.data)} em ${item.mercado}`}
                  style={({ pressed }) => [
                    styles.botaoRegistroExcluir,
                    pressed && styles.botaoPressionado,
                  ]}
                >
                  <Ionicons name="trash-outline" size={15} color={cores.erro} />
                  <Text style={styles.textoRegistroExcluir}>Excluir</Text>
                </Pressable>
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <EstadoVazio
            icone="receipt-outline"
            titulo="Sem registros"
            mensagem="Ainda não há compras registradas para este produto."
          />
        }
      />

      <Modal
        visible={modalEdicaoVisivel}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setModalEdicaoVisivel(false)}
      >
        <SafeAreaView style={styles.container}>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View style={styles.modalCabecalho}>
              <Text style={styles.modalTitulo}>Editar produto</Text>
              <Pressable
                onPress={() => setModalEdicaoVisivel(false)}
                accessibilityRole="button"
                accessibilityLabel="Fechar edição"
                style={styles.modalFechar}
              >
                <Ionicons name="close" size={24} color={cores.texto} />
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={styles.modalConteudo}
              keyboardShouldPersistTaps="handled"
            >
              <CampoTexto
                rotulo="Nome do produto *"
                valor={editNome}
                aoMudarTexto={setEditNome}
                placeholder="Ex.: Café torrado"
              />
              <CampoTexto
                rotulo="Marca"
                valor={editMarca}
                aoMudarTexto={setEditMarca}
                placeholder="Ex.: Pilão"
              />
              <CampoTexto
                rotulo="Supermercado *"
                valor={editMercado}
                aoMudarTexto={setEditMercado}
                placeholder="Nome do mercado"
              />
              <CampoTexto
                rotulo="Valor pago (R$) *"
                valor={editPreco}
                aoMudarTexto={setEditPreco}
                keyboardType="decimal-pad"
                placeholder="0,00"
              />
              <CampoTexto
                rotulo="Quantidade comprada *"
                valor={editConteudo}
                aoMudarTexto={setEditConteudo}
                keyboardType="decimal-pad"
                placeholder="Ex.: 500"
              />

              <Text style={styles.rotuloUnidade}>Unidade</Text>
              <View style={styles.gradeUnidades}>
                {UNIDADES_DISPONIVEIS.map((u) => {
                  const ativa = u.codigo === editUnidade;
                  return (
                    <Pressable
                      key={u.codigo}
                      onPress={() => setEditUnidade(u.codigo)}
                      style={[styles.chipUnidade, ativa && styles.chipUnidadeAtiva]}
                    >
                      <Text
                        style={[
                          styles.textoChipUnidade,
                          ativa && styles.textoChipUnidadeAtiva,
                        ]}
                      >
                        {u.rotulo}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <CampoTexto
                rotulo="Código de barras (EAN)"
                valor={editCodigoBarras}
                aoMudarTexto={setEditCodigoBarras}
                keyboardType="number-pad"
                placeholder="Opcional"
              />
              <CampoTexto
                rotulo="Data (AAAA-MM-DD)"
                valor={editData}
                aoMudarTexto={setEditData}
                placeholder="2026-12-03"
              />

              <Pressable
                onPress={salvarEdicao}
                disabled={salvandoEdicao}
                style={({ pressed }) => [
                  styles.botaoAtualizarPreco,
                  pressed && styles.botaoPressionado,
                ]}
              >
                <Ionicons name="checkmark-circle-outline" size={20} color={cores.textoClaro} />
                <Text style={styles.textoBotaoAtualizar}>
                  {salvandoEdicao ? 'Salvando...' : 'Salvar alterações'}
                </Text>
              </Pressable>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: cores.fundo,
  },
  conteudoLista: {
    padding: espacamentos.md,
    paddingBottom: espacamentos.xl,
  },
  cabecalho: {
    marginBottom: espacamentos.sm,
  },
  cartaoTopo: {
    backgroundColor: cores.superficie,
    borderRadius: bordas.grande,
    borderWidth: 1,
    borderColor: cores.borda,
    padding: espacamentos.md,
    ...sombras.cartao,
  },
  linhaTitulo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: espacamentos.sm,
  },
  blocoTitulo: {
    flex: 1,
  },
  titulo: {
    fontSize: tipografia.titulo,
    ...estilosTipografia.titulo,
  },
  marca: {
    fontSize: tipografia.corpo,
    color: cores.textoSecundario,
    marginTop: 2,
    fontWeight: '500',
  },
  blocoSelosTopo: {
    alignItems: 'flex-end',
    gap: 4,
  },
  seloMercados: {
    backgroundColor: cores.hortela,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: bordas.pilula,
  },
  textoSeloMercados: {
    fontSize: 11,
    fontWeight: '800',
    color: cores.primariaEscura,
  },
  seloPeriodo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: cores.primariaClara,
    paddingHorizontal: espacamentos.sm,
    paddingVertical: 3,
    borderRadius: bordas.pilula,
  },
  textoSeloPeriodo: {
    fontSize: 11,
    fontWeight: '700',
    color: cores.primariaEscura,
  },
  chipEan: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    marginTop: espacamentos.xs,
    backgroundColor: cores.fundo,
    paddingHorizontal: espacamentos.sm,
    paddingVertical: 3,
    borderRadius: bordas.pequena,
    borderWidth: 1,
    borderColor: cores.bordaSuave,
  },
  codigo: {
    fontSize: tipografia.micro,
    color: cores.textoSecundario,
    fontWeight: '600',
  },
  destaqueResumo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espacamentos.md,
    backgroundColor: cores.amareloOferta,
    paddingHorizontal: espacamentos.md,
    paddingVertical: espacamentos.md,
    borderRadius: bordas.media,
    marginTop: espacamentos.md,
  },
  blocoTextoResumo: {
    flex: 1,
    gap: 2,
  },
  rotuloMelhor: {
    fontSize: tipografia.corpo,
    fontWeight: '800',
    color: cores.verdeNoite,
  },
  detalheMelhor: {
    fontSize: tipografia.micro,
    color: cores.verdeNoite,
    fontWeight: '600',
    opacity: 0.85,
  },
  blocoValorMelhor: {
    alignItems: 'flex-end',
  },
  valorMelhor: {
    fontSize: 20,
    ...estilosTipografia.preco,
    color: cores.verdeNoite,
  },
  valorBaseMelhor: {
    fontSize: 11,
    fontWeight: '700',
    color: cores.verdeNoite,
    opacity: 0.8,
    fontVariant: ['tabular-nums'],
  },
  gradeMetricas: {
    flexDirection: 'row',
    gap: espacamentos.sm,
    marginTop: espacamentos.sm,
  },
  cartaoMetrica: {
    flex: 1,
    backgroundColor: cores.fundo,
    borderRadius: bordas.media,
    paddingHorizontal: espacamentos.md,
    paddingVertical: espacamentos.sm,
    borderWidth: 1,
    borderColor: cores.bordaSuave,
  },
  rotuloMetrica: {
    fontSize: 11,
    fontWeight: '700',
    color: cores.textoSecundario,
    textTransform: 'uppercase',
  },
  valorMetrica: {
    fontSize: tipografia.corpo,
    fontWeight: '800',
    color: cores.texto,
    marginTop: 2,
  },
  caixaVariacao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacamentos.sm,
    backgroundColor: cores.fundo,
    padding: espacamentos.sm,
    borderRadius: bordas.pequena,
    marginTop: espacamentos.sm,
    borderWidth: 1,
    borderColor: cores.bordaSuave,
  },
  variacaoAlta: {
    backgroundColor: cores.erroClaro,
    borderColor: cores.erroBorda,
  },
  variacaoQueda: {
    backgroundColor: cores.sucessoClaro,
    borderColor: cores.sucessoBorda,
  },
  textoVariacao: {
    flex: 1,
    fontSize: tipografia.pequeno,
    color: cores.texto,
    fontWeight: '600',
  },
  botaoAtualizarPreco: {
    marginTop: espacamentos.md,
    minHeight: TAMANHO_MINIMO_TOQUE + 4,
    borderRadius: bordas.pilula,
    backgroundColor: cores.primaria,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espacamentos.sm,
    paddingHorizontal: espacamentos.lg,
  },
  botaoPressionado: {
    opacity: 0.85,
  },
  textoBotaoAtualizar: {
    color: cores.textoClaro,
    fontSize: tipografia.corpo,
    fontWeight: '700',
  },
  linhaAcoesSecundarias: {
    flexDirection: 'row',
    gap: espacamentos.sm,
    marginTop: espacamentos.sm,
  },
  botaoEditarProduto: {
    flex: 1,
    minHeight: TAMANHO_MINIMO_TOQUE,
    borderRadius: bordas.media,
    backgroundColor: cores.primariaClara,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: espacamentos.md,
  },
  textoBotaoEditar: {
    color: cores.primaria,
    fontSize: tipografia.pequeno,
    fontWeight: '700',
  },
  botaoExcluirProduto: {
    minHeight: TAMANHO_MINIMO_TOQUE,
    borderRadius: bordas.media,
    backgroundColor: cores.erroClaro,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: espacamentos.md,
  },
  textoBotaoExcluir: {
    color: cores.erro,
    fontSize: tipografia.pequeno,
    fontWeight: '700',
  },
  flex: {
    flex: 1,
  },
  modalCabecalho: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: espacamentos.md,
    paddingVertical: espacamentos.sm,
    borderBottomWidth: 1,
    borderBottomColor: cores.bordaSuave,
    backgroundColor: cores.superficie,
  },
  modalTitulo: {
    fontSize: tipografia.subtitulo,
    fontWeight: '800',
    color: cores.texto,
  },
  modalFechar: {
    minWidth: TAMANHO_MINIMO_TOQUE,
    minHeight: TAMANHO_MINIMO_TOQUE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalConteudo: {
    padding: espacamentos.md,
    paddingBottom: espacamentos.xl,
  },
  rotuloUnidade: {
    fontSize: tipografia.pequeno,
    fontWeight: '700',
    color: cores.texto,
    marginBottom: espacamentos.xs,
  },
  gradeUnidades: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: espacamentos.xs,
    marginBottom: espacamentos.md,
  },
  chipUnidade: {
    minHeight: 36,
    paddingHorizontal: espacamentos.md,
    borderRadius: bordas.pilula,
    borderWidth: 1,
    borderColor: cores.borda,
    backgroundColor: cores.superficie,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipUnidadeAtiva: {
    backgroundColor: cores.primaria,
    borderColor: cores.primaria,
  },
  textoChipUnidade: {
    fontSize: tipografia.pequeno,
    fontWeight: '600',
    color: cores.texto,
  },
  textoChipUnidadeAtiva: {
    color: cores.textoClaro,
  },
  botaoAlternarEscopo: {
    marginTop: espacamentos.sm,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoAlternarEscopo: {
    fontSize: tipografia.pequeno,
    fontWeight: '700',
    color: cores.primaria,
  },
  tituloHistorico: {
    fontSize: tipografia.micro,
    fontWeight: '700',
    color: cores.textoSecundario,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: espacamentos.md,
    marginBottom: espacamentos.xs,
  },
  itemHistorico: {
    backgroundColor: cores.superficie,
    borderRadius: bordas.media,
    padding: espacamentos.md,
    marginBottom: espacamentos.sm,
    borderWidth: 1,
    borderColor: cores.borda,
    ...sombras.cartao,
  },
  itemMelhor: {
    backgroundColor: cores.amareloOferta,
    borderColor: cores.amareloOferta,
  },
  topoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espacamentos.sm,
  },
  blocoInfoItem: {
    flex: 1,
    gap: 2,
  },
  mercado: {
    fontSize: tipografia.corpo,
    fontWeight: '800',
    color: cores.texto,
  },
  subtituloItem: {
    fontSize: tipografia.micro,
    color: cores.textoSecundario,
    fontWeight: '600',
  },
  subtituloItemMelhor: {
    color: cores.verdeNoite,
    opacity: 0.85,
  },
  diferencaVsMelhor: {
    color: cores.erro,
    fontWeight: '700',
  },
  blocoPrecoItem: {
    alignItems: 'flex-end',
  },
  precoPagoItem: {
    fontSize: 18,
    ...estilosTipografia.preco,
    color: cores.texto,
  },
  precoPagoItemMelhor: {
    color: cores.verdeNoite,
  },
  precoBaseItem: {
    fontSize: 11,
    color: cores.textoSecundario,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    marginTop: 1,
  },
  precoBaseItemMelhor: {
    color: cores.verdeNoite,
    opacity: 0.82,
  },
  acoesRegistro: {
    flexDirection: 'row',
    gap: espacamentos.sm,
    marginTop: espacamentos.sm,
    paddingTop: espacamentos.sm,
    borderTopWidth: 1,
    borderTopColor: cores.bordaSuave,
  },
  acoesRegistroMelhor: {
    borderTopColor: cores.bordaEscuraSuave,
  },
  botaoRegistroEditar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: espacamentos.sm,
    paddingVertical: 6,
    borderRadius: bordas.pilula,
    backgroundColor: cores.primariaClara,
  },
  botaoRegistroEditarMelhor: {
    backgroundColor: cores.superficieTranslucida,
  },
  textoRegistroEditar: {
    fontSize: tipografia.micro,
    fontWeight: '700',
    color: cores.primariaEscura,
  },
  textoRegistroEditarMelhor: {
    color: cores.verdeNoite,
  },
  botaoRegistroExcluir: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: espacamentos.sm,
    paddingVertical: 6,
    borderRadius: bordas.pilula,
    backgroundColor: cores.erroClaro,
  },
  textoRegistroExcluir: {
    fontSize: tipografia.micro,
    fontWeight: '700',
    color: cores.erro,
  },
});
