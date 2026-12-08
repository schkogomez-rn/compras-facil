/**
 * Arquivo: src/screens/HistoricoScreen.js
 * Papel na arquitetura: Exibe a Lista de Compras com seletor de ano/mês e contagem de itens
 * comprados na parte superior, listando apenas nome do produto e valor; todos os detalhes
 * completos abrem na tela DetalheProduto somente após o clique no item.
 * Conceitos demonstrados: FlatList, filtro por período e busca com useMemo, ScrollView
 * horizontal de chips de meses, navegação com parâmetros serializáveis e acessibilidade.
 */

import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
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
  estilosTipografia,
  sombras,
  TAMANHO_MINIMO_TOQUE,
  tipografia,
} from '../theme';
import { calcularResumoPorMesesDoAno } from '../utils/alertasOrcamento';
import {
  formatarDataBR,
  formatarReais,
  gerarChaveProduto,
  hojeISO,
} from '../utils/preco';

export function HistoricoScreen({ navigation }) {
  const {
    compras,
    produtosCadastrados,
    sincronizando,
    sincronizarComNuvem,
  } = useCompras();

  const dataAtualISO = hojeISO();
  const anoAtual = Number(dataAtualISO.slice(0, 4)) || new Date().getFullYear();
  const mesAtual = dataAtualISO.slice(5, 7) || '01';

  const [anoSelecionado, setAnoSelecionado] = useState(anoAtual);
  const [mesSelecionado, setMesSelecionado] = useState(mesAtual); // 'todos' | '01'..'12'
  const [busca, setBusca] = useState('');
  const [modalCadastradosAberto, setModalCadastradosAberto] = useState(false);

  const resumoMeses = useMemo(
    () => calcularResumoPorMesesDoAno(compras, anoSelecionado),
    [compras, anoSelecionado]
  );

  const totalItensNoAno = useMemo(
    () => resumoMeses.reduce((soma, mes) => soma + mes.quantidadeCompras, 0),
    [resumoMeses]
  );

  const mesSelecionadoInfo = useMemo(() => {
    if (mesSelecionado === 'todos') {
      return null;
    }
    return resumoMeses.find((mes) => mes.mesNumero === mesSelecionado) || null;
  }, [mesSelecionado, resumoMeses]);

  const prefixoPeriodo =
    mesSelecionado === 'todos' ? `${anoSelecionado}-` : `${anoSelecionado}-${mesSelecionado}`;

  const comprasDoPeriodo = useMemo(
    () =>
      compras.filter(
        (item) => typeof item.data === 'string' && item.data.startsWith(prefixoPeriodo)
      ),
    [compras, prefixoPeriodo]
  );

  const comprasFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) {
      return comprasDoPeriodo;
    }

    return comprasDoPeriodo.filter(
      (item) =>
        (item.nome || '').toLowerCase().includes(termo) ||
        (item.marca || '').toLowerCase().includes(termo) ||
        (item.mercado || '').toLowerCase().includes(termo) ||
        (item.codigoBarras || '').includes(termo) ||
        formatarDataBR(item.data).includes(termo)
    );
  }, [busca, comprasDoPeriodo]);

  const totalGastoFiltrado = useMemo(
    () => comprasFiltradas.reduce((soma, item) => soma + (Number(item.preco) || 0), 0),
    [comprasFiltradas]
  );

  const rotuloPeriodo =
    mesSelecionado === 'todos'
      ? `Ano ${anoSelecionado}`
      : `${mesSelecionadoInfo?.nomeCompleto || mesSelecionado}/${anoSelecionado}`;

  function abrirDetalhe(compraOuProduto) {
    const chaveProduto = compraOuProduto.chave || gerarChaveProduto(compraOuProduto);
    navigation.navigate('DetalheProduto', {
      chaveProduto,
      prefixoMes: mesSelecionado !== 'todos' ? `${anoSelecionado}-${mesSelecionado}` : null,
    });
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

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <View style={styles.cabecalhoFiltros}>
        {/* Seletor de ano + acesso rápido a Cadastrados */}
        <View style={styles.linhaTopoPeriodo}>
          <View style={styles.seletorAno}>
            <Pressable
              onPress={() => setAnoSelecionado((ano) => ano - 1)}
              accessibilityRole="button"
              accessibilityLabel={`Ano anterior (${anoSelecionado - 1})`}
              style={({ pressed }) => [styles.botaoAno, pressed && styles.botaoPressionado]}
            >
              <Ionicons name="chevron-back" size={17} color={cores.primaria} />
            </Pressable>

            <Text style={styles.textoAno}>{anoSelecionado}</Text>

            <Pressable
              onPress={() => setAnoSelecionado((ano) => ano + 1)}
              accessibilityRole="button"
              accessibilityLabel={`Próximo ano (${anoSelecionado + 1})`}
              style={({ pressed }) => [styles.botaoAno, pressed && styles.botaoPressionado]}
            >
              <Ionicons name="chevron-forward" size={17} color={cores.primaria} />
            </Pressable>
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

        {/* Seletor horizontal de cada mês com quantidade de itens comprados */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.listaMesesScroll}
        >
          <Pressable
            onPress={() => setMesSelecionado('todos')}
            accessibilityRole="button"
            accessibilityState={{ selected: mesSelecionado === 'todos' }}
            accessibilityLabel={`Selecionar todos os meses de ${anoSelecionado}, ${totalItensNoAno} itens`}
            style={({ pressed }) => [
              styles.chipMes,
              mesSelecionado === 'todos' && styles.chipMesAtivo,
              pressed && styles.botaoPressionado,
            ]}
          >
            <Text
              style={[
                styles.textoChipMes,
                mesSelecionado === 'todos' && styles.textoChipMesAtivo,
              ]}
            >
              Todos
            </Text>
            <View
              style={[
                styles.badgeQtdMes,
                mesSelecionado === 'todos' && styles.badgeQtdMesAtivo,
              ]}
            >
              <Text
                style={[
                  styles.textoBadgeQtdMes,
                  mesSelecionado === 'todos' && styles.textoBadgeQtdMesAtivo,
                ]}
              >
                {totalItensNoAno}
              </Text>
            </View>
          </Pressable>

          {resumoMeses.map((mes) => {
            const ativo = mesSelecionado === mes.mesNumero;
            const temItens = mes.quantidadeCompras > 0;

            return (
              <Pressable
                key={mes.prefixoMes}
                onPress={() => setMesSelecionado(mes.mesNumero)}
                accessibilityRole="button"
                accessibilityState={{ selected: ativo }}
                accessibilityLabel={`Selecionar ${mes.nomeCompleto} de ${mes.ano}, ${mes.quantidadeCompras} itens comprados`}
                style={({ pressed }) => [
                  styles.chipMes,
                  temItens && !ativo && styles.chipMesComItens,
                  ativo && styles.chipMesAtivo,
                  pressed && styles.botaoPressionado,
                ]}
              >
                <Text
                  style={[
                    styles.textoChipMes,
                    temItens && !ativo && styles.textoChipMesComItens,
                    ativo && styles.textoChipMesAtivo,
                  ]}
                >
                  {mes.nomeCurto}
                </Text>
                <View
                  style={[
                    styles.badgeQtdMes,
                    temItens && !ativo && styles.badgeQtdMesComItens,
                    ativo && styles.badgeQtdMesAtivo,
                  ]}
                >
                  <Text
                    style={[
                      styles.textoBadgeQtdMes,
                      temItens && !ativo && styles.textoBadgeQtdMesComItens,
                      ativo && styles.textoBadgeQtdMesAtivo,
                    ]}
                  >
                    {mes.quantidadeCompras}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Resumo do período selecionado: quantidade de itens comprados + valor total */}
        <View style={styles.gradeResumo}>
          <View style={styles.cartaoMetrica}>
            <Text style={styles.rotuloMetrica}>Itens comprados</Text>
            <Text style={styles.valorMetrica}>
              {comprasFiltradas.length}{' '}
              {comprasFiltradas.length === 1 ? 'item' : 'itens'}
            </Text>
            <Text style={styles.subMetrica} numberOfLines={1}>
              {rotuloPeriodo}
            </Text>
          </View>

          <View style={styles.cartaoMetrica}>
            <Text style={styles.rotuloMetrica}>Total gasto</Text>
            <Text style={styles.valorMetricaDestaque}>
              {formatarReais(totalGastoFiltrado)}
            </Text>
            <Text style={styles.subMetrica} numberOfLines={1}>
              Toque em um item p/ detalhes
            </Text>
          </View>
        </View>

        {comprasDoPeriodo.length > 0 ? (
          <View style={styles.caixaBusca}>
            <Ionicons name="search-outline" size={17} color={cores.textoSecundario} />
            <TextInput
              value={busca}
              onChangeText={setBusca}
              placeholder={`Buscar em ${rotuloPeriodo}...`}
              placeholderTextColor={cores.inativo}
              returnKeyType="search"
              accessibilityLabel="Buscar na lista de compras"
              style={styles.inputBusca}
            />
            {busca.length > 0 ? (
              <Pressable
                onPress={() => setBusca('')}
                accessibilityRole="button"
                accessibilityLabel="Limpar busca da lista de compras"
                style={styles.botaoLimparBusca}
              >
                <Ionicons name="close-circle" size={18} color={cores.inativo} />
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>

      {compras.length === 0 ? (
        <View style={styles.listaVazia}>
          <EstadoVazio
            icone="receipt-outline"
            titulo="Sua lista de compras está vazia"
            mensagem="Todas as compras cadastradas aparecerão aqui em ordem da mais recente para a mais antiga."
            textoBotao="Cadastrar compra"
            aoPressionarBotao={() => navigation.navigate('Registrar')}
          />
        </View>
      ) : comprasDoPeriodo.length === 0 ? (
        <View style={styles.listaVazia}>
          <EstadoVazio
            icone="calendar-outline"
            titulo={`Sem compras em ${rotuloPeriodo}`}
            mensagem="Nenhum item foi comprado neste período. Escolha outro mês acima ou cadastre uma nova compra."
            textoBotao={mesSelecionado !== 'todos' ? 'Ver todos os meses' : 'Cadastrar compra'}
            aoPressionarBotao={() =>
              mesSelecionado !== 'todos'
                ? setMesSelecionado('todos')
                : navigation.navigate('Registrar')
            }
          />
        </View>
      ) : (
        <View style={styles.listaContainer}>
          <View style={styles.cabecalhoLista}>
            <Text style={styles.tituloColuna}>
              Produto ({comprasFiltradas.length})
            </Text>
            <Text style={styles.subtituloColuna}>Valor</Text>
          </View>

          {/* CONCEITO: FlatList — exibe apenas nome e valor; detalhes completos abrem ao tocar no item. */}
          <FlatList
            data={comprasFiltradas}
            keyExtractor={(item) => item.id}
            refreshing={sincronizando}
            onRefresh={sincronizarComNuvem}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator
            contentContainerStyle={
              comprasFiltradas.length === 0 ? styles.listaVaziaInterna : undefined
            }
            renderItem={({ item }) => (
              <Pressable
                onPress={() => abrirDetalhe(item)}
                accessibilityRole="button"
                accessibilityLabel={`Ver detalhes de ${item.nome}, valor ${formatarReais(item.preco)}`}
                style={({ pressed }) => [
                  styles.itemLista,
                  pressed && styles.itemListaPressionado,
                ]}
              >
                <Text style={styles.nomeItem} numberOfLines={2}>
                  {item.nome}
                </Text>

                <Text style={styles.valorItem}>
                  {formatarReais(item.preco)}
                </Text>
              </Pressable>
            )}
            ListEmptyComponent={
              <EstadoVazio
                icone="search-outline"
                titulo="Nenhum registro encontrado"
                mensagem={`Nenhuma compra em ${rotuloPeriodo} corresponde a "${busca.trim()}".`}
                textoBotao="Limpar busca"
                aoPressionarBotao={() => setBusca('')}
              />
            }
          />
        </View>
      )}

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
    paddingHorizontal: espacamentos.md,
    paddingTop: espacamentos.sm,
    paddingBottom: espacamentos.md,
    borderBottomWidth: 1,
    borderBottomColor: cores.borda,
    gap: espacamentos.sm,
  },
  linhaTopoPeriodo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espacamentos.sm,
  },
  seletorAno: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: cores.fundo,
    borderRadius: bordas.pilula,
    borderWidth: 1,
    borderColor: cores.borda,
    paddingHorizontal: 2,
  },
  botaoAno: {
    minWidth: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoAno: {
    fontSize: tipografia.pequeno,
    fontWeight: '800',
    color: cores.texto,
    paddingHorizontal: 6,
  },
  botaoCadastrados: {
    minHeight: 36,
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
  listaMesesScroll: {
    gap: espacamentos.xs,
    paddingVertical: 2,
  },
  chipMes: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: espacamentos.sm,
    paddingVertical: 6,
    borderRadius: bordas.pilula,
    backgroundColor: cores.fundo,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  chipMesComItens: {
    backgroundColor: cores.primariaClara,
    borderColor: cores.sucessoBorda,
  },
  chipMesAtivo: {
    backgroundColor: cores.primaria,
    borderColor: cores.primaria,
  },
  textoChipMes: {
    fontSize: tipografia.micro,
    fontWeight: '700',
    color: cores.textoSecundario,
  },
  textoChipMesComItens: {
    color: cores.primariaEscura,
  },
  textoChipMesAtivo: {
    color: cores.textoClaro,
  },
  badgeQtdMes: {
    minWidth: 20,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: bordas.pilula,
    backgroundColor: cores.superficieQuente,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeQtdMesComItens: {
    backgroundColor: cores.hortela,
  },
  badgeQtdMesAtivo: {
    backgroundColor: cores.amareloOferta,
  },
  textoBadgeQtdMes: {
    fontSize: 10,
    fontWeight: '800',
    color: cores.textoSecundario,
    fontVariant: ['tabular-nums'],
  },
  textoBadgeQtdMesComItens: {
    color: cores.primariaEscura,
  },
  textoBadgeQtdMesAtivo: {
    color: cores.verdeNoite,
  },
  gradeResumo: {
    flexDirection: 'row',
    gap: espacamentos.sm,
  },
  cartaoMetrica: {
    flex: 1,
    backgroundColor: cores.fundo,
    borderRadius: bordas.media,
    borderWidth: 1,
    borderColor: cores.bordaSuave,
    paddingHorizontal: espacamentos.md,
    paddingVertical: espacamentos.sm,
  },
  rotuloMetrica: {
    fontSize: 10,
    fontWeight: '700',
    color: cores.textoSecundario,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  valorMetrica: {
    fontSize: tipografia.subtitulo,
    ...estilosTipografia.preco,
    color: cores.texto,
    marginTop: 2,
  },
  valorMetricaDestaque: {
    fontSize: tipografia.subtitulo,
    ...estilosTipografia.preco,
    color: cores.primaria,
    marginTop: 2,
  },
  subMetrica: {
    fontSize: 11,
    color: cores.textoSecundario,
    marginTop: 1,
  },
  caixaBusca: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: cores.fundo,
    borderRadius: bordas.media,
    borderWidth: 1,
    borderColor: cores.borda,
    paddingHorizontal: espacamentos.md,
    minHeight: 40,
    gap: espacamentos.sm,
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
  listaVazia: {
    flex: 1,
    padding: espacamentos.lg,
  },
  listaVaziaInterna: {
    flexGrow: 1,
    padding: espacamentos.lg,
  },
  listaContainer: {
    flex: 1,
    margin: espacamentos.md,
    backgroundColor: cores.superficie,
    borderRadius: bordas.grande,
    borderWidth: 1,
    borderColor: cores.borda,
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
  itemLista: {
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
  nomeItem: {
    flex: 1,
    fontSize: tipografia.corpo,
    fontWeight: '600',
    color: cores.texto,
  },
  valorItem: {
    fontSize: tipografia.corpo,
    ...estilosTipografia.preco,
    color: cores.primaria,
  },
  botaoPressionado: {
    opacity: 0.75,
  },
});
