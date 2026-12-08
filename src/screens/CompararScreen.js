/**
 * Arquivo: src/screens/CompararScreen.js
 * Papel na arquitetura: Tela inicial (aba Comparar). Exibe status da nuvem, atalho para
 * reconhecimento de produto pela câmera, resumo de gastos do mês/ano e feed de notificações
 * comparativas de alterações de valores a cada mês (alta ou queda no gasto mensal e nos
 * preços dos produtos), com botão para limpar as notificações de comparação.
 * Conceitos demonstrados: Consumo de Contexto (useCompras), filtragem com useMemo,
 * FlatList com cabeçalho, navegação com parâmetros serializáveis e pull-to-refresh.
 */

import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CabecalhoSecao } from '../components/CabecalhoSecao';
import { CartaoResumo } from '../components/CartaoResumo';
import { ChipFiltro } from '../components/ChipFiltro';
import { EsqueletoCarregando } from '../components/EsqueletoCarregando';
import { EstadoVazio } from '../components/EstadoVazio';
import { GraficoBarras } from '../components/GraficoBarras';
import { PainelInsights } from '../components/PainelInsights';
import { ResumoOrcamento } from '../components/ResumoOrcamento';
import { Selo } from '../components/Selo';
import { useCompras } from '../context/ComprasContext';
import { ICONES_DOMINIO } from '../navigation/icones';
import {
  bordas,
  cores,
  espacamentos,
  estilosTipografia,
  sombras,
  status,
  TAMANHO_MINIMO_TOQUE,
  tipografia,
} from '../theme';
import {
  calcularMetricasPainel,
  construirSerieGastosMensais,
  gerarInsightsEmLinguagemClara,
  gerarRelatorioMensalTexto,
} from '../utils/analises';
import { feedbackSucesso, toqueLeve } from '../utils/haptics';
import { formatarReais, hojeISO } from '../utils/preco';

export function CompararScreen({ navigation }) {
  const {
    compras,
    produtosAgrupados,
    notificacoesComparacao,
    totalNotificacoesComparacaoGeradas,
    limparNotificacoesComparacao,
    dispensarNotificacaoComparacao,
    restaurarNotificacoesComparacao,
    carregando,
    sincronizando,
    statusNuvem,
    mensagemNuvem,
    sincronizarComNuvem,
    erroPersistencia,
  } = useCompras();

  const [filtroTipo, setFiltroTipo] = useState('todas'); // 'todas' | 'alta' | 'queda'
  const dataAtualISO = hojeISO();
  const anoAtual = Number(dataAtualISO.slice(0, 4)) || new Date().getFullYear();
  const [anoGrafico, setAnoGrafico] = useState(anoAtual);

  // CONCEITO: useMemo com funções puras de src/utils/analises.js — mantém cálculos
  // financeiros e séries de gráfico desacoplados da renderização.
  const metricasPainel = useMemo(
    () => calcularMetricasPainel(compras, produtosAgrupados, dataAtualISO),
    [compras, dataAtualISO, produtosAgrupados]
  );

  const insights = useMemo(
    () => gerarInsightsEmLinguagemClara(compras, produtosAgrupados, dataAtualISO),
    [compras, dataAtualISO, produtosAgrupados]
  );

  const serieGastosMensais = useMemo(
    () => construirSerieGastosMensais(compras, anoGrafico),
    [anoGrafico, compras]
  );

  const totalProdutosEmAlta = metricasPainel.produtosEmAlta;

  const totalAltas = useMemo(
    () => notificacoesComparacao.filter((item) => item.direcao === 'alta').length,
    [notificacoesComparacao]
  );

  const totalQuedas = useMemo(
    () => notificacoesComparacao.filter((item) => item.direcao === 'queda').length,
    [notificacoesComparacao]
  );

  const notificacoesFiltradas = useMemo(() => {
    if (filtroTipo === 'todas') {
      return notificacoesComparacao;
    }
    return notificacoesComparacao.filter((item) => item.direcao === filtroTipo);
  }, [filtroTipo, notificacoesComparacao]);

  const abrirHistoricoPorPeriodo = useCallback(
    (prefixoMes) => {
      toqueLeve();
      navigation.navigate('Historico', {
        prefixoMes,
        filtradoEm: Date.now(),
      });
    },
    [navigation]
  );

  const abrirInsight = useCallback(
    (insight) => {
      if (!insight?.acao?.tela) {
        return;
      }
      toqueLeve();
      navigation.navigate(insight.acao.tela, insight.acao.params || {});
    },
    [navigation]
  );

  const compartilharRelatorioMensal = useCallback(async () => {
    try {
      toqueLeve();
      const texto = gerarRelatorioMensalTexto(compras, produtosAgrupados, dataAtualISO);
      const resultado = await Share.share({
        title: `Relatório ${metricasPainel.rotuloMes} — Compras Fácil`,
        message: texto,
      });
      if (resultado.action === Share.sharedAction) {
        feedbackSucesso();
      }
    } catch {
      Alert.alert(
        'Não foi possível compartilhar',
        'Tente novamente em instantes para exportar o relatório mensal.'
      );
    }
  }, [compras, dataAtualISO, metricasPainel.rotuloMes, produtosAgrupados]);

  function abrirNotificacao(notificacao) {
    toqueLeve();
    if (notificacao.categoria === 'produto' && notificacao.chaveProduto) {
      navigation.navigate('DetalheProduto', {
        chaveProduto: notificacao.chaveProduto,
        prefixoMes: notificacao.mesAtual || null,
      });
      return;
    }

    navigation.navigate('Historico', {
      prefixoMes: notificacao.mesAtual || dataAtualISO.slice(0, 7),
      filtradoEm: Date.now(),
    });
  }

  const iconeNuvem =
    statusNuvem === 'conectado'
      ? ICONES_DOMINIO.nuvemConectado
      : ICONES_DOMINIO.nuvemOffline;

  const corIconeNuvem =
    statusNuvem === 'conectado'
      ? cores.sucesso
      : statusNuvem === 'sincronizando'
      ? cores.primaria
      : cores.erro;

  if (carregando) {
    return (
      <SafeAreaView style={styles.container} edges={['left', 'right']}>
        <EsqueletoCarregando quantidade={4} mostrarGradeResumo />
      </SafeAreaView>
    );
  }

  const cabecalhoLista = (
    <View style={styles.cabecalhoContainer}>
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
          <Ionicons name={ICONES_DOMINIO.atualizar} size={15} color={cores.primaria} />
        ) : null}
      </Pressable>

      <ResumoOrcamento
        compras={compras}
        totalProdutosEmAlta={totalProdutosEmAlta}
        mesReferenciaISO={dataAtualISO}
        anoReferencia={anoAtual}
        aoAbrirMes={abrirHistoricoPorPeriodo}
        aoAbrirAno={abrirHistoricoPorPeriodo}
      />

      {/* Grade de cartões analíticos do painel inicial */}
      <View style={styles.gradeAnalises}>
        <View style={styles.linhaAnalises}>
          <CartaoResumo
            titulo="Economia estimada"
            valor={formatarReais(metricasPainel.economiaEstimada)}
            detalhe={
              metricasPainel.comprasComDiferenca > 0
                ? 'Diferença vs. menor preço base'
                : 'Compare 2+ preços por produto'
            }
            icone={ICONES_DOMINIO.queda}
            variante="economia"
            estilo={styles.cartaoMetade}
          />
          <CartaoResumo
            titulo="Melhores preços"
            valor={String(metricasPainel.produtosComMelhorPreco)}
            detalhe={
              metricasPainel.produtosComparados > 0
                ? `${metricasPainel.produtosComparados} com histórico comparável`
                : 'Produtos monitorados'
            }
            icone={ICONES_DOMINIO.melhorPreco}
            variante="melhorPreco"
            aoPressionar={() => abrirHistoricoPorPeriodo(`${anoAtual}-todos`)}
            estilo={styles.cartaoMetade}
          />
        </View>

        <View style={styles.linhaAnalises}>
          <CartaoResumo
            titulo="Produtos em alta"
            valor={String(metricasPainel.produtosEmAlta)}
            detalhe={
              metricasPainel.produtosEmAlta > 0
                ? 'Toque para filtrar alertas'
                : 'Nenhuma alta recente'
            }
            icone={ICONES_DOMINIO.alta}
            variante={metricasPainel.produtosEmAlta > 0 ? 'alta' : 'neutro'}
            aoPressionar={
              totalAltas > 0
                ? () => {
                    toqueLeve();
                    setFiltroTipo('alta');
                  }
                : undefined
            }
            estilo={styles.cartaoMetade}
          />
          <CartaoResumo
            titulo="Relatório do mês"
            valor={metricasPainel.rotuloMes.split('/')[0].slice(0, 3) + '/' + String(anoAtual).slice(-2)}
            detalhe="Compartilhar resumo em texto"
            icone={ICONES_DOMINIO.compartilhar}
            variante="neutro"
            aoPressionar={compartilharRelatorioMensal}
            accessibilityLabel={`Compartilhar relatório mensal de ${metricasPainel.rotuloMes}`}
            estilo={styles.cartaoMetade}
          />
        </View>
      </View>

      <View style={styles.espacoBloco}>
        <PainelInsights insights={insights} aoPressionarInsight={abrirInsight} />
      </View>

      <View style={styles.espacoBloco}>
        <GraficoBarras
          ano={serieGastosMensais.ano}
          barras={serieGastosMensais.barras}
          maiorValor={serieGastosMensais.maiorValor}
          totalAno={serieGastosMensais.totalAno}
          prefixoMesAtual={metricasPainel.prefixoMes}
          aoMudarAno={setAnoGrafico}
          aoSelecionarMes={abrirHistoricoPorPeriodo}
        />
      </View>

      {/* Cabeçalho da área de notificações comparativas mensais com botão de limpar */}
      <View style={styles.blocoCabecalhoNotificacoes}>
        <CabecalhoSecao
          titulo="Alterações de valores"
          subtitulo="Notificações comparativas a cada mês (altas e quedas de preços)"
          icone={ICONES_DOMINIO.alertasContorno}
          contador={notificacoesComparacao.length}
          acaoDireita={
            notificacoesComparacao.length > 0 ? (
              <Pressable
                onPress={() => {
                  toqueLeve();
                  limparNotificacoesComparacao();
                }}
                accessibilityRole="button"
                accessibilityLabel="Limpar todas as notificações comparativas de valores"
                style={({ pressed }) => [
                  styles.botaoLimparNotificacoes,
                  pressed && styles.barraPressionada,
                ]}
              >
                <Ionicons name={ICONES_DOMINIO.excluir} size={14} color={status.alta.texto} />
                <Text style={styles.textoBotaoLimpar}>Limpar</Text>
              </Pressable>
            ) : null
          }
        />

        {notificacoesComparacao.length > 0 ? (
          <View style={styles.linhaFiltros}>
            <ChipFiltro
              rotulo={`Todas (${notificacoesComparacao.length})`}
              ativo={filtroTipo === 'todas'}
              aoPressionar={() => setFiltroTipo('todas')}
            />
            <ChipFiltro
              rotulo={`Altas (${totalAltas})`}
              ativo={filtroTipo === 'alta'}
              variante="alta"
              icone={ICONES_DOMINIO.alta}
              aoPressionar={() => setFiltroTipo('alta')}
            />
            <ChipFiltro
              rotulo={`Quedas (${totalQuedas})`}
              ativo={filtroTipo === 'queda'}
              variante="economia"
              icone={ICONES_DOMINIO.queda}
              aoPressionar={() => setFiltroTipo('queda')}
            />
          </View>
        ) : null}
      </View>
    </View>
  );

  const existemNotificacoesLimpas =
    notificacoesComparacao.length === 0 && totalNotificacoesComparacaoGeradas > 0;

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <FlatList
        data={notificacoesFiltradas}
        keyExtractor={(item) => item.id}
        refreshing={sincronizando}
        onRefresh={sincronizarComNuvem}
        ListHeaderComponent={cabecalhoLista}
        contentContainerStyle={styles.conteudoLista}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => {
          const ehAlta = item.direcao === 'alta';

          return (
            <Pressable
              onPress={() => abrirNotificacao(item)}
              accessibilityRole="button"
              accessibilityLabel={`${item.titulo}, preço ${ehAlta ? 'acima' : 'abaixo'} do anterior. Toque para ver detalhes.`}
              style={({ pressed }) => [
                styles.cartaoNotificacao,
                ehAlta ? styles.cartaoAlta : styles.cartaoQueda,
                pressed && styles.barraPressionada,
              ]}
            >
              <View style={styles.rodapeComparativo}>
                <Text
                  style={[styles.tituloNotificacao, { flex: 1, marginRight: espacamentos.sm }]}
                  numberOfLines={2}
                >
                  {item.titulo}
                </Text>

                <View style={styles.linkDetalhe}>
                  <Selo
                    texto={ehAlta ? 'Acima' : 'Abaixo'}
                    variante={ehAlta ? 'alta' : 'economia'}
                    icone={ehAlta ? ICONES_DOMINIO.alta : ICONES_DOMINIO.queda}
                  />

                  <Ionicons name={ICONES_DOMINIO.avancar} size={16} color={cores.inativo} />
                </View>
              </View>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          filtroTipo !== 'todas' && notificacoesComparacao.length > 0 ? (
            <View style={styles.caixaVazioCompacta}>
              <EstadoVazio
                icone={ICONES_DOMINIO.filtro}
                titulo={
                  filtroTipo === 'alta'
                    ? 'Nenhuma alta de preço notificada'
                    : 'Nenhuma queda de preço notificada'
                }
                mensagem="Limpe o filtro para visualizar todas as notificações comparativas."
                textoBotao="Mostrar todas"
                aoPressionarBotao={() => setFiltroTipo('todas')}
              />
            </View>
          ) : existemNotificacoesLimpas ? (
            <View style={styles.caixaVazioCompacta}>
              <EstadoVazio
                icone={ICONES_DOMINIO.confirmado}
                titulo="Notificações comparativas limpas"
                mensagem="Novas alterações de preços entre compras ou meses aparecerão aqui automaticamente."
                textoBotao="Mostrar notificações anteriores"
                aoPressionarBotao={restaurarNotificacoesComparacao}
              />
            </View>
          ) : (
            <View style={styles.caixaVazioCompacta}>
              <EstadoVazio
                icone={ICONES_DOMINIO.alertasVazio}
                titulo="Nenhuma alteração de valor ainda"
                mensagem="Registre novas compras de produtos ou em meses diferentes para receber notificações comparativas de altas e quedas de preços."
                textoBotao="Registrar compra"
                aoPressionarBotao={() => navigation.navigate('Registrar')}
              />
            </View>
          )
        }
      />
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
  conteudoLista: {
    paddingHorizontal: espacamentos.md,
    paddingTop: espacamentos.sm,
    paddingBottom: espacamentos.xl,
  },
  cabecalhoContainer: {
    marginBottom: espacamentos.xs,
  },
  gradeAnalises: {
    gap: espacamentos.sm,
    marginBottom: espacamentos.sm,
  },
  linhaAnalises: {
    flexDirection: 'row',
    gap: espacamentos.sm,
  },
  cartaoMetade: {
    flex: 1,
  },
  espacoBloco: {
    marginBottom: espacamentos.sm,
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
    borderColor: cores.sucessoBorda,
  },
  pilulaNuvemErro: {
    backgroundColor: cores.erroClaro,
    borderColor: cores.erroBorda,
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
  blocoCabecalhoNotificacoes: {
    backgroundColor: cores.superficie,
    borderRadius: bordas.grande,
    borderWidth: 1,
    borderColor: cores.borda,
    padding: espacamentos.md,
    marginBottom: espacamentos.sm,
    gap: espacamentos.xs,
    ...sombras.cartao,
  },
  linhaTituloNotificacoes: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espacamentos.sm,
  },
  tituloComBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  tituloSecaoNotificacoes: {
    fontSize: tipografia.corpo,
    fontWeight: '800',
    color: cores.texto,
  },
  badgeContador: {
    minWidth: 22,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: bordas.pilula,
    backgroundColor: cores.primaria,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoBadgeContador: {
    fontSize: 11,
    fontWeight: '800',
    color: cores.textoClaro,
  },
  subtituloSecaoNotificacoes: {
    fontSize: tipografia.micro,
    color: cores.textoSecundario,
  },
  botaoLimparNotificacoes: {
    minHeight: 34,
    paddingHorizontal: espacamentos.sm,
    borderRadius: bordas.pilula,
    backgroundColor: cores.erroClaro,
    borderWidth: 1,
    borderColor: cores.erroBorda,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  textoBotaoLimpar: {
    fontSize: tipografia.micro,
    fontWeight: '700',
    color: cores.erro,
  },
  linhaFiltros: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: espacamentos.xs,
    marginTop: espacamentos.xs,
  },
  chipFiltro: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: espacamentos.sm,
    paddingVertical: 5,
    borderRadius: bordas.pilula,
    backgroundColor: cores.fundo,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  chipFiltroAtivo: {
    backgroundColor: cores.primaria,
    borderColor: cores.primaria,
  },
  chipFiltroAltaAtivo: {
    backgroundColor: cores.erro,
    borderColor: cores.erro,
  },
  chipFiltroQuedaAtivo: {
    backgroundColor: cores.sucesso,
    borderColor: cores.sucesso,
  },
  textoChipFiltro: {
    fontSize: tipografia.micro,
    fontWeight: '700',
    color: cores.textoSecundario,
  },
  textoChipFiltroAtivo: {
    color: cores.textoClaro,
  },
  cartaoNotificacao: {
    backgroundColor: cores.superficie,
    borderRadius: bordas.grande,
    borderWidth: 1,
    borderLeftWidth: 4,
    borderColor: cores.borda,
    padding: espacamentos.md,
    marginBottom: espacamentos.sm,
    gap: 6,
    ...sombras.cartao,
  },
  cartaoAlta: {
    borderLeftColor: cores.erro,
  },
  cartaoQueda: {
    borderLeftColor: cores.amareloOferta,
  },
  topoNotificacao: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espacamentos.xs,
  },
  linhaBadgesNotificacao: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  seloMes: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: cores.hortela,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: bordas.pilula,
  },
  textoSeloMes: {
    fontSize: 11,
    fontWeight: '800',
    color: cores.primariaEscura,
  },
  seloVariacao: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: bordas.pilula,
  },
  seloVariacaoAlta: {
    backgroundColor: cores.erroClaro,
  },
  seloVariacaoQueda: {
    backgroundColor: cores.amareloOfertaClaro,
  },
  textoSeloVariacao: {
    fontSize: 11,
    fontWeight: '800',
  },
  textoAlta: {
    color: cores.erro,
    fontWeight: '800',
  },
  textoQueda: {
    color: cores.sucesso,
    fontWeight: '800',
  },
  botaoDispensarItem: {
    minWidth: 28,
    minHeight: 28,
    borderRadius: bordas.pilula,
    backgroundColor: cores.fundo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tituloNotificacao: {
    fontSize: tipografia.corpo,
    fontWeight: '800',
    color: cores.texto,
  },
  descricaoNotificacao: {
    fontSize: tipografia.pequeno,
    color: cores.textoSecundario,
    lineHeight: 19,
  },
  rodapeComparativo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espacamentos.sm,
    marginTop: 2,
    paddingTop: espacamentos.xs,
    borderTopWidth: 1,
    borderTopColor: cores.bordaSuave,
  },
  comparativoValores: {
    fontSize: tipografia.micro,
    ...estilosTipografia.preco,
    color: cores.texto,
    flex: 1,
  },
  linkDetalhe: {
    minHeight: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  textoLinkDetalhe: {
    fontSize: tipografia.micro,
    fontWeight: '700',
    color: cores.primaria,
  },
  caixaVazioCompacta: {
    backgroundColor: cores.superficie,
    borderRadius: bordas.grande,
    borderWidth: 1,
    borderColor: cores.bordaSuave,
    padding: espacamentos.md,
    ...sombras.cartao,
  },
});
