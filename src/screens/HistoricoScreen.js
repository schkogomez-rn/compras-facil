/**
 * Arquivo: src/screens/HistoricoScreen.js
 * Papel na arquitetura: Exibe o histórico cronológico de todas as compras registradas
 * e permite excluir registros com confirmação via Alert.
 * Conceitos demonstrados: FlatList, ListEmptyComponent com EstadoVazio, consumo de Contexto,
 * confirmação destrutiva com Alert e acessibilidade em botões de ação.
 */

import React from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EstadoVazio } from '../components/EstadoVazio';
import { useCompras } from '../context/ComprasContext';
import { bordas, cores, espacamentos, TAMANHO_MINIMO_TOQUE, tipografia } from '../theme';
import { calcularPrecoBase, formatarDataBR, formatarReais } from '../utils/preco';

export function HistoricoScreen({ navigation }) {
  const { compras, removerCompra, sincronizando, sincronizarComNuvem } = useCompras();

  function confirmarExclusao(compra) {
    Alert.alert(
      'Excluir compra',
      `Deseja remover "${compra.nome}" (${formatarReais(compra.preco)} em ${compra.mercado}) do histórico?`,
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
    <SafeAreaView style={styles.container} edges={['bottom']}>
      {/* CONCEITO: FlatList — toda listagem do app usa FlatList com keyExtractor e EstadoVazio. */}
      <FlatList
        data={compras}
        keyExtractor={(item) => item.id}
        refreshing={sincronizando}
        onRefresh={sincronizarComNuvem}
        contentContainerStyle={compras.length === 0 ? styles.listaVazia : styles.conteudoLista}
        renderItem={({ item }) => {
          const { precoBase, unidadeBase } = calcularPrecoBase(
            item.preco,
            item.conteudo,
            item.unidade
          );

          return (
            <View style={styles.cartao}>
              <View style={styles.blocoInfo}>
                <Text style={styles.nome}>
                  {item.nome}
                  {item.marca ? ` · ${item.marca}` : ''}
                </Text>

                <Text style={styles.mercado}>
                  {item.mercado} · {formatarDataBR(item.data)}
                </Text>

                <Text style={styles.valores}>
                  {formatarReais(item.preco)} ({item.conteudo} {item.unidade}) —{' '}
                  <Text style={styles.precoBase}>
                    {formatarReais(precoBase)}/{unidadeBase}
                  </Text>
                </Text>
              </View>

              <Pressable
                onPress={() => confirmarExclusao(item)}
                accessibilityRole="button"
                accessibilityLabel={`Excluir compra de ${item.nome} no mercado ${item.mercado}`}
                style={({ pressed }) => [
                  styles.botaoExcluir,
                  pressed && styles.botaoPressionado,
                ]}
              >
                <Ionicons name="trash-outline" size={20} color={cores.erro} />
              </Pressable>
            </View>
          );
        }}
        ListEmptyComponent={
          <EstadoVazio
            icone="receipt-outline"
            titulo="Seu histórico está vazio"
            mensagem="Todas as compras cadastradas aparecerão aqui em ordem da mais recente para a mais antiga."
            textoBotao="Cadastrar compra"
            aoPressionarBotao={() => navigation.navigate('Registrar')}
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
  blocoInfo: {
    flex: 1,
    gap: 4,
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
