/**
 * Arquivo: src/screens/MercadosScreen.js
 * Papel na arquitetura: Aba de Mercados (Natal/RN) com visualização limpa em lista
 * exibindo nome e bairro, filtro por bairro, busca rápida e navegação ao toque para
 * a tela de DetalheMercado (com informações completas, rota no mapa e edição).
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
import { ChipFiltro } from '../components/ChipFiltro';
import { EsqueletoCarregando } from '../components/EsqueletoCarregando';
import { EstadoVazio } from '../components/EstadoVazio';
import { useCompras } from '../context/ComprasContext';
import { AVISO_DADOS_EXEMPLO } from '../data/mercadosNatal';
import { ICONES_DOMINIO } from '../navigation/icones';
import {
  bordas,
  cores,
  espacamentos,
  TAMANHO_MINIMO_TOQUE,
  tipografia,
} from '../theme';

export function MercadosScreen({ navigation }) {
  const {
    mercados,
    mercadosVemDaNuvem,
    carregando,
    erroPersistencia,
    sincronizando,
    sincronizarComNuvem,
  } = useCompras();
  const [bairroSelecionado, setBairroSelecionado] = useState('Todos');
  const [busca, setBusca] = useState('');

  // Deriva os chips de bairro dinamicamente — novos bairros ou edições aparecem automaticamente.
  const bairrosDisponiveis = useMemo(
    () => [
      'Todos',
      ...Array.from(new Set(mercados.map((mercado) => mercado.bairro).filter(Boolean))).sort(
        (a, b) => a.localeCompare(b, 'pt-BR')
      ),
    ],
    [mercados]
  );

  // CONCEITO: useMemo — recalcula a filtragem apenas quando o bairro, a busca ou a lista mudar.
  const mercadosFiltrados = useMemo(() => {
    const porBairro =
      bairroSelecionado === 'Todos'
        ? mercados
        : mercados.filter((mercado) => mercado.bairro === bairroSelecionado);

    const termo = busca.trim().toLowerCase();
    if (!termo) {
      return porBairro;
    }

    return porBairro.filter(
      (mercado) =>
        (mercado.nome || '').toLowerCase().includes(termo) ||
        (mercado.bairro || '').toLowerCase().includes(termo) ||
        (mercado.rede || '').toLowerCase().includes(termo)
    );
  }, [bairroSelecionado, busca, mercados]);

  function abrirDetalheMercado(mercado) {
    navigation.navigate('DetalheMercado', { mercadoId: mercado.id });
  }

  if (carregando && mercados.length === 0) {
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

      <View
        style={[
          styles.bannerExemplo,
          mercadosVemDaNuvem && styles.bannerNuvem,
        ]}
      >
        <Ionicons
          name={mercadosVemDaNuvem ? ICONES_DOMINIO.nuvemConectado : ICONES_DOMINIO.informacao}
          size={18}
          color={mercadosVemDaNuvem ? cores.sucesso : cores.destaque}
        />
        <Text style={styles.textoBannerExemplo}>
          {mercadosVemDaNuvem
            ? 'Mercados de Natal/RN sincronizados · Toque em um mercado para ver detalhes e editar.'
            : AVISO_DADOS_EXEMPLO}
        </Text>
      </View>

      <View style={styles.containerFiltros}>
        <View style={styles.caixaBusca}>
          <Ionicons name={ICONES_DOMINIO.busca} size={17} color={cores.textoSecundario} />
          <TextInput
            value={busca}
            onChangeText={setBusca}
            placeholder="Buscar mercado por nome ou bairro..."
            placeholderTextColor={cores.inativo}
            returnKeyType="search"
            accessibilityLabel="Buscar mercado por nome ou bairro"
            style={styles.inputBusca}
          />
          {busca.length > 0 ? (
            <Pressable
              onPress={() => setBusca('')}
              accessibilityRole="button"
              accessibilityLabel="Limpar busca de mercados"
              style={styles.botaoLimparBusca}
            >
              <Ionicons name={ICONES_DOMINIO.fecharCirculo} size={18} color={cores.inativo} />
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.listaChips}
        >
          {bairrosDisponiveis.map((bairro) => {
            const ativo = bairro === bairroSelecionado;
            return (
              <ChipFiltro
                key={bairro}
                rotulo={bairro}
                ativo={ativo}
                aoPressionar={() => setBairroSelecionado(bairro)}
                accessibilityLabel={`Filtrar mercados pelo bairro ${bairro}`}
              />
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.cabecalhoLista}>
        <Text style={styles.tituloColuna}>Mercado ({mercadosFiltrados.length})</Text>
        <Text style={styles.subtituloColuna}>Bairro</Text>
      </View>

      {/* CONCEITO: FlatList em lista compacta (nome + bairro) com navegação para detalhes/edição. */}
      <FlatList
        data={mercadosFiltrados}
        keyExtractor={(item) => item.id}
        refreshing={sincronizando}
        onRefresh={sincronizarComNuvem}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={
          mercadosFiltrados.length === 0 ? styles.listaVazia : styles.conteudoLista
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => abrirDetalheMercado(item)}
            accessibilityRole="button"
            accessibilityLabel={`Abrir detalhes de ${item.nome}, bairro ${item.bairro}`}
            style={({ pressed }) => [
              styles.linhaLista,
              pressed && styles.linhaPressionada,
            ]}
          >
            <View style={styles.iconeLinha}>
              <Ionicons name={ICONES_DOMINIO.mercadosContorno} size={18} color={cores.primaria} />
            </View>

            <View style={styles.blocoNomeLinha}>
              <Text style={styles.nomeLinha} numberOfLines={2}>
                {item.nome}
              </Text>
            </View>

            <View style={styles.blocoBairroLinha}>
              <View style={styles.seloBairro}>
                <Text style={styles.textoBairro} numberOfLines={1}>
                  {item.bairro}
                </Text>
              </View>
              <Ionicons name={ICONES_DOMINIO.avancar} size={18} color={cores.inativo} />
            </View>
          </Pressable>
        )}
        ListEmptyComponent={
          <EstadoVazio
            icone={ICONES_DOMINIO.mercadosContorno}
            titulo="Nenhum mercado encontrado"
            mensagem="Altere a busca ou selecione outro bairro para ver a lista de mercados."
            textoBotao="Mostrar todos"
            aoPressionarBotao={() => {
              setBairroSelecionado('Todos');
              setBusca('');
            }}
          />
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
  bannerErro: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacamentos.xs + 2,
    marginHorizontal: espacamentos.lg,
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
  bannerExemplo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacamentos.sm,
    backgroundColor: cores.destaqueClaro,
    paddingHorizontal: espacamentos.lg,
    paddingVertical: espacamentos.sm,
  },
  bannerNuvem: {
    backgroundColor: cores.sucessoClaro,
  },
  textoBannerExemplo: {
    flex: 1,
    fontSize: tipografia.micro,
    color: cores.texto,
    fontWeight: '600',
  },
  containerFiltros: {
    backgroundColor: cores.superficie,
    borderBottomWidth: 1,
    borderBottomColor: cores.borda,
    paddingTop: espacamentos.sm,
  },
  caixaBusca: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: cores.fundo,
    borderRadius: bordas.media,
    borderWidth: 1,
    borderColor: cores.borda,
    marginHorizontal: espacamentos.lg,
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
  listaChips: {
    paddingHorizontal: espacamentos.lg,
    paddingVertical: espacamentos.sm,
    gap: espacamentos.sm,
  },
  chip: {
    minHeight: 38,
    paddingHorizontal: espacamentos.md,
    borderRadius: bordas.pilula,
    backgroundColor: cores.fundo,
    borderWidth: 1,
    borderColor: cores.borda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipAtivo: {
    backgroundColor: cores.primaria,
    borderColor: cores.primaria,
  },
  textoChip: {
    fontSize: tipografia.pequeno,
    fontWeight: '600',
    color: cores.texto,
  },
  textoChipAtivo: {
    color: cores.textoClaro,
  },
  cabecalhoLista: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: espacamentos.lg,
    paddingTop: espacamentos.md,
    paddingBottom: espacamentos.xs,
  },
  tituloColuna: {
    fontSize: tipografia.micro,
    fontWeight: '700',
    color: cores.textoSecundario,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  subtituloColuna: {
    fontSize: tipografia.micro,
    fontWeight: '700',
    color: cores.textoSecundario,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginRight: 22,
  },
  conteudoLista: {
    paddingHorizontal: espacamentos.lg,
    paddingTop: espacamentos.xs,
    paddingBottom: espacamentos.xl,
  },
  listaVazia: {
    flexGrow: 1,
    padding: espacamentos.lg,
  },
  linhaLista: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: Math.max(TAMANHO_MINIMO_TOQUE, 56),
    backgroundColor: cores.superficie,
    borderRadius: bordas.media,
    paddingHorizontal: espacamentos.md,
    paddingVertical: espacamentos.sm,
    marginBottom: espacamentos.xs,
    borderWidth: 1,
    borderColor: cores.borda,
    gap: espacamentos.sm,
  },
  linhaPressionada: {
    backgroundColor: cores.primariaClara,
  },
  iconeLinha: {
    width: 34,
    height: 34,
    borderRadius: bordas.pequena,
    backgroundColor: cores.primariaClara,
    alignItems: 'center',
    justifyContent: 'center',
  },
  blocoNomeLinha: {
    flex: 1,
  },
  nomeLinha: {
    fontSize: tipografia.pequeno,
    fontWeight: '700',
    color: cores.texto,
  },
  blocoBairroLinha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '42%',
  },
  seloBairro: {
    backgroundColor: cores.primariaClara,
    paddingHorizontal: espacamentos.sm,
    paddingVertical: 4,
    borderRadius: bordas.pilula,
    flexShrink: 1,
  },
  textoBairro: {
    fontSize: tipografia.micro,
    fontWeight: '700',
    color: cores.primariaEscura,
  },
});
