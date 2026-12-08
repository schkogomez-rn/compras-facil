/**
 * Arquivo: src/screens/CompararScreen.js
 * Papel na arquitetura: Tela inicial (aba Comparar). Exibe status da nuvem, atalho para
 * reconhecimento de produto pela câmera, resumo de gastos do mês/ano e feed de notificações
 * comparativas de alterações de valores a cada mês (alta ou queda no gasto mensal e nos
 * preços dos produtos), com botão para limpar as notificações de comparação.
 * Conceitos demonstrados: Consumo de Contexto (useCompras), filtragem com useMemo,
 * FlatList com cabeçalho, navegação com parâmetros serializáveis e pull-to-refresh.
 */

import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EstadoVazio } from '../components/EstadoVazio';
import { ResumoOrcamento } from '../components/ResumoOrcamento';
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
import { calcularVariacaoProduto } from '../utils/alertasOrcamento';
import { hojeISO } from '../utils/preco';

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

  const totalProdutosEmAlta = useMemo(() => {
    let contagem = 0;
    for (const grupo of produtosAgrupados) {
      const variacao = calcularVariacaoProduto(grupo);
      if (variacao && variacao.tipo === 'alta') {
        contagem += 1;
      }
    }
    return contagem;
  }, [produtosAgrupados]);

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

  function abrirNotificacao(notificacao) {
    if (notificacao.categoria === 'produto' && notificacao.chaveProduto) {
      navigation.navigate('DetalheProduto', {
        chaveProduto: notificacao.chaveProduto,
        prefixoMes: notificacao.mesAtual || null,
      });
      return;
    }

    navigation.navigate('Historico');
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

  if (carregando) {
    return (
      <SafeAreaView style={styles.centralizado} edges={['left', 'right']}>
        <ActivityIndicator size="large" color={cores.primaria} />
        <Text style={styles.textoCarregando}>Carregando suas compras...</Text>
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
          <Ionicons name="refresh-outline" size={15} color={cores.primaria} />
        ) : null}
      </Pressable>

      <Pressable
        onPress={() => navigation.navigate('LeitorCodigo', { modoInicial: 'produto' })}
        accessibilityRole="button"
        accessibilityLabel="Reconhecer produto em destaque pela câmera para comparar preços"
        style={({ pressed }) => [
          styles.botaoCameraRapida,
          pressed && styles.barraPressionada,
        ]}
      >
        <View style={styles.iconeCameraRapida}>
          <Ionicons name="scan-outline" size={22} color={cores.verdeNoite} />
        </View>
        <View style={styles.blocoTextoCameraRapida}>
          <Text style={styles.tituloCameraRapida}>Reconhecer produto pela câmera</Text>
          <Text style={styles.subtituloCameraRapida}>
            Destaque a embalagem ou leia o código e pague menos
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={cores.amareloOferta} />
      </Pressable>

      <ResumoOrcamento
        compras={compras}
        totalProdutosEmAlta={totalProdutosEmAlta}
        mesReferenciaISO={dataAtualISO}
        anoReferencia={anoAtual}
      />

      {/* Cabeçalho da área de notificações comparativas mensais com botão de limpar */}
      <View style={styles.blocoCabecalhoNotificacoes}>
        <View style={styles.linhaTituloNotificacoes}>
          <View style={styles.tituloComBadge}>
            <Ionicons name="notifications-outline" size={18} color={cores.primaria} />
            <Text style={styles.tituloSecaoNotificacoes}>
              Alterações de valores
            </Text>
            {notificacoesComparacao.length > 0 ? (
              <View style={styles.badgeContador}>
                <Text style={styles.textoBadgeContador}>
                  {notificacoesComparacao.length}
                </Text>
              </View>
            ) : null}
          </View>

          {notificacoesComparacao.length > 0 ? (
            <Pressable
              onPress={limparNotificacoesComparacao}
              accessibilityRole="button"
              accessibilityLabel="Limpar todas as notificações comparativas de valores"
              style={({ pressed }) => [
                styles.botaoLimparNotificacoes,
                pressed && styles.barraPressionada,
              ]}
            >
              <Ionicons name="trash-outline" size={14} color={cores.erro} />
              <Text style={styles.textoBotaoLimpar}>Limpar</Text>
            </Pressable>
          ) : null}
        </View>

        <Text style={styles.subtituloSecaoNotificacoes}>
          Notificações comparativas a cada mês (altas e quedas de preços)
        </Text>

        {notificacoesComparacao.length > 0 ? (
          <View style={styles.linhaFiltros}>
            <Pressable
              onPress={() => setFiltroTipo('todas')}
              accessibilityRole="button"
              accessibilityState={{ selected: filtroTipo === 'todas' }}
              style={[styles.chipFiltro, filtroTipo === 'todas' && styles.chipFiltroAtivo]}
            >
              <Text
                style={[
                  styles.textoChipFiltro,
                  filtroTipo === 'todas' && styles.textoChipFiltroAtivo,
                ]}
              >
                Todas ({notificacoesComparacao.length})
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setFiltroTipo('alta')}
              accessibilityRole="button"
              accessibilityState={{ selected: filtroTipo === 'alta' }}
              style={[
                styles.chipFiltro,
                filtroTipo === 'alta' && styles.chipFiltroAltaAtivo,
              ]}
            >
              <Ionicons
                name="trending-up"
                size={13}
                color={filtroTipo === 'alta' ? cores.textoClaro : cores.erro}
              />
              <Text
                style={[
                  styles.textoChipFiltro,
                  filtroTipo === 'alta' && styles.textoChipFiltroAtivo,
                ]}
              >
                Altas ({totalAltas})
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setFiltroTipo('queda')}
              accessibilityRole="button"
              accessibilityState={{ selected: filtroTipo === 'queda' }}
              style={[
                styles.chipFiltro,
                filtroTipo === 'queda' && styles.chipFiltroQuedaAtivo,
              ]}
            >
              <Ionicons
                name="trending-down"
                size={13}
                color={filtroTipo === 'queda' ? cores.textoClaro : cores.sucesso}
              />
              <Text
                style={[
                  styles.textoChipFiltro,
                  filtroTipo === 'queda' && styles.textoChipFiltroAtivo,
                ]}
              >
                Quedas ({totalQuedas})
              </Text>
            </Pressable>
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
          const ehMensal = item.categoria === 'mensal';

          return (
            <Pressable
              onPress={() => abrirNotificacao(item)}
              accessibilityRole="button"
              accessibilityLabel={`${item.titulo}. ${item.descricao}`}
              style={({ pressed }) => [
                styles.cartaoNotificacao,
                ehAlta ? styles.cartaoAlta : styles.cartaoQueda,
                pressed && styles.barraPressionada,
              ]}
            >
              <View style={styles.topoNotificacao}>
                <View style={styles.linhaBadgesNotificacao}>
                  <View style={styles.seloMes}>
                    <Ionicons
                      name={ehMensal ? 'calendar-outline' : 'pricetag-outline'}
                      size={11}
                      color={cores.primariaEscura}
                    />
                    <Text style={styles.textoSeloMes}>
                      {ehMensal ? `Resumo · ${item.rotuloMes}` : item.rotuloMes}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.seloVariacao,
                      ehAlta ? styles.seloVariacaoAlta : styles.seloVariacaoQueda,
                    ]}
                  >
                    <Ionicons
                      name={ehAlta ? 'trending-up' : 'trending-down'}
                      size={12}
                      color={ehAlta ? cores.erro : cores.sucesso}
                    />
                    <Text
                      style={[
                        styles.textoSeloVariacao,
                        ehAlta ? styles.textoAlta : styles.textoQueda,
                      ]}
                    >
                      {ehAlta ? `+${Math.abs(item.percentual)}%` : `-${Math.abs(item.percentual)}%`}
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => dispensarNotificacaoComparacao(item.id)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`Dispensar notificação ${item.titulo}`}
                  style={({ pressed }) => [
                    styles.botaoDispensarItem,
                    pressed && styles.barraPressionada,
                  ]}
                >
                  <Ionicons name="close" size={16} color={cores.textoSecundario} />
                </Pressable>
              </View>

              <Text style={styles.tituloNotificacao}>{item.titulo}</Text>
              <Text style={styles.descricaoNotificacao}>{item.descricao}</Text>

              <View style={styles.rodapeComparativo}>
                <Text style={styles.comparativoValores}>
                  {item.valorAnteriorTexto} →{' '}
                  <Text style={ehAlta ? styles.textoAlta : styles.textoQueda}>
                    {item.valorAtualTexto}
                  </Text>
                </Text>

                <View style={styles.linkDetalhe}>
                  <Text style={styles.textoLinkDetalhe}>
                    {ehMensal ? 'Ver lista' : 'Ver produto'}
                  </Text>
                  <Ionicons name="chevron-forward" size={14} color={cores.primaria} />
                </View>
              </View>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          filtroTipo !== 'todas' && notificacoesComparacao.length > 0 ? (
            <View style={styles.caixaVazioCompacta}>
              <EstadoVazio
                icone="filter-outline"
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
                icone="checkmark-done-circle-outline"
                titulo="Notificações comparativas limpas"
                mensagem="Novas alterações de preços entre compras ou meses aparecerão aqui automaticamente."
                textoBotao="Mostrar notificações anteriores"
                aoPressionarBotao={restaurarNotificacoesComparacao}
              />
            </View>
          ) : (
            <View style={styles.caixaVazioCompacta}>
              <EstadoVazio
                icone="notifications-off-outline"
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
  botaoCameraRapida: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacamentos.md,
    backgroundColor: cores.primaria,
    borderRadius: bordas.grande,
    paddingHorizontal: espacamentos.md,
    paddingVertical: espacamentos.md,
    marginBottom: espacamentos.sm,
    minHeight: 64,
    ...sombras.flutuante,
  },
  iconeCameraRapida: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: cores.amareloOferta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  blocoTextoCameraRapida: {
    flex: 1,
  },
  tituloCameraRapida: {
    fontSize: tipografia.corpo,
    fontWeight: '800',
    letterSpacing: -0.2,
    color: cores.textoClaro,
  },
  subtituloCameraRapida: {
    fontSize: 12,
    color: cores.hortela,
    marginTop: 2,
    fontWeight: '500',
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
