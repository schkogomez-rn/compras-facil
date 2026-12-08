/**
 * Arquivo: src/screens/HistoricoScreen.js
 * Papel na arquitetura: Exibe o Histórico de Compras com seletor de ano/mês e contagem de itens
 * comprados na parte superior, listando produto e valor; os detalhes completos abrem na tela
 * DetalheProduto ao toque. Também recebe filtros de mês/ano por route.params (links contextuais).
 * Conceitos demonstrados: FlatList, filtro por período e busca com useMemo, navegação com
 * parâmetros serializáveis (prefixoMes), ícones centralizados e acessibilidade.
 */

import React, { useEffect, useMemo, useState } from 'react';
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
import { ChipFiltro } from '../components/ChipFiltro';
import { EsqueletoCarregando } from '../components/EsqueletoCarregando';
import { EstadoVazio } from '../components/EstadoVazio';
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
import { calcularResumoPorMesesDoAno } from '../utils/alertasOrcamento';
import {
  formatarDataBR,
  formatarReais,
  gerarChaveProduto,
  hojeISO,
} from '../utils/preco';

export function HistoricoScreen({ route, navigation }) {
  const {
    compras,
    produtosCadastrados,
    carregando,
    erroPersistencia,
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

  const prefixoMesParam = route?.params?.prefixoMes;
  const filtradoEmParam = route?.params?.filtradoEm;

  // CONCEITO: Link contextual — quando outra tela (ex.: Resumo mensal em Comparar) navega
  // para Histórico passando prefixoMes (AAAA-MM), aplicamos o filtro automaticamente.
  useEffect(() => {
    if (!prefixoMesParam || typeof prefixoMesParam !== 'string') {
      return;
    }
    const [anoTexto, mesTexto] = prefixoMesParam.split('-');
    const anoNumero = Number(anoTexto);
    if (Number.isInteger(anoNumero) && anoNumero > 2000) {
      setAnoSelecionado(anoNumero);
    }
    if (mesTexto && /^(0[1-9]|1[0-2])$/.test(mesTexto)) {
      setMesSelecionado(mesTexto);
    } else if (mesTexto === 'todos') {
      setMesSelecionado('todos');
    }
  }, [prefixoMesParam, filtradoEmParam]);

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

  if (carregando) {
    return (
      <SafeAreaView style={styles.container} edges={['left', 'right']}>
        <EsqueletoCarregando quantidade={5} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      {erroPersistencia ? (
        <View style={styles.bannerErro}>
          <Ionicons name={ICONES_DOMINIO.alertaCirculo} size={16} color={cores.erro} />
          <Text style={styles.textoErro}>{erroPersistencia}</Text>
        </View>
      ) : null}

      <View style={styles.cabecalhoFiltros}>
        {/* Seletor de ano */}
        <View style={styles.linhaTopoPeriodo}>
          <View style={styles.seletorAno}>
            <Pressable
              onPress={() => setAnoSelecionado((ano) => ano - 1)}
              accessibilityRole="button"
              accessibilityLabel={`Ano anterior (${anoSelecionado - 1})`}
              style={({ pressed }) => [styles.botaoAno, pressed && styles.botaoPressionado]}
            >
              <Ionicons name={ICONES_DOMINIO.voltar} size={17} color={cores.primaria} />
            </Pressable>

            <Text style={styles.textoAno}>{anoSelecionado}</Text>

            <Pressable
              onPress={() => setAnoSelecionado((ano) => ano + 1)}
              accessibilityRole="button"
              accessibilityLabel={`Próximo ano (${anoSelecionado + 1})`}
              style={({ pressed }) => [styles.botaoAno, pressed && styles.botaoPressionado]}
            >
              <Ionicons name={ICONES_DOMINIO.avancar} size={17} color={cores.primaria} />
            </Pressable>
          </View>

          <Text style={styles.dicaMes}>Selecione o mês</Text>
        </View>

        {/* Seletor horizontal de cada mês */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.listaMesesScroll}
        >
          <ChipFiltro
            rotulo="Todos"
            ativo={mesSelecionado === 'todos'}
            aoPressionar={() => setMesSelecionado('todos')}
            accessibilityLabel={`Selecionar todos os meses de ${anoSelecionado}`}
          />

          {resumoMeses.map((mes) => {
            const ativo = mesSelecionado === mes.mesNumero;
            const temItens = mes.quantidadeCompras > 0;

            return (
              <ChipFiltro
                key={mes.prefixoMes}
                rotulo={mes.nomeCurto}
                ativo={ativo}
                destaqueSuave={temItens}
                aoPressionar={() => setMesSelecionado(mes.mesNumero)}
                accessibilityLabel={`Selecionar ${mes.nomeCompleto} de ${mes.ano}`}
              />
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
            <Ionicons name={ICONES_DOMINIO.busca} size={17} color={cores.textoSecundario} />
            <TextInput
              value={busca}
              onChangeText={setBusca}
              placeholder={`Buscar no histórico de ${rotuloPeriodo}...`}
              placeholderTextColor={cores.inativo}
              returnKeyType="search"
              accessibilityLabel="Buscar no histórico de compras"
              style={styles.inputBusca}
            />
            {busca.length > 0 ? (
              <Pressable
                onPress={() => setBusca('')}
                accessibilityRole="button"
                accessibilityLabel="Limpar busca do histórico de compras"
                style={styles.botaoLimparBusca}
              >
                <Ionicons name={ICONES_DOMINIO.fecharCirculo} size={18} color={cores.inativo} />
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>

      {compras.length === 0 ? (
        <View style={styles.listaVazia}>
          <EstadoVazio
            icone={ICONES_DOMINIO.historicoContorno}
            titulo="Seu histórico de compras está vazio"
            mensagem="Todas as compras cadastradas aparecerão aqui em ordem da mais recente para a mais antiga."
            textoBotao="Registrar compra"
            aoPressionarBotao={() => navigation.navigate('Registrar')}
          />
        </View>
      ) : comprasDoPeriodo.length === 0 ? (
        <View style={styles.listaVazia}>
          <EstadoVazio
            icone={ICONES_DOMINIO.calendario}
            titulo={`Sem compras em ${rotuloPeriodo}`}
            mensagem="Nenhum item foi comprado neste período. Escolha outro mês acima ou registre uma nova compra."
            textoBotao={mesSelecionado !== 'todos' ? 'Ver todos os meses' : 'Registrar compra'}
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
                icone={ICONES_DOMINIO.busca}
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
  bannerErro: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacamentos.xs + 2,
    marginHorizontal: espacamentos.md,
    marginTop: espacamentos.sm,
    padding: espacamentos.sm,
    backgroundColor: cores.erroClaro,
    borderWidth: 1,
    borderColor: cores.erroBorda,
    borderRadius: bordas.media,
  },
  textoErro: {
    flex: 1,
    fontSize: tipografia.micro,
    fontWeight: '700',
    color: cores.erroEscuro,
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
  dicaMes: {
    fontSize: tipografia.micro,
    fontWeight: '700',
    color: cores.textoSecundario,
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
