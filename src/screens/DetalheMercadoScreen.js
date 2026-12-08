/**
 * Arquivo: src/screens/DetalheMercadoScreen.js
 * Papel na arquitetura: Tela de pilha (Stack) que exibe todos os detalhes de um supermercado
 * selecionado na lista de Mercados (Natal/RN), permite abrir rota no mapa, usar no registro,
 * consultar compras já feitas naquele mercado e editar todas as informações do estabelecimento.
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Linking,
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
import { CabecalhoSecao } from '../components/CabecalhoSecao';
import { CampoTexto } from '../components/CampoTexto';
import { EstadoVazio } from '../components/EstadoVazio';
import { RankingMercados } from '../components/RankingMercados';
import { useCompras } from '../context/ComprasContext';
import { ICONES_DOMINIO } from '../navigation/icones';
import {
  bordas,
  cores,
  espacamentos,
  sombras,
  TAMANHO_MINIMO_TOQUE,
  tipografia,
} from '../theme';
import { calcularRankingMercadosMaisBaratos } from '../utils/analises';
import { feedbackSucesso, toqueLeve } from '../utils/haptics';
import {
  converterNumeroDecimal,
  formatarDataBR,
  formatarReais,
  gerarChaveProduto,
} from '../utils/preco';

export function DetalheMercadoScreen({ route, navigation }) {
  const mercadoId = route?.params?.mercadoId;
  const { compras, produtosAgrupados, buscarMercadoPorId, atualizarMercado } = useCompras();

  const mercado = useMemo(
    () => buscarMercadoPorId(mercadoId),
    [buscarMercadoPorId, mercadoId]
  );

  const [modalEdicaoVisivel, setModalEdicaoVisivel] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [editNome, setEditNome] = useState('');
  const [editRede, setEditRede] = useState('');
  const [editBairro, setEditBairro] = useState('');
  const [editEndereco, setEditEndereco] = useState('');
  const [editHorario, setEditHorario] = useState('');
  const [editTelefone, setEditTelefone] = useState('');
  const [editLatitude, setEditLatitude] = useState('');
  const [editLongitude, setEditLongitude] = useState('');

  useEffect(() => {
    if (mercado?.nome) {
      navigation.setOptions({ title: mercado.nome });
    }
  }, [mercado?.nome, navigation]);

  const comprasNoMercado = useMemo(() => {
    if (!mercado?.nome) {
      return [];
    }
    const alvo = mercado.nome.trim().toLowerCase();
    return compras.filter(
      (item) => String(item.mercado || '').trim().toLowerCase() === alvo
    );
  }, [compras, mercado?.nome]);

  const totalGastoNoMercado = useMemo(
    () => comprasNoMercado.reduce((soma, item) => soma + (Number(item.preco) || 0), 0),
    [comprasNoMercado]
  );

  const rankingMercados = useMemo(
    () => calcularRankingMercadosMaisBaratos(compras, produtosAgrupados),
    [compras, produtosAgrupados]
  );

  function abrirEdicao() {
    if (!mercado) {
      return;
    }
    setEditNome(mercado.nome || '');
    setEditRede(mercado.rede || '');
    setEditBairro(mercado.bairro || '');
    setEditEndereco(mercado.endereco || '');
    setEditHorario(mercado.horario || '');
    setEditTelefone(mercado.telefone || '');
    setEditLatitude(
      Number.isFinite(mercado.latitude) && mercado.latitude !== 0
        ? String(mercado.latitude)
        : ''
    );
    setEditLongitude(
      Number.isFinite(mercado.longitude) && mercado.longitude !== 0
        ? String(mercado.longitude)
        : ''
    );
    setModalEdicaoVisivel(true);
  }

  async function salvarEdicao() {
    if (!mercado) {
      return;
    }
    if (!editNome.trim() || !editBairro.trim() || !editEndereco.trim()) {
      Alert.alert(
        'Campos obrigatórios',
        'Preencha pelo menos o nome, o bairro e o endereço do mercado.'
      );
      return;
    }

    const latNumero = editLatitude.trim()
      ? converterNumeroDecimal(editLatitude)
      : mercado.latitude;
    const lngNumero = editLongitude.trim()
      ? converterNumeroDecimal(editLongitude)
      : mercado.longitude;

    setSalvando(true);
    try {
      await atualizarMercado({
        ...mercado,
        nome: editNome.trim(),
        rede: editRede.trim(),
        bairro: editBairro.trim(),
        endereco: editEndereco.trim(),
        horario: editHorario.trim(),
        telefone: editTelefone.trim(),
        latitude: Number.isFinite(latNumero) ? latNumero : mercado.latitude || 0,
        longitude: Number.isFinite(lngNumero) ? lngNumero : mercado.longitude || 0,
      });
      setModalEdicaoVisivel(false);
      feedbackSucesso();
      Alert.alert('Mercado atualizado', 'As informações do mercado foram salvas com sucesso.');
    } catch (erro) {
      Alert.alert(
        'Erro ao salvar',
        erro?.message || 'Não foi possível salvar as alterações do mercado.'
      );
    } finally {
      setSalvando(false);
    }
  }

  async function abrirComoChegar() {
    if (!mercado) {
      return;
    }
    const buscaCodificada = encodeURIComponent(`${mercado.nome}, ${mercado.endereco}`);
    const temCoordenadas =
      Number.isFinite(mercado.latitude) &&
      Number.isFinite(mercado.longitude) &&
      (mercado.latitude !== 0 || mercado.longitude !== 0);

    const urlMapa = temCoordenadas
      ? Platform.select({
          ios: `maps:0,0?q=${buscaCodificada}@${mercado.latitude},${mercado.longitude}`,
          android: `geo:${mercado.latitude},${mercado.longitude}?q=${buscaCodificada}`,
          default: `https://www.google.com/maps/search/?api=1&query=${buscaCodificada}`,
        })
      : `https://www.google.com/maps/search/?api=1&query=${buscaCodificada}`;

    const urlWebFallback = `https://www.google.com/maps/search/?api=1&query=${buscaCodificada}`;

    try {
      const podeAbrirNativo = await Linking.canOpenURL(urlMapa);
      await Linking.openURL(podeAbrirNativo ? urlMapa : urlWebFallback);
    } catch {
      Alert.alert(
        'Não foi possível abrir o mapa',
        'Verifique se há um aplicativo de mapas ou navegador instalado no aparelho.'
      );
    }
  }

  async function ligarParaMercado() {
    if (!mercado?.telefone) {
      return;
    }
    const numeroLimpo = mercado.telefone.replace(/[^\d+]/g, '');
    if (!numeroLimpo) {
      return;
    }
    try {
      await Linking.openURL(`tel:${numeroLimpo}`);
    } catch {
      Alert.alert('Telefone', `Número: ${mercado.telefone}`);
    }
  }

  if (!mercado) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <EstadoVazio
          icone="storefront-outline"
          titulo="Mercado não encontrado"
          mensagem="Este estabelecimento não está disponível na lista atual."
          textoBotao="Voltar"
          aoPressionarBotao={() => navigation.goBack()}
        />
      </SafeAreaView>
    );
  }

  const cabecalhoListaMercado = (
    <View style={styles.cabecalhoMercadoContainer}>
      <View style={styles.cartao}>
        <View style={styles.topoCartao}>
          <View style={styles.iconeMercado}>
            <Ionicons name={ICONES_DOMINIO.mercados} size={24} color={cores.primaria} />
          </View>
          <View style={styles.blocoTitulo}>
            <Text style={styles.nome}>{mercado.nome}</Text>
            <View style={styles.linhaBadges}>
              <View style={styles.seloBairro}>
                <Ionicons name="location-outline" size={12} color={cores.primariaEscura} />
                <Text style={styles.textoBairro}>{mercado.bairro}</Text>
              </View>
              {mercado.rede ? (
                <View style={styles.seloRede}>
                  <Text style={styles.textoRede}>{mercado.rede}</Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>

        <View style={styles.blocoDetalhes}>
          <View style={styles.linhaDetalhe}>
            <Ionicons name="map-outline" size={18} color={cores.textoSecundario} />
            <View style={styles.textoDetalheColuna}>
              <Text style={styles.rotuloDetalhe}>Endereço</Text>
              <Text style={styles.valorDetalhe}>{mercado.endereco || 'Não informado'}</Text>
            </View>
          </View>

          <View style={styles.linhaDetalhe}>
            <Ionicons name="time-outline" size={18} color={cores.textoSecundario} />
            <View style={styles.textoDetalheColuna}>
              <Text style={styles.rotuloDetalhe}>Horário de funcionamento</Text>
              <Text style={styles.valorDetalhe}>{mercado.horario || 'Não informado'}</Text>
            </View>
          </View>

          <View style={styles.linhaDetalhe}>
            <Ionicons name="call-outline" size={18} color={cores.textoSecundario} />
            <View style={styles.textoDetalheColuna}>
              <Text style={styles.rotuloDetalhe}>Telefone</Text>
              {mercado.telefone ? (
                <Pressable onPress={ligarParaMercado} accessibilityRole="button">
                  <Text style={styles.valorTelefone}>{mercado.telefone}</Text>
                </Pressable>
              ) : (
                <Text style={styles.valorDetalhe}>Não informado</Text>
              )}
            </View>
          </View>
        </View>

        <View style={styles.linhaAcoesPrincipais}>
          <Pressable
            onPress={() => {
              toqueLeve();
              abrirComoChegar();
            }}
            accessibilityRole="button"
            accessibilityLabel={`Como chegar em ${mercado.nome}`}
            style={({ pressed }) => [styles.botaoMapa, pressed && styles.pressionado]}
          >
            <Ionicons name={ICONES_DOMINIO.mapa} size={18} color={cores.textoClaro} />
            <Text style={styles.textoBotaoMapa}>Como chegar</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              toqueLeve();
              navigation.navigate('AbasPrincipais', {
                screen: 'Registrar',
                params: { mercadoInicial: mercado.nome },
              });
            }}
            accessibilityRole="button"
            accessibilityLabel={`Usar ${mercado.nome} no registro de compra`}
            style={({ pressed }) => [styles.botaoRegistrar, pressed && styles.pressionado]}
          >
            <Ionicons name={ICONES_DOMINIO.registrarContorno} size={18} color={cores.primariaEscura} />
            <Text style={styles.textoBotaoRegistrar}>Usar no registro</Text>
          </Pressable>
        </View>

        <Pressable
          onPress={abrirEdicao}
          accessibilityRole="button"
          accessibilityLabel={`Editar informações de ${mercado.nome}`}
          style={({ pressed }) => [styles.botaoEditar, pressed && styles.pressionado]}
        >
          <Ionicons name={ICONES_DOMINIO.editar} size={18} color={cores.primaria} />
          <Text style={styles.textoBotaoEditar}>Editar mercado</Text>
        </Pressable>
      </View>

      <RankingMercados
        ranking={rankingMercados}
        nomeMercadoDestaque={mercado.nome}
      />

      <View style={styles.cartaoHistoricoTopo}>
        <CabecalhoSecao
          titulo="Compras neste mercado"
          icone={ICONES_DOMINIO.historicoContorno}
          contador={comprasNoMercado.length}
          acaoDireita={
            comprasNoMercado.length > 0 ? (
              <Text style={styles.totalHistorico}>{formatarReais(totalGastoNoMercado)}</Text>
            ) : null
          }
        />
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      {/* CONCEITO: FlatList no lugar de ScrollView+map para suportar históricos longos de compras */}
      <FlatList
        data={comprasNoMercado}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={cabecalhoListaMercado}
        contentContainerStyle={styles.conteudo}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => {
              toqueLeve();
              navigation.navigate('DetalheProduto', {
                chaveProduto: gerarChaveProduto(item),
              });
            }}
            accessibilityRole="button"
            accessibilityLabel={`Ver detalhes de ${item.nome}, valor ${formatarReais(item.preco)}`}
            style={({ pressed }) => [styles.itemCompraCard, pressed && styles.pressionado]}
          >
            <View style={styles.infoCompra}>
              <Text style={styles.nomeCompra} numberOfLines={1}>
                {item.nome}
              </Text>
              <Text style={styles.dataCompra}>{formatarDataBR(item.data)}</Text>
            </View>
            <View style={styles.valorComSeta}>
              <Text style={styles.valorCompra}>{formatarReais(item.preco)}</Text>
              <Ionicons name={ICONES_DOMINIO.avancar} size={16} color={cores.inativo} />
            </View>
          </Pressable>
        )}
        ListEmptyComponent={
          <View style={styles.cartaoHistoricoVazio}>
            <Text style={styles.textoVazioHistorico}>
              Nenhuma compra registrada neste mercado ainda. Toque em "Usar no registro" para
              cadastrar.
            </Text>
          </View>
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
              <Text style={styles.modalTitulo}>Editar mercado</Text>
              <Pressable
                onPress={() => setModalEdicaoVisivel(false)}
                accessibilityRole="button"
                accessibilityLabel="Fechar edição de mercado"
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
                rotulo="Nome do mercado *"
                valor={editNome}
                aoMudarTexto={setEditNome}
                placeholder="Ex.: Nordestão Cidade Jardim"
              />
              <CampoTexto
                rotulo="Rede"
                valor={editRede}
                aoMudarTexto={setEditRede}
                placeholder="Ex.: Nordestão, RedeMais, Atacadão"
              />
              <CampoTexto
                rotulo="Bairro *"
                valor={editBairro}
                aoMudarTexto={setEditBairro}
                placeholder="Ex.: Cidade da Esperança"
              />
              <CampoTexto
                rotulo="Endereço *"
                valor={editEndereco}
                aoMudarTexto={setEditEndereco}
                placeholder="Rua, número e complemento"
              />
              <CampoTexto
                rotulo="Horário de funcionamento"
                valor={editHorario}
                aoMudarTexto={setEditHorario}
                placeholder="Ex.: Seg a Sáb 07h às 21h"
              />
              <CampoTexto
                rotulo="Telefone"
                valor={editTelefone}
                aoMudarTexto={setEditTelefone}
                keyboardType="phone-pad"
                placeholder="Ex.: (84) 3205-0000"
              />

              <View style={styles.linhaDupla}>
                <View style={styles.colunaMetade}>
                  <CampoTexto
                    rotulo="Latitude"
                    valor={editLatitude}
                    aoMudarTexto={setEditLatitude}
                    keyboardType="numbers-and-punctuation"
                    placeholder="-5.8123"
                  />
                </View>
                <View style={styles.colunaMetade}>
                  <CampoTexto
                    rotulo="Longitude"
                    valor={editLongitude}
                    aoMudarTexto={setEditLongitude}
                    keyboardType="numbers-and-punctuation"
                    placeholder="-35.2456"
                  />
                </View>
              </View>

              <Pressable
                onPress={salvarEdicao}
                disabled={salvando}
                accessibilityRole="button"
                accessibilityLabel="Salvar alterações do mercado"
                style={({ pressed }) => [
                  styles.botaoSalvarEdicao,
                  pressed && styles.pressionado,
                  salvando && styles.desabilitado,
                ]}
              >
                <Ionicons name="checkmark-circle-outline" size={20} color={cores.textoClaro} />
                <Text style={styles.textoBotaoSalvar}>
                  {salvando ? 'Salvando...' : 'Salvar alterações'}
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
  flex: {
    flex: 1,
  },
  conteudo: {
    padding: espacamentos.lg,
    paddingBottom: espacamentos.xl,
    gap: espacamentos.md,
  },
  cartao: {
    backgroundColor: cores.superficie,
    borderRadius: bordas.grande,
    padding: espacamentos.lg,
    borderWidth: 1,
    borderColor: cores.borda,
    ...sombras.cartao,
  },
  topoCartao: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: espacamentos.md,
  },
  iconeMercado: {
    width: 48,
    height: 48,
    borderRadius: bordas.media,
    backgroundColor: cores.primariaClara,
    alignItems: 'center',
    justifyContent: 'center',
  },
  blocoTitulo: {
    flex: 1,
    gap: 6,
  },
  nome: {
    fontSize: tipografia.subtitulo,
    fontWeight: '800',
    color: cores.texto,
  },
  linhaBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  seloBairro: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: cores.primariaClara,
    paddingHorizontal: espacamentos.sm,
    paddingVertical: 3,
    borderRadius: bordas.pilula,
  },
  textoBairro: {
    fontSize: tipografia.micro,
    fontWeight: '700',
    color: cores.primariaEscura,
  },
  seloRede: {
    backgroundColor: cores.fundo,
    paddingHorizontal: espacamentos.sm,
    paddingVertical: 3,
    borderRadius: bordas.pilula,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  textoRede: {
    fontSize: tipografia.micro,
    fontWeight: '600',
    color: cores.textoSecundario,
  },
  blocoDetalhes: {
    marginTop: espacamentos.lg,
    paddingTop: espacamentos.md,
    borderTopWidth: 1,
    borderTopColor: cores.bordaSuave,
    gap: espacamentos.md,
  },
  linhaDetalhe: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: espacamentos.sm,
  },
  textoDetalheColuna: {
    flex: 1,
    gap: 2,
  },
  rotuloDetalhe: {
    fontSize: tipografia.micro,
    fontWeight: '700',
    color: cores.textoSecundario,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  valorDetalhe: {
    fontSize: tipografia.corpo,
    color: cores.texto,
  },
  valorTelefone: {
    fontSize: tipografia.corpo,
    color: cores.primaria,
    fontWeight: '700',
  },
  linhaAcoesPrincipais: {
    flexDirection: 'row',
    gap: espacamentos.sm,
    marginTop: espacamentos.lg,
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
  botaoRegistrar: {
    flex: 1,
    minHeight: TAMANHO_MINIMO_TOQUE,
    borderRadius: bordas.media,
    borderWidth: 1,
    borderColor: cores.primaria,
    backgroundColor: cores.primariaClara,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: espacamentos.sm,
  },
  textoBotaoRegistrar: {
    color: cores.primariaEscura,
    fontWeight: '700',
    fontSize: tipografia.pequeno,
  },
  botaoEditar: {
    marginTop: espacamentos.sm,
    minHeight: TAMANHO_MINIMO_TOQUE,
    borderRadius: bordas.media,
    borderWidth: 1,
    borderColor: cores.borda,
    backgroundColor: cores.fundo,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  textoBotaoEditar: {
    color: cores.primaria,
    fontWeight: '700',
    fontSize: tipografia.pequeno,
  },
  cabecalhoMercadoContainer: {
    gap: espacamentos.md,
    marginBottom: espacamentos.xs,
  },
  cartaoHistoricoTopo: {
    backgroundColor: cores.superficie,
    borderRadius: bordas.grande,
    paddingHorizontal: espacamentos.md,
    paddingVertical: espacamentos.md,
    borderWidth: 1,
    borderColor: cores.borda,
    ...sombras.cartao,
  },
  cartaoHistoricoVazio: {
    backgroundColor: cores.superficie,
    borderRadius: bordas.grande,
    padding: espacamentos.lg,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  itemCompraCard: {
    minHeight: TAMANHO_MINIMO_TOQUE,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: cores.superficie,
    borderRadius: bordas.media,
    borderWidth: 1,
    borderColor: cores.borda,
    paddingHorizontal: espacamentos.md,
    paddingVertical: espacamentos.sm + 2,
    marginBottom: espacamentos.xs + 2,
    gap: espacamentos.sm,
    ...sombras.cartao,
  },
  valorComSeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cartaoHistorico: {
    backgroundColor: cores.superficie,
    borderRadius: bordas.grande,
    padding: espacamentos.lg,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  cabecalhoHistorico: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: espacamentos.sm,
  },
  tituloHistorico: {
    fontSize: tipografia.pequeno,
    fontWeight: '800',
    color: cores.texto,
  },
  totalHistorico: {
    fontSize: tipografia.pequeno,
    fontWeight: '800',
    color: cores.primaria,
  },
  textoVazioHistorico: {
    fontSize: tipografia.pequeno,
    color: cores.textoSecundario,
  },
  itemCompra: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: espacamentos.sm,
    borderTopWidth: 1,
    borderTopColor: cores.bordaSuave,
    gap: espacamentos.sm,
  },
  infoCompra: {
    flex: 1,
  },
  nomeCompra: {
    fontSize: tipografia.pequeno,
    fontWeight: '600',
    color: cores.texto,
  },
  dataCompra: {
    fontSize: tipografia.micro,
    color: cores.textoSecundario,
    marginTop: 2,
  },
  valorCompra: {
    fontSize: tipografia.pequeno,
    fontWeight: '700',
    color: cores.primaria,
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
    padding: espacamentos.lg,
    paddingBottom: espacamentos.xl,
  },
  linhaDupla: {
    flexDirection: 'row',
    gap: espacamentos.sm,
  },
  colunaMetade: {
    flex: 1,
  },
  botaoSalvarEdicao: {
    marginTop: espacamentos.sm,
    minHeight: 48,
    borderRadius: bordas.media,
    backgroundColor: cores.primaria,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  textoBotaoSalvar: {
    color: cores.textoClaro,
    fontSize: tipografia.corpo,
    fontWeight: '700',
  },
  pressionado: {
    opacity: 0.8,
  },
  desabilitado: {
    opacity: 0.6,
  },
});
