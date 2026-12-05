/**
 * Arquivo: src/screens/MercadosScreen.js
 * Papel na arquitetura: Aba da Sprint 2 que lista supermercados de Natal/RN (carregados
 * do Supabase quando configurado ou dos dados locais de exemplo), permite filtrar por
 * bairro e abrir a rota no aplicativo de mapas com Linking.openURL.
 * Conceitos demonstrados: FlatList com pull-to-refresh, filtro dinâmico com useMemo,
 * Linking.openURL multiplataforma (Platform.OS) e ListEmptyComponent com EstadoVazio.
 */

import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EstadoVazio } from '../components/EstadoVazio';
import { useCompras } from '../context/ComprasContext';
import { AVISO_DADOS_EXEMPLO } from '../data/mercadosNatal';
import { bordas, cores, espacamentos, TAMANHO_MINIMO_TOQUE, tipografia } from '../theme';

export function MercadosScreen({ navigation }) {
  const { mercados, mercadosVemDaNuvem, sincronizando, sincronizarComNuvem } = useCompras();
  const [bairroSelecionado, setBairroSelecionado] = useState('Todos');

  // Deriva os chips de bairro dinamicamente — novos bairros cadastrados no Supabase aparecem sozinhos.
  const bairrosDisponiveis = useMemo(
    () => ['Todos', ...Array.from(new Set(mercados.map((mercado) => mercado.bairro)))],
    [mercados]
  );

  // CONCEITO: useMemo — recalcula a filtragem apenas quando o bairro ou a lista de mercados muda.
  const mercadosFiltrados = useMemo(() => {
    if (bairroSelecionado === 'Todos') {
      return mercados;
    }
    return mercados.filter((mercado) => mercado.bairro === bairroSelecionado);
  }, [bairroSelecionado, mercados]);

  async function abrirComoChegar(mercado) {
    const buscaCodificada = encodeURIComponent(`${mercado.nome}, ${mercado.endereco}`);

    // CONCEITO: Compatibilidade Android e iOS com Platform.OS — usa Apple Maps no iOS
    // e Google Maps no Android, com fallback seguro para navegador.
    const urlMapa = Platform.select({
      ios: `maps:0,0?q=${buscaCodificada}@${mercado.latitude},${mercado.longitude}`,
      android: `geo:${mercado.latitude},${mercado.longitude}?q=${buscaCodificada}`,
      default: `https://www.google.com/maps/search/?api=1&query=${buscaCodificada}`,
    });

    const urlWebFallback = `https://www.google.com/maps/search/?api=1&query=${buscaCodificada}`;

    try {
      const podeAbrirNativo = await Linking.canOpenURL(urlMapa);
      await Linking.openURL(podeAbrirNativo ? urlMapa : urlWebFallback);
    } catch (erro) {
      Alert.alert(
        'Não foi possível abrir o mapa',
        'Verifique se há um aplicativo de mapas ou navegador instalado no aparelho.'
      );
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <View
        style={[
          styles.bannerExemplo,
          mercadosVemDaNuvem && styles.bannerNuvem,
        ]}
      >
        <Ionicons
          name={mercadosVemDaNuvem ? 'cloud-done-outline' : 'information-circle-outline'}
          size={18}
          color={mercadosVemDaNuvem ? cores.sucesso : cores.destaque}
        />
        <Text style={styles.textoBannerExemplo}>
          {mercadosVemDaNuvem
            ? 'Mercados da Zona Oeste de Natal/RN sincronizados com o Supabase (puxe para atualizar).'
            : AVISO_DADOS_EXEMPLO}
        </Text>
      </View>

      <View style={styles.containerFiltros}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.listaChips}
        >
          {bairrosDisponiveis.map((bairro) => {
            const ativo = bairro === bairroSelecionado;
            return (
              <Pressable
                key={bairro}
                onPress={() => setBairroSelecionado(bairro)}
                accessibilityRole="button"
                accessibilityState={{ selected: ativo }}
                accessibilityLabel={`Filtrar mercados pelo bairro ${bairro}`}
                style={[styles.chip, ativo && styles.chipAtivo]}
              >
                <Text style={[styles.textoChip, ativo && styles.textoChipAtivo]}>{bairro}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* CONCEITO: FlatList com pull-to-refresh e EstadoVazio no ListEmptyComponent. */}
      <FlatList
        data={mercadosFiltrados}
        keyExtractor={(item) => item.id}
        refreshing={sincronizando}
        onRefresh={sincronizarComNuvem}
        contentContainerStyle={
          mercadosFiltrados.length === 0 ? styles.listaVazia : styles.conteudoLista
        }
        renderItem={({ item }) => (
          <View style={styles.cartao}>
            <View style={styles.topoCartao}>
              <Text style={styles.nome}>{item.nome}</Text>
              <View style={styles.seloBairro}>
                <Text style={styles.textoBairro}>{item.bairro}</Text>
              </View>
            </View>

            <Text style={styles.endereco}>{item.endereco}</Text>
            <Text style={styles.horario}>Horário: {item.horario}</Text>
            {item.telefone ? (
              <Text style={styles.horario}>Telefone: {item.telefone}</Text>
            ) : null}

            <View style={styles.linhaAcoes}>
              <Pressable
                onPress={() => abrirComoChegar(item)}
                accessibilityRole="button"
                accessibilityLabel={`Como chegar em ${item.nome}`}
                style={({ pressed }) => [
                  styles.botaoMapa,
                  pressed && styles.botaoPressionado,
                ]}
              >
                <Ionicons name="navigate-outline" size={18} color={cores.textoClaro} />
                <Text style={styles.textoBotaoMapa}>Como chegar</Text>
              </Pressable>

              <Pressable
                onPress={() =>
                  navigation.navigate('Registrar', { mercadoInicial: item.nome })
                }
                accessibilityRole="button"
                accessibilityLabel={`Registrar compra em ${item.nome}`}
                style={({ pressed }) => [
                  styles.botaoRegistrarAqui,
                  pressed && styles.botaoPressionado,
                ]}
              >
                <Ionicons name="add-outline" size={18} color={cores.primaria} />
                <Text style={styles.textoBotaoRegistrar}>Usar no registro</Text>
              </Pressable>
            </View>
          </View>
        )}
        ListEmptyComponent={
          <EstadoVazio
            icone="storefront-outline"
            titulo="Nenhum mercado neste bairro"
            mensagem="Selecione outro bairro ou toque em Todos para ver a lista completa."
            textoBotao="Mostrar todos"
            aoPressionarBotao={() => setBairroSelecionado('Todos')}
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
  },
  listaChips: {
    paddingHorizontal: espacamentos.lg,
    paddingVertical: espacamentos.sm,
    gap: espacamentos.sm,
  },
  chip: {
    minHeight: TAMANHO_MINIMO_TOQUE,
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
  conteudoLista: {
    padding: espacamentos.lg,
    paddingBottom: espacamentos.xl,
  },
  listaVazia: {
    flexGrow: 1,
    padding: espacamentos.lg,
  },
  cartao: {
    backgroundColor: cores.superficie,
    borderRadius: bordas.grande,
    padding: espacamentos.lg,
    marginBottom: espacamentos.md,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  topoCartao: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: espacamentos.sm,
  },
  nome: {
    flex: 1,
    fontSize: tipografia.subtitulo,
    fontWeight: '700',
    color: cores.texto,
  },
  seloBairro: {
    backgroundColor: cores.primariaClara,
    paddingHorizontal: espacamentos.sm,
    paddingVertical: 4,
    borderRadius: bordas.pilula,
  },
  textoBairro: {
    fontSize: tipografia.micro,
    fontWeight: '700',
    color: cores.primariaEscura,
  },
  endereco: {
    fontSize: tipografia.pequeno,
    color: cores.texto,
    marginTop: espacamentos.xs,
  },
  horario: {
    fontSize: tipografia.micro,
    color: cores.textoSecundario,
    marginTop: 4,
  },
  linhaAcoes: {
    flexDirection: 'row',
    gap: espacamentos.sm,
    marginTop: espacamentos.md,
  },
  botaoMapa: {
    flex: 1,
    minHeight: TAMANHO_MINIMO_TOQUE,
    borderRadius: bordas.media,
    backgroundColor: cores.primaria,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: espacamentos.sm,
  },
  textoBotaoMapa: {
    color: cores.textoClaro,
    fontWeight: '700',
    fontSize: tipografia.pequeno,
  },
  botaoRegistrarAqui: {
    flex: 1,
    minHeight: TAMANHO_MINIMO_TOQUE,
    borderRadius: bordas.media,
    borderWidth: 1,
    borderColor: cores.primaria,
    backgroundColor: cores.primariaClara,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: espacamentos.sm,
  },
  textoBotaoRegistrar: {
    color: cores.primariaEscura,
    fontWeight: '700',
    fontSize: tipografia.pequeno,
  },
  botaoPressionado: {
    opacity: 0.85,
  },
});
