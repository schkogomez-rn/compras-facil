/**
 * Arquivo: src/screens/CompararScreen.js
 * Papel na arquitetura: Tela principal (aba Comparar). Navegação fluida em etapas:
 * 1) Visão anual com gasto acumulado (zerado a cada fim de ano) e grade dos 12 meses com datas e gastos;
 * 2) Ao selecionar um mês, exibe a lista de compras com o nome e o último valor pago de cada item;
 * 3) Ao selecionar um item da lista, abre a tela DetalheProduto com os detalhes completos.
 * Conceitos demonstrados: Consumo de Contexto (useCompras), filtragem com useMemo,
 * navegação passando parâmetros serializáveis, FlatList com keyExtractor e pull-to-refresh.
 */

import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EstadoVazio } from '../components/EstadoVazio';
import { ResumoOrcamento } from '../components/ResumoOrcamento';
import { SeletorMeses } from '../components/SeletorMeses';
import { useCompras } from '../context/ComprasContext';
import {
  bordas,
  cores,
  espacamentos,
  sombras,
  TAMANHO_MINIMO_TOQUE,
  tipografia,
} from '../theme';
import {
  calcularResumoPorMesesDoAno,
  calcularVariacaoProduto,
} from '../utils/alertasOrcamento';
import { agruparPorProduto, formatarReais, hojeISO } from '../utils/preco';

export function CompararScreen({ navigation }) {
  const {
    compras,
    carregando,
    sincronizando,
    statusNuvem,
    mensagemNuvem,
    sincronizarComNuvem,
    erroPersistencia,
  } = useCompras();

  const dataAtualISO = hojeISO();
  const anoAtualCalendario = Number(dataAtualISO.slice(0, 4)) || new Date().getFullYear();
  const mesAtualCalendario = dataAtualISO.slice(5, 7) || '01';
  const prefixoMesAtualCalendario = `${anoAtualCalendario}-${mesAtualCalendario}`;

  const [anoSelecionado, setAnoSelecionado] = useState(anoAtualCalendario);
  const [mesAberto, setMesAberto] = useState(null);
  const [busca, setBusca] = useState('');

  const resumoMeses = useMemo(
    () => calcularResumoPorMesesDoAno(compras, anoSelecionado),
    [compras, anoSelecionado]
  );

  // Na visão geral dos meses, destaca o mês corrente (se for o ano atual) ou o último mês com registro.
  const mesReferenciaResumo = useMemo(() => {
    if (mesAberto) {
      return mesAberto;
    }
    if (anoSelecionado === anoAtualCalendario) {
      return mesAtualCalendario;
    }
    const ultimoComRegistro = [...resumoMeses]
      .reverse()
      .find((mes) => mes.quantidadeCompras > 0);
    return ultimoComRegistro ? ultimoComRegistro.mesNumero : '01';
  }, [mesAberto, anoSelecionado, anoAtualCalendario, mesAtualCalendario, resumoMeses]);

  const prefixoMesAberto = mesAberto ? `${anoSelecionado}-${mesAberto}` : null;
  const mesReferenciaISO = `${anoSelecionado}-${mesReferenciaResumo}-01`;

  const resumoMesAberto = useMemo(() => {
    if (!mesAberto) {
      return null;
    }
    return resumoMeses.find((mes) => mes.mesNumero === mesAberto) || null;
  }, [mesAberto, resumoMeses]);

  const comprasDoMes = useMemo(() => {
    if (!prefixoMesAberto) {
      return [];
    }
    return compras.filter(
      (compra) => typeof compra.data === 'string' && compra.data.startsWith(prefixoMesAberto)
    );
  }, [compras, prefixoMesAberto]);

  const produtosDoMes = useMemo(() => agruparPorProduto(comprasDoMes), [comprasDoMes]);

  const produtosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) {
      return produtosDoMes;
    }
    return produtosDoMes.filter(
      (item) =>
        item.nome.toLowerCase().includes(termo) ||
        (item.marca || '').toLowerCase().includes(termo)
    );
  }, [busca, produtosDoMes]);

  const totalProdutosEmAlta = useMemo(() => {
    let contagem = 0;
    for (const grupo of produtosDoMes) {
      const variacao = calcularVariacaoProduto(grupo);
      if (variacao && variacao.tipo === 'alta') {
        contagem += 1;
      }
    }
    return contagem;
  }, [produtosDoMes]);

  function abrirMes(numeroMes) {
    setMesAberto(numeroMes);
    setBusca('');
  }

  function voltarParaMeses() {
    setMesAberto(null);
    setBusca('');
  }

  function alterarAno(novoAno) {
    setAnoSelecionado(novoAno);
    setBusca('');
  }

  function navegarMes(deslocamento) {
    if (!mesAberto) {
      return;
    }
    const indiceAtual = Number(mesAberto) - 1 + deslocamento;
    if (indiceAtual < 0) {
      setAnoSelecionado((ano) => ano - 1);
      setMesAberto('12');
    } else if (indiceAtual > 11) {
      setAnoSelecionado((ano) => ano + 1);
      setMesAberto('01');
    } else {
      setMesAberto(String(indiceAtual + 1).padStart(2, '0'));
    }
    setBusca('');
  }

  function abrirDetalheProduto(chaveProduto) {
    // CONCEITO: Navegação com parâmetros serializáveis — abre os detalhes em outra tela
    // somente após a seleção de um item da lista.
    navigation.navigate('DetalheProduto', {
      chaveProduto,
      prefixoMes: prefixoMesAberto,
    });
  }

  const iconeNuvem =
    statusNuvem === 'conectado'
      ? 'cloud-done-outline'
      : 'cloud-offline-outline';

  const corIconeNuvem =
    statusNuvem === 'conectado'
      ? cores.sucesso
      : statusNuvem === 'sincronizando'
      ? cores.primaria
      : cores.erro;

  const barraSincronizacao = (
    <View>
      {erroPersistencia ? (
        <View style={styles.bannerErro}>
          <Text style={styles.textoErro}>{erroPersistencia}</Text>
        </View>
      ) : null}

      <Pressable
        onPress={sincronizarComNuvem}
        disabled={sincronizando}
        accessibilityRole="button"
        accessibilityLabel="Sincronizar compras com o banco de dados Supabase"
        style={({ pressed }) => [
          styles.pilulaNuvem,
          statusNuvem === 'conectado'
            ? styles.pilulaNuvemConectado
            : statusNuvem !== 'sincronizando'
            ? styles.pilulaNuvemErro
            : null,
          pressed && styles.barraPressionada,
        ]}
      >
        {sincronizando ? (
          <ActivityIndicator size="small" color={cores.primaria} />
        ) : (
          <Ionicons name={iconeNuvem} size={15} color={corIconeNuvem} />
        )}
        <Text style={styles.textoNuvem} numberOfLines={1}>
          {mensagemNuvem}
        </Text>
        {statusNuvem !== 'local' ? (
          <Ionicons name="refresh-outline" size={15} color={cores.primaria} />
        ) : null}
      </Pressable>
    </View>
  );

  if (carregando) {
    return (
      <SafeAreaView style={styles.centralizado} edges={['left', 'right']}>
        <ActivityIndicator size="large" color={cores.primaria} />
        <Text style={styles.textoCarregando}>Carregando suas compras...</Text>
      </SafeAreaView>
    );
  }

  // ETAPA 1: Visão dos 12 meses do ano (com gasto por mês, datas e acumulado anual)
  if (!mesAberto) {
    return (
      <SafeAreaView style={styles.container} edges={['left', 'right']}>
        <ScrollView
          contentContainerStyle={styles.conteudoVisaoMeses}
          refreshControl={
            <RefreshControl refreshing={sincronizando} onRefresh={sincronizarComNuvem} />
          }
          showsVerticalScrollIndicator={false}
        >
          {barraSincronizacao}

          <ResumoOrcamento
            compras={compras}
            mesReferenciaISO={mesReferenciaISO}
            anoReferencia={anoSelecionado}
          />

          <SeletorMeses
            anoSelecionado={anoSelecionado}
            aoMudarAno={alterarAno}
            prefixoMesAtualCalendario={prefixoMesAtualCalendario}
            aoAbrirMes={abrirMes}
            resumoMeses={resumoMeses}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  // ETAPA 2: Lista de compras do mês selecionado (nome + último valor pago).
  // Os detalhes do produto só abrem em outra tela após a seleção de um item.
  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <View style={styles.topoContainer}>
        {barraSincronizacao}

        <View style={styles.barraNavegacaoMes}>
          <Pressable
            onPress={voltarParaMeses}
            accessibilityRole="button"
            accessibilityLabel="Voltar para a seleção dos meses do ano"
            style={({ pressed }) => [styles.botaoVoltarMeses, pressed && styles.itemPressionado]}
          >
            <Ionicons name="arrow-back" size={17} color={cores.primaria} />
            <Text style={styles.textoBotaoVoltar}>Meses</Text>
          </Pressable>

          <View style={styles.centroNavegacaoMes}>
            <Text style={styles.tituloMesAberto} numberOfLines={1}>
              {resumoMesAberto?.nomeCompleto} / {anoSelecionado}
            </Text>
            {resumoMesAberto ? (
              <Text style={styles.periodoMesAberto} numberOfLines={1}>
                {resumoMesAberto.dataInicioBR} a {resumoMesAberto.dataFimBR}
              </Text>
            ) : null}
          </View>

          <View style={styles.setasMes}>
            <Pressable
              onPress={() => navegarMes(-1)}
              accessibilityRole="button"
              accessibilityLabel="Mês anterior"
              style={({ pressed }) => [styles.botaoSetaMes, pressed && styles.itemPressionado]}
            >
              <Ionicons name="chevron-back" size={17} color={cores.primaria} />
            </Pressable>
            <Pressable
              onPress={() => navegarMes(1)}
              accessibilityRole="button"
              accessibilityLabel="Próximo mês"
              style={({ pressed }) => [styles.botaoSetaMes, pressed && styles.itemPressionado]}
            >
              <Ionicons name="chevron-forward" size={17} color={cores.primaria} />
            </Pressable>
          </View>
        </View>

        <ResumoOrcamento
          compras={compras}
          totalProdutosEmAlta={totalProdutosEmAlta}
          mesReferenciaISO={mesReferenciaISO}
          anoReferencia={anoSelecionado}
        />
      </View>

      {produtosDoMes.length === 0 ? (
        <ScrollView
          contentContainerStyle={styles.listaVazia}
          refreshControl={
            <RefreshControl refreshing={sincronizando} onRefresh={sincronizarComNuvem} />
          }
        >
          <EstadoVazio
            icone="cart-outline"
            titulo={`Sem compras em ${resumoMesAberto?.nomeCompleto || mesAberto}/${anoSelecionado}`}
            mensagem={`Nenhum item cadastrado entre ${resumoMesAberto?.dataInicioBR || ''} e ${resumoMesAberto?.dataFimBR || ''}.`}
            textoBotao="Registrar compra"
            aoPressionarBotao={() => navigation.navigate('Registrar')}
          />
        </ScrollView>
      ) : (
        <>
          <View style={styles.barraBuscaContainer}>
            <View style={styles.caixaBusca}>
              <Ionicons name="search-outline" size={17} color={cores.textoSecundario} />
              <TextInput
                value={busca}
                onChangeText={setBusca}
                placeholder={`Buscar item em ${resumoMesAberto?.nomeCurto}/${anoSelecionado}...`}
                placeholderTextColor={cores.inativo}
                returnKeyType="search"
                accessibilityLabel="Buscar item na lista de compras do mês"
                style={styles.inputBusca}
              />
              {busca.length > 0 ? (
                <Pressable
                  onPress={() => setBusca('')}
                  accessibilityRole="button"
                  accessibilityLabel="Limpar busca"
                  style={styles.botaoLimparBusca}
                >
                  <Ionicons name="close-circle" size={18} color={cores.inativo} />
                </Pressable>
              ) : null}
            </View>
          </View>

          <View style={styles.listaContainer}>
            <View style={styles.cabecalhoLista}>
              <Text style={styles.tituloColuna}>
                Produto ({produtosFiltrados.length})
              </Text>
              <Text style={styles.subtituloColuna}>Valor pago</Text>
            </View>

            <FlatList
              data={produtosFiltrados}
              keyExtractor={(item) => item.chave}
              refreshing={sincronizando}
              onRefresh={sincronizarComNuvem}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator
              ListEmptyComponent={
                <View style={styles.buscaVazia}>
                  <Text style={styles.textoBuscaVazia}>Nenhum item encontrado.</Text>
                  <Pressable onPress={() => setBusca('')} style={styles.linkLimpar}>
                    <Text style={styles.textoLinkLimpar}>Limpar filtro</Text>
                  </Pressable>
                </View>
              }
              renderItem={({ item }) => {
                const ultimaCompra = item.compras[0] || item.melhorCompra;
                const ultimoValorPago = ultimaCompra?.preco ?? 0;

                return (
                  <Pressable
                    onPress={() => abrirDetalheProduto(item.chave)}
                    accessibilityRole="button"
                    accessibilityLabel={`Abrir detalhes de ${item.nome}, valor pago ${formatarReais(ultimoValorPago)}`}
                    style={({ pressed }) => [
                      styles.itemListaCompra,
                      pressed && styles.itemListaPressionado,
                    ]}
                  >
                    <Text style={styles.nomeItem} numberOfLines={2}>
                      {item.nome}
                    </Text>

                    <Text style={styles.valorUltimoPago}>
                      {formatarReais(ultimoValorPago)}
                    </Text>
                  </Pressable>
                );
              }}
            />
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: cores.fundo,
  },
  centralizado: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cores.fundo,
    gap: espacamentos.sm,
  },
  textoCarregando: {
    fontSize: tipografia.corpo,
    color: cores.textoSecundario,
  },
  conteudoVisaoMeses: {
    paddingHorizontal: espacamentos.md,
    paddingTop: espacamentos.sm,
    paddingBottom: espacamentos.xl,
  },
  topoContainer: {
    paddingHorizontal: espacamentos.md,
    paddingTop: espacamentos.sm,
  },
  listaVazia: {
    flexGrow: 1,
    paddingHorizontal: espacamentos.md,
    paddingBottom: espacamentos.xl,
  },
  pilulaNuvem: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: cores.superficie,
    borderRadius: bordas.pilula,
    borderWidth: 1,
    borderColor: cores.bordaSuave,
    paddingHorizontal: espacamentos.md,
    paddingVertical: 6,
    marginBottom: espacamentos.sm,
  },
  pilulaNuvemConectado: {
    backgroundColor: cores.sucessoClaro,
    borderColor: '#C5E9D0',
  },
  pilulaNuvemErro: {
    backgroundColor: cores.erroClaro,
    borderColor: '#F5C2C2',
  },
  barraPressionada: {
    opacity: 0.85,
  },
  textoNuvem: {
    flex: 1,
    fontSize: 11,
    fontWeight: '600',
    color: cores.texto,
  },
  bannerErro: {
    marginBottom: espacamentos.sm,
    padding: espacamentos.sm,
    backgroundColor: cores.erroClaro,
    borderRadius: bordas.media,
  },
  textoErro: {
    color: cores.erro,
    fontSize: tipografia.pequeno,
    fontWeight: '600',
  },
  barraNavegacaoMes: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espacamentos.xs,
    backgroundColor: cores.superficie,
    borderRadius: bordas.grande,
    borderWidth: 1,
    borderColor: cores.bordaSuave,
    paddingHorizontal: espacamentos.sm,
    paddingVertical: espacamentos.xs,
    marginBottom: espacamentos.sm,
    ...sombras.cartao,
  },
  botaoVoltarMeses: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: cores.primariaClara,
    paddingHorizontal: espacamentos.sm,
    borderRadius: bordas.pilula,
  },
  textoBotaoVoltar: {
    fontSize: tipografia.micro,
    fontWeight: '700',
    color: cores.primaria,
  },
  centroNavegacaoMes: {
    flex: 1,
    alignItems: 'center',
  },
  tituloMesAberto: {
    fontSize: tipografia.pequeno,
    fontWeight: '800',
    color: cores.texto,
  },
  periodoMesAberto: {
    fontSize: 11,
    color: cores.textoSecundario,
    fontWeight: '500',
  },
  setasMes: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  botaoSetaMes: {
    minWidth: 34,
    minHeight: 34,
    borderRadius: bordas.pilula,
    backgroundColor: cores.fundo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barraBuscaContainer: {
    paddingHorizontal: espacamentos.md,
    marginBottom: espacamentos.sm,
  },
  caixaBusca: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacamentos.xs,
    backgroundColor: cores.superficie,
    borderRadius: bordas.pilula,
    borderWidth: 1,
    borderColor: cores.bordaSuave,
    paddingHorizontal: espacamentos.md,
    ...sombras.cartao,
  },
  inputBusca: {
    flex: 1,
    fontSize: tipografia.pequeno,
    color: cores.texto,
    paddingVertical: 6,
  },
  botaoLimparBusca: {
    padding: 4,
  },
  listaContainer: {
    flex: 1,
    marginHorizontal: espacamentos.md,
    marginBottom: espacamentos.md,
    backgroundColor: cores.superficie,
    borderRadius: bordas.grande,
    borderWidth: 1,
    borderColor: cores.bordaSuave,
    overflow: 'hidden',
    ...sombras.cartao,
  },
  cabecalhoLista: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: espacamentos.md,
    paddingVertical: espacamentos.sm,
    backgroundColor: cores.fundo,
    borderBottomWidth: 1,
    borderBottomColor: cores.bordaSuave,
  },
  tituloColuna: {
    fontSize: 11,
    fontWeight: '700',
    color: cores.textoSecundario,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  subtituloColuna: {
    fontSize: 11,
    fontWeight: '700',
    color: cores.primaria,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  itemListaCompra: {
    minHeight: TAMANHO_MINIMO_TOQUE,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espacamentos.sm,
    paddingHorizontal: espacamentos.md,
    paddingVertical: espacamentos.md,
    borderBottomWidth: 1,
    borderBottomColor: cores.bordaSuave,
  },
  itemListaPressionado: {
    backgroundColor: cores.primariaClara,
  },
  itemPressionado: {
    opacity: 0.8,
  },
  nomeItem: {
    flex: 1,
    fontSize: tipografia.corpo,
    fontWeight: '600',
    color: cores.texto,
  },
  valorUltimoPago: {
    fontSize: tipografia.corpo,
    fontWeight: '800',
    color: cores.primaria,
  },
  buscaVazia: {
    padding: espacamentos.lg,
    alignItems: 'center',
    gap: espacamentos.xs,
  },
  textoBuscaVazia: {
    fontSize: tipografia.pequeno,
    color: cores.textoSecundario,
    textAlign: 'center',
  },
  linkLimpar: {
    paddingVertical: 4,
    paddingHorizontal: espacamentos.sm,
  },
  textoLinkLimpar: {
    fontSize: tipografia.pequeno,
    fontWeight: '700',
    color: cores.primaria,
  },
});
