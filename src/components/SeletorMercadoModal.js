/**
 * Arquivo: src/components/SeletorMercadoModal.js
 * Papel na arquitetura: Modal reutilizável para escolher um supermercado cadastrado diretamente
 * a partir do campo "Supermercado *" na tela Registrar, com busca por texto e filtro por bairro.
 * Conceitos demonstrados: Componentização com Modal, props, FlatList com ListEmptyComponent
 * (EstadoVazio), filtro reativo com useMemo e acessibilidade (alvos >= 44 px).
 */

import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { bordas, cores, espacamentos, TAMANHO_MINIMO_TOQUE, tipografia } from '../theme';
import { CampoTexto } from './CampoTexto';
import { EstadoVazio } from './EstadoVazio';

// CONCEITO: Props — recebe a lista de mercados do Contexto (Supabase + fallback local),
// o valor atual e os callbacks de seleção e fechamento.
export function SeletorMercadoModal({
  visivel,
  mercados = [],
  mercadoSelecionado = '',
  aoSelecionar,
  aoFechar,
}) {
  const [busca, setBusca] = useState('');
  const [bairroSelecionado, setBairroSelecionado] = useState('Todos');

  const bairros = useMemo(
    () => ['Todos', ...Array.from(new Set(mercados.map((item) => item.bairro)))],
    [mercados]
  );

  // CONCEITO: useMemo — filtra por bairro e termo de busca sem recalcular a cada toque irrelevante.
  const mercadosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();

    return mercados.filter((item) => {
      const bateBairro =
        bairroSelecionado === 'Todos' || item.bairro === bairroSelecionado;
      if (!bateBairro) {
        return false;
      }

      if (!termo) {
        return true;
      }

      return (
        item.nome.toLowerCase().includes(termo) ||
        item.bairro.toLowerCase().includes(termo) ||
        (item.rede || '').toLowerCase().includes(termo) ||
        (item.endereco || '').toLowerCase().includes(termo)
      );
    });
  }, [bairroSelecionado, busca, mercados]);

  function selecionarMercado(nomeMercado) {
    aoSelecionar(nomeMercado);
    setBusca('');
    setBairroSelecionado('Todos');
    aoFechar();
  }

  return (
    <Modal
      visible={visivel}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={aoFechar}
    >
      <SafeAreaView style={styles.container}>
        <View style={styles.cabecalho}>
          <View style={styles.blocoTitulo}>
            <Text style={styles.titulo}>Escolher supermercado</Text>
            <Text style={styles.subtitulo}>
              Zona Oeste de Natal/RN · toque para preencher no formulário
            </Text>
          </View>

          <Pressable
            onPress={aoFechar}
            accessibilityRole="button"
            accessibilityLabel="Fechar lista de supermercados"
            style={({ pressed }) => [styles.botaoFechar, pressed && styles.pressionado]}
          >
            <Ionicons name="close" size={24} color={cores.texto} />
          </Pressable>
        </View>

        <View style={styles.areaBusca}>
          <CampoTexto
            valor={busca}
            aoMudarTexto={setBusca}
            placeholder="Buscar por nome, rede ou bairro..."
            returnKeyType="search"
            accessibilityLabel="Buscar supermercado por nome, rede ou bairro"
          />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.listaChips}
          >
            {bairros.map((bairro) => {
              const ativo = bairro === bairroSelecionado;
              return (
                <Pressable
                  key={bairro}
                  onPress={() => setBairroSelecionado(bairro)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: ativo }}
                  accessibilityLabel={`Filtrar por ${bairro}`}
                  style={[styles.chip, ativo && styles.chipAtivo]}
                >
                  <Text style={[styles.textoChip, ativo && styles.textoChipAtivo]}>
                    {bairro}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* CONCEITO: FlatList com keyExtractor e EstadoVazio no ListEmptyComponent. */}
        <FlatList
          data={mercadosFiltrados}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={
            mercadosFiltrados.length === 0 ? styles.listaVazia : styles.conteudoLista
          }
          renderItem={({ item }) => {
            const selecionado =
              item.nome.trim().toLowerCase() === mercadoSelecionado.trim().toLowerCase();

            return (
              <Pressable
                onPress={() => selecionarMercado(item.nome)}
                accessibilityRole="button"
                accessibilityState={{ selected: selecionado }}
                accessibilityLabel={`Selecionar ${item.nome} no bairro ${item.bairro}`}
                style={({ pressed }) => [
                  styles.itemMercado,
                  selecionado && styles.itemSelecionado,
                  pressed && styles.pressionado,
                ]}
              >
                <View style={styles.infoMercado}>
                  <View style={styles.linhaTopo}>
                    <Text style={styles.nomeMercado}>{item.nome}</Text>
                    <View style={styles.seloBairro}>
                      <Text style={styles.textoBairro}>{item.bairro}</Text>
                    </View>
                  </View>

                  <Text style={styles.endereco} numberOfLines={2}>
                    {item.endereco}
                  </Text>
                </View>

                <Ionicons
                  name={selecionado ? 'checkmark-circle' : 'chevron-forward'}
                  size={22}
                  color={selecionado ? cores.primaria : cores.inativo}
                />
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <EstadoVazio
              icone="search-outline"
              titulo="Nenhum supermercado encontrado"
              mensagem="Limpe os filtros ou feche esta janela para digitar o nome do mercado manualmente."
              textoBotao="Limpar filtros"
              aoPressionarBotao={() => {
                setBusca('');
                setBairroSelecionado('Todos');
              }}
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
  listaChips: {
    gap: espacamentos.sm,
    paddingBottom: espacamentos.xs,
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
  itemMercado: {
    minHeight: TAMANHO_MINIMO_TOQUE,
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
  itemSelecionado: {
    borderColor: cores.primaria,
    backgroundColor: cores.primariaClara,
  },
  infoMercado: {
    flex: 1,
  },
  linhaTopo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espacamentos.xs,
  },
  nomeMercado: {
    flex: 1,
    fontSize: tipografia.corpo,
    fontWeight: '700',
    color: cores.texto,
  },
  seloBairro: {
    backgroundColor: cores.fundo,
    paddingHorizontal: espacamentos.sm,
    paddingVertical: 2,
    borderRadius: bordas.pilula,
  },
  textoBairro: {
    fontSize: 11,
    fontWeight: '700',
    color: cores.primariaEscura,
  },
  endereco: {
    fontSize: tipografia.micro,
    color: cores.textoSecundario,
    marginTop: 4,
  },
  pressionado: {
    opacity: 0.8,
  },
});
