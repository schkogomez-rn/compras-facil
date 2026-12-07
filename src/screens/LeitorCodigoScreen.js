/**
 * Arquivo: src/screens/LeitorCodigoScreen.js
 * Papel na arquitetura: Tela de Câmera Inteligente (híbrida) para:
 * 1) Reconhecer produtos visualmente pela câmera com o produto em destaque (via Gemini Vision),
 *    identificando nome, marca, peso/unidade e eventual preço na etiqueta;
 * 2) Ler códigos de barras (EAN-13, EAN-8, UPC-A e UPC-E) com consulta automática ao catálogo
 *    do usuário e ao Open Food Facts;
 * 3) Exibir um cartão em destaque sobre a câmera com histórico/melhor preço e ações rápidas
 *    ("Usar no registro", "Ver histórico" ou "Ler novamente").
 * Conceitos demonstrados: useCameraPermissions, CameraView com ref e takePictureAsync(base64),
 * máscara de destaque (spotlight), animação com Animated, trava síncrona com useRef e Context API.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCompras } from '../context/ComprasContext';
import { buscarProdutoPorCodigoBarras } from '../services/openFoodFacts';
import {
  encontrarProdutoNoCatalogo,
  extrairQuantidadeUnidadeDeTexto,
  geminiEstaConfigurado,
  reconhecerProdutoPorImagem,
} from '../services/reconhecimentoProduto';
import { bordas, cores, espacamentos, sombras, TAMANHO_MINIMO_TOQUE, tipografia } from '../theme';
import {
  calcularPrecoBase,
  formatarDataBR,
  formatarReais,
  gerarChaveProduto,
} from '../utils/preco';

const CONFIANCA_ROTULO = {
  alta: 'Confiança alta',
  media: 'Confiança média',
  baixa: 'Confiança baixa',
};

export function LeitorCodigoScreen({ navigation, route }) {
  const modoInicial = route?.params?.modoInicial === 'codigo' ? 'codigo' : 'produto';

  const { produtosCadastrados, buscarCatalogoPorCodigoBarras } = useCompras();
  const [permissao, solicitarPermissao] = useCameraPermissions();
  const { width: larguraTela, height: alturaTela } = useWindowDimensions();

  const [modo, setModo] = useState(modoInicial); // 'produto' | 'codigo'
  const [lanternaAtiva, setLanternaAtiva] = useState(false);
  const [cameraPronta, setCameraPronta] = useState(false);
  const [analisando, setAnalisando] = useState(false);
  const [mensagemAnalise, setMensagemAnalise] = useState('');
  const [fotoCapturadaUri, setFotoCapturadaUri] = useState('');
  const [resultadoReconhecido, setResultadoReconhecido] = useState(null);
  const [avisoCamera, setAvisoCamera] = useState(null);

  const cameraRef = useRef(null);
  const montadoRef = useRef(true);
  // Trava síncrona para evitar múltiplos disparos de onBarcodeScanned antes do re-render.
  const bloqueioLeituraRef = useRef(false);
  const linhaScanAnim = useRef(new Animated.Value(0)).current;

  const iaConfigurada = geminiEstaConfigurado();

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
    };
  }, []);

  // Dimensões responsivas do quadro de destaque (spotlight) conforme o modo selecionado.
  const dimensoesQuadro = useMemo(() => {
    if (modo === 'codigo') {
      return {
        largura: Math.min(Math.round(larguraTela * 0.84), 340),
        altura: 146,
      };
    }
    return {
      largura: Math.min(Math.round(larguraTela * 0.76), 300),
      altura: Math.min(Math.round(alturaTela * 0.36), 280),
    };
  }, [alturaTela, larguraTela, modo]);

  // Animação da linha de varredura sobre o produto em destaque durante a análise.
  useEffect(() => {
    if (!analisando) {
      linhaScanAnim.stopAnimation();
      linhaScanAnim.setValue(0);
      return undefined;
    }

    const animacao = Animated.loop(
      Animated.sequence([
        Animated.timing(linhaScanAnim, {
          toValue: 1,
          duration: 1300,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(linhaScanAnim, {
          toValue: 0,
          duration: 1300,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    animacao.start();
    return () => animacao.stop();
  }, [analisando, linhaScanAnim]);

  function reiniciarLeitura(novoModo) {
    bloqueioLeituraRef.current = false;
    setAnalisando(false);
    setMensagemAnalise('');
    setFotoCapturadaUri('');
    setResultadoReconhecido(null);
    setAvisoCamera(null);
    if (novoModo) {
      setModo(novoModo);
    }
  }

  function alternarModo(novoModo) {
    if (novoModo === modo || analisando) {
      return;
    }
    reiniciarLeitura(novoModo);
  }

  async function capturarEReconhecerProduto() {
    if (analisando || bloqueioLeituraRef.current) {
      return;
    }

    if (!iaConfigurada) {
      setAvisoCamera({
        tipo: 'config',
        titulo: 'Configure a chave gratuita do Gemini',
        mensagem:
          'Para reconhecer produtos pela foto, adicione EXPO_PUBLIC_GEMINI_API_KEY no arquivo .env (chave gratuita no Google AI Studio) e reinicie o Expo. Você também pode usar a leitura de código de barras agora.',
      });
      return;
    }

    if (!cameraRef.current || !cameraPronta) {
      setAvisoCamera({
        tipo: 'erro',
        titulo: 'Câmera inicializando',
        mensagem: 'Aguarde um instante até a imagem da câmera ficar nítida e tente novamente.',
      });
      return;
    }

    bloqueioLeituraRef.current = true;
    setAvisoCamera(null);
    setResultadoReconhecido(null);
    setAnalisando(true);
    setMensagemAnalise('Capturando produto em destaque...');

    try {
      const foto = await cameraRef.current.takePictureAsync({
        quality: 0.55,
        base64: true,
        shutterSound: false,
      });

      if (!montadoRef.current) {
        return;
      }

      const base64 =
        foto?.base64 || (typeof foto?.uri === 'string' && foto.uri.startsWith('data:') ? foto.uri : '');

      if (!base64) {
        throw new Error('Não foi possível obter a imagem da câmera. Tente novamente.');
      }

      if (foto?.uri) {
        setFotoCapturadaUri(foto.uri);
      }

      setMensagemAnalise('Identificando produto em destaque com IA...');
      const reconhecimento = await reconhecerProdutoPorImagem(base64, produtosCadastrados);

      if (!montadoRef.current) {
        return;
      }

      if (!reconhecimento.encontrado) {
        setFotoCapturadaUri('');
        setAvisoCamera({
          tipo: 'aviso',
          titulo: 'Produto não identificado',
          mensagem: reconhecimento.observacao,
        });
        bloqueioLeituraRef.current = false;
        return;
      }

      // Se a IA leu também um código de barras visível e não houve match local, checa catálogo remoto.
      let produtoCadastrado = reconhecimento.produtoCadastrado;
      if (!produtoCadastrado && reconhecimento.codigoBarras) {
        const noCatalogoEan = await buscarCatalogoPorCodigoBarras(reconhecimento.codigoBarras);
        if (montadoRef.current && noCatalogoEan) {
          produtoCadastrado = noCatalogoEan;
        }
      }

      if (!montadoRef.current) {
        return;
      }

      setResultadoReconhecido({
        ...reconhecimento,
        fotoUri: foto?.uri || '',
        produtoCadastrado: produtoCadastrado || null,
        origem: 'ia',
      });
    } catch (erro) {
      if (!montadoRef.current) {
        return;
      }
      setFotoCapturadaUri('');
      setAvisoCamera({
        tipo: erro?.codigo === 'CHAVE_NAO_CONFIGURADA' ? 'config' : 'erro',
        titulo:
          erro?.codigo === 'CHAVE_NAO_CONFIGURADA'
            ? 'Configure a chave do Gemini'
            : 'Falha no reconhecimento',
        mensagem: erro?.message || 'Não foi possível reconhecer o produto agora.',
      });
      bloqueioLeituraRef.current = false;
    } finally {
      if (montadoRef.current) {
        setAnalisando(false);
        setMensagemAnalise('');
      }
    }
  }

  async function aoLerCodigoBarras({ data }) {
    if (modo !== 'codigo' || bloqueioLeituraRef.current || analisando || resultadoReconhecido) {
      return;
    }

    const codigoLimpo = String(data || '').replace(/\D/g, '');
    if (codigoLimpo.length < 8) {
      return;
    }

    bloqueioLeituraRef.current = true;
    setAvisoCamera(null);
    setAnalisando(true);
    setMensagemAnalise(`Consultando código ${codigoLimpo}...`);

    try {
      const noCatalogo = await buscarCatalogoPorCodigoBarras(codigoLimpo);
      if (!montadoRef.current) {
        return;
      }

      if (noCatalogo) {
        const cadastradoCompleto =
          encontrarProdutoNoCatalogo({ codigoBarras: codigoLimpo }, produtosCadastrados) ||
          noCatalogo;

        setResultadoReconhecido({
          encontrado: true,
          nome: cadastradoCompleto.nome || noCatalogo.nome,
          marca: cadastradoCompleto.marca || noCatalogo.marca || '',
          conteudo: cadastradoCompleto.conteudoPadrao || noCatalogo.conteudoPadrao || null,
          unidade: cadastradoCompleto.unidadePadrao || noCatalogo.unidadePadrao || 'un',
          precoEtiqueta: null,
          codigoBarras: codigoLimpo,
          confianca: 'alta',
          observacao: 'Produto reconhecido instantaneamente no seu catálogo cadastrado.',
          origem: 'catalogo_ean',
          produtoCadastrado: cadastradoCompleto,
          fotoUri: '',
        });
        return;
      }

      const resultadoApi = await buscarProdutoPorCodigoBarras(codigoLimpo);
      if (!montadoRef.current) {
        return;
      }

      if (resultadoApi.encontrado) {
        const { conteudo, unidade } = extrairQuantidadeUnidadeDeTexto(
          resultadoApi.quantidadeSugerida
        );
        const cadastradoSimilar = encontrarProdutoNoCatalogo(
          {
            codigoBarras: codigoLimpo,
            nome: resultadoApi.nome,
            marca: resultadoApi.marca,
          },
          produtosCadastrados
        );

        setResultadoReconhecido({
          encontrado: true,
          nome: resultadoApi.nome,
          marca: resultadoApi.marca || '',
          conteudo: conteudo || cadastradoSimilar?.conteudoPadrao || null,
          unidade: unidade || cadastradoSimilar?.unidadePadrao || 'un',
          precoEtiqueta: null,
          codigoBarras: codigoLimpo,
          confianca: 'alta',
          observacao: resultadoApi.quantidadeSugerida
            ? `Encontrado no Open Food Facts (${resultadoApi.quantidadeSugerida}).`
            : 'Encontrado na base pública Open Food Facts.',
          origem: 'openfoodfacts',
          produtoCadastrado: cadastradoSimilar || null,
          fotoUri: '',
        });
        return;
      }

      setResultadoReconhecido({
        encontrado: true,
        nome: '',
        marca: '',
        conteudo: null,
        unidade: 'un',
        precoEtiqueta: null,
        codigoBarras: codigoLimpo,
        confianca: 'baixa',
        observacao:
          'Código lido, mas ainda não cadastrado no catálogo nem no Open Food Facts. Você pode cadastrá-lo agora ou tentar reconhecer o rótulo com IA.',
        origem: 'ean_novo',
        produtoCadastrado: null,
        fotoUri: '',
      });
    } catch (erro) {
      if (!montadoRef.current) {
        return;
      }
      setResultadoReconhecido({
        encontrado: true,
        nome: '',
        marca: '',
        conteudo: null,
        unidade: 'un',
        precoEtiqueta: null,
        codigoBarras: codigoLimpo,
        confianca: 'baixa',
        observacao:
          erro?.message ||
          'Código lido sem conexão com a base externa. Toque em "Usar no registro" para preencher manualmente.',
        origem: 'ean_novo',
        produtoCadastrado: null,
        fotoUri: '',
      });
    } finally {
      if (montadoRef.current) {
        setAnalisando(false);
        setMensagemAnalise('');
      }
    }
  }

  function usarProdutoNoRegistro() {
    if (!resultadoReconhecido) {
      return;
    }

    const cadastrado = resultadoReconhecido.produtoCadastrado;
    const chave = cadastrado?.chave || (cadastrado ? gerarChaveProduto(cadastrado) : '');

    // CONCEITO: Retorno via route.params — envia apenas dados serializáveis para a aba Registrar.
    navigation.navigate('AbasPrincipais', {
      screen: 'Registrar',
      params: {
        produtoReconhecido: {
          chave,
          codigoBarras: resultadoReconhecido.codigoBarras || cadastrado?.codigoBarras || '',
          nome: resultadoReconhecido.nome || cadastrado?.nome || '',
          marca: resultadoReconhecido.marca || cadastrado?.marca || '',
          conteudo: resultadoReconhecido.conteudo || cadastrado?.conteudoPadrao || '',
          unidade: resultadoReconhecido.unidade || cadastrado?.unidadePadrao || 'un',
          preco: resultadoReconhecido.precoEtiqueta || '',
          mercado: cadastrado?.ultimoMercado || '',
          origem: resultadoReconhecido.origem || 'ia',
          confianca: resultadoReconhecido.confianca || 'media',
          observacao: resultadoReconhecido.observacao || '',
        },
        reconhecidoEm: Date.now(),
      },
    });
  }

  function abrirHistoricoProduto() {
    const cadastrado = resultadoReconhecido?.produtoCadastrado;
    if (!cadastrado) {
      return;
    }
    const chaveProduto = cadastrado.chave || gerarChaveProduto(cadastrado);
    navigation.navigate('DetalheProduto', { chaveProduto });
  }

  // Comparação imediata se a IA leu o preço da etiqueta e o produto já existe no histórico.
  const comparacaoEtiqueta = useMemo(() => {
    const cadastrado = resultadoReconhecido?.produtoCadastrado;
    const precoEtiqueta = resultadoReconhecido?.precoEtiqueta;
    if (!cadastrado || !precoEtiqueta) {
      return null;
    }

    const conteudoUsado = resultadoReconhecido.conteudo || cadastrado.conteudoPadrao;
    const unidadeUsada = resultadoReconhecido.unidade || cadastrado.unidadePadrao;
    if (!conteudoUsado || !unidadeUsada) {
      return null;
    }

    const { precoBase, unidadeBase } = calcularPrecoBase(
      precoEtiqueta,
      conteudoUsado,
      unidadeUsada
    );
    if (!precoBase || unidadeBase !== cadastrado.unidadeBase || !cadastrado.ultimoPrecoBase) {
      return null;
    }

    const variacaoPct = Math.round(
      ((precoBase - cadastrado.ultimoPrecoBase) / cadastrado.ultimoPrecoBase) * 100
    );

    if (precoBase < cadastrado.menorPrecoBase) {
      return {
        tipo: 'economia',
        texto: `Novo melhor preço! (${formatarReais(precoBase)}/${unidadeBase})`,
      };
    }
    if (variacaoPct >= 5) {
      return {
        tipo: 'alta',
        texto: `${variacaoPct}% mais caro que sua última compra`,
      };
    }
    if (variacaoPct <= -5) {
      return {
        tipo: 'economia',
        texto: `${Math.abs(variacaoPct)}% mais barato que sua última compra`,
      };
    }
    return {
      tipo: 'estavel',
      texto: `Preço semelhante ao último registro (${variacaoPct >= 0 ? `+${variacaoPct}%` : `${variacaoPct}%`})`,
    };
  }, [resultadoReconhecido]);

  const badgeOrigem = useMemo(() => {
    if (!resultadoReconhecido) {
      return null;
    }
    switch (resultadoReconhecido.origem) {
      case 'ia':
        return {
          icone: 'sparkles-outline',
          texto: `Reconhecido por IA · ${CONFIANCA_ROTULO[resultadoReconhecido.confianca] || 'Média'}`,
          estilo: styles.badgeIa,
          cor: cores.primariaEscura,
        };
      case 'catalogo_ean':
        return {
          icone: 'checkmark-done-outline',
          texto: 'Reconhecido no seu catálogo (EAN)',
          estilo: styles.badgeSucesso,
          cor: cores.sucesso,
        };
      case 'openfoodfacts':
        return {
          icone: 'globe-outline',
          texto: 'Reconhecido via Open Food Facts (EAN)',
          estilo: styles.badgeIa,
          cor: cores.primariaEscura,
        };
      default:
        return {
          icone: 'barcode-outline',
          texto: 'Código de barras lido (novo item)',
          estilo: styles.badgeAviso,
          cor: cores.destaque,
        };
    }
  }, [resultadoReconhecido]);

  if (!permissao) {
    return (
      <SafeAreaView style={styles.centralizado} edges={['bottom']}>
        <ActivityIndicator size="large" color={cores.primaria} />
        <Text style={styles.textoCentral}>Verificando permissão da câmera...</Text>
      </SafeAreaView>
    );
  }

  if (!permissao.granted) {
    return (
      <SafeAreaView style={styles.centralizado} edges={['bottom']}>
        <View style={styles.iconePermissao}>
          <Ionicons name="camera-outline" size={40} color={cores.primaria} />
        </View>

        <Text style={styles.tituloPermissao}>Permissão de câmera necessária</Text>
        <Text style={styles.textoCentral}>
          Usamos a câmera para reconhecer produtos em destaque na prateleira e ler códigos de barras
          automaticamente.
        </Text>

        {permissao.canAskAgain ? (
          <Pressable
            onPress={solicitarPermissao}
            accessibilityRole="button"
            accessibilityLabel="Conceder permissão de acesso à câmera"
            style={({ pressed }) => [
              styles.botaoPrimario,
              pressed && styles.botaoPressionado,
            ]}
          >
            <Text style={styles.textoBotaoPrimario}>Permitir câmera</Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => Linking.openSettings()}
            accessibilityRole="button"
            accessibilityLabel="Abrir configurações do aparelho para liberar a câmera"
            style={({ pressed }) => [
              styles.botaoPrimario,
              pressed && styles.botaoPressionado,
            ]}
          >
            <Text style={styles.textoBotaoPrimario}>Abrir configurações</Text>
          </Pressable>
        )}

        <Pressable
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="Voltar para o formulário de registro"
          style={styles.botaoSecundario}
        >
          <Text style={styles.textoBotaoSecundario}>Voltar e digitar manualmente</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const translateYLinha = linhaScanAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [12, Math.max(24, dimensoesQuadro.altura - 16)],
  });

  return (
    <View style={styles.containerCamera}>
      {/* CameraView fica sempre como irmã do overlay para renderização consistente em Android e iOS. */}
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing="back"
        mode="picture"
        enableTorch={lanternaAtiva}
        onCameraReady={() => setCameraPronta(true)}
        barcodeScannerSettings={{
          barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'],
        }}
        onBarcodeScanned={
          modo === 'codigo' && !analisando && !resultadoReconhecido ? aoLerCodigoBarras : undefined
        }
      />

      {/* Congela a foto capturada enquanto a IA analisa ou enquanto o cartão em destaque é exibido. */}
      {fotoCapturadaUri ? (
        <Image
          source={{ uri: fotoCapturadaUri }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
      ) : null}

      {/* Máscara spotlight: escurece as bordas e deixa o produto enquadrado no centro em destaque. */}
      <View style={styles.camadaMascara} pointerEvents="none">
        <View style={styles.mascaraFlex} />
        <View style={styles.linhaCentralMascara}>
          <View style={styles.mascaraFlex} />
          <View
            style={[
              styles.janelaDestaque,
              {
                width: dimensoesQuadro.largura,
                height: dimensoesQuadro.altura,
              },
              resultadoReconhecido && styles.janelaDestaqueReconhecido,
            ]}
          >
            <View style={[styles.canto, styles.cantoTopoEsq]} />
            <View style={[styles.canto, styles.cantoTopoDir]} />
            <View style={[styles.canto, styles.cantoBaseEsq]} />
            <View style={[styles.canto, styles.cantoBaseDir]} />

            {modo === 'codigo' && !analisando && !resultadoReconhecido ? (
              <View style={styles.guiaLaserCodigo} />
            ) : null}

            {analisando ? (
              <Animated.View
                style={[
                  styles.linhaVarredura,
                  { transform: [{ translateY: translateYLinha }] },
                ]}
              />
            ) : null}
          </View>
          <View style={styles.mascaraFlex} />
        </View>
        <View style={styles.mascaraFlexInferior} />
      </View>

      <SafeAreaView style={styles.sobreposicao} edges={['bottom']}>
        {/* Barra superior: seletor de modo híbrido + lanterna */}
        <View style={styles.topoControles}>
          <View style={styles.seletorModos}>
            <Pressable
              onPress={() => alternarModo('produto')}
              accessibilityRole="button"
              accessibilityState={{ selected: modo === 'produto' }}
              accessibilityLabel="Modo reconhecer produto em destaque por foto com IA"
              style={[styles.abaModo, modo === 'produto' && styles.abaModoAtiva]}
            >
              <Ionicons
                name="sparkles-outline"
                size={15}
                color={modo === 'produto' ? cores.textoClaro : '#E2E8F0'}
              />
              <Text style={[styles.textoAbaModo, modo === 'produto' && styles.textoAbaModoAtiva]}>
                Produto (IA)
              </Text>
            </Pressable>

            <Pressable
              onPress={() => alternarModo('codigo')}
              accessibilityRole="button"
              accessibilityState={{ selected: modo === 'codigo' }}
              accessibilityLabel="Modo ler código de barras"
              style={[styles.abaModo, modo === 'codigo' && styles.abaModoAtiva]}
            >
              <Ionicons
                name="barcode-outline"
                size={16}
                color={modo === 'codigo' ? cores.textoClaro : '#E2E8F0'}
              />
              <Text style={[styles.textoAbaModo, modo === 'codigo' && styles.textoAbaModoAtiva]}>
                Código
              </Text>
            </Pressable>
          </View>

          <Pressable
            onPress={() => setLanternaAtiva((atual) => !atual)}
            accessibilityRole="button"
            accessibilityLabel={lanternaAtiva ? 'Desligar lanterna' : 'Ligar lanterna'}
            style={({ pressed }) => [
              styles.botaoLanterna,
              lanternaAtiva && styles.botaoLanternaAtiva,
              pressed && styles.botaoPressionado,
            ]}
          >
            <Ionicons
              name={lanternaAtiva ? 'flashlight' : 'flashlight-outline'}
              size={20}
              color={lanternaAtiva ? '#1A242F' : cores.textoClaro}
            />
          </Pressable>
        </View>

        {/* Dica contextual sobre o enquadramento em destaque */}
        {!resultadoReconhecido ? (
          <View style={styles.pilulaInstrucao}>
            {analisando ? (
              <ActivityIndicator size="small" color="#34D399" />
            ) : (
              <Ionicons
                name={modo === 'produto' ? 'scan-outline' : 'barcode-outline'}
                size={16}
                color="#34D399"
              />
            )}
            <Text style={styles.textoInstrucao}>
              {analisando
                ? mensagemAnalise || 'Analisando produto em destaque...'
                : modo === 'produto'
                ? 'Centralize o produto em destaque no quadro e toque em Reconhecer'
                : 'Aponte o quadro para o código de barras (EAN-13, EAN-8 ou UPC)'}
            </Text>
          </View>
        ) : (
          <View />
        )}

        {/* Área inferior: cartão do produto reconhecido em destaque OU controles de captura */}
        {resultadoReconhecido ? (
          <View style={styles.cartaoDestaqueContainer}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.cartaoDestaqueConteudo}
            >
              {badgeOrigem ? (
                <View style={[styles.badgeOrigem, badgeOrigem.estilo]}>
                  <Ionicons name={badgeOrigem.icone} size={14} color={badgeOrigem.cor} />
                  <Text style={[styles.textoBadgeOrigem, { color: badgeOrigem.cor }]}>
                    {badgeOrigem.texto}
                  </Text>
                </View>
              ) : null}

              <View style={styles.cabecalhoProdutoReconhecido}>
                {resultadoReconhecido.fotoUri ? (
                  <Image
                    source={{ uri: resultadoReconhecido.fotoUri }}
                    style={styles.miniaturaProduto}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={styles.iconeMiniatura}>
                    <Ionicons
                      name={resultadoReconhecido.origem === 'ia' ? 'cube-outline' : 'barcode-outline'}
                      size={28}
                      color={cores.primaria}
                    />
                  </View>
                )}

                <View style={styles.infoProdutoReconhecido}>
                  <Text style={styles.nomeReconhecido} numberOfLines={2}>
                    {resultadoReconhecido.nome ||
                      resultadoReconhecido.produtoCadastrado?.nome ||
                      'Produto sem nome identificado'}
                  </Text>

                  {resultadoReconhecido.marca || resultadoReconhecido.produtoCadastrado?.marca ? (
                    <Text style={styles.marcaReconhecida} numberOfLines={1}>
                      Marca: {resultadoReconhecido.marca || resultadoReconhecido.produtoCadastrado?.marca}
                    </Text>
                  ) : null}

                  <View style={styles.linhaChipsMeta}>
                    {resultadoReconhecido.conteudo ? (
                      <View style={styles.chipMeta}>
                        <Text style={styles.textoChipMeta}>
                          {String(resultadoReconhecido.conteudo).replace('.', ',')}{' '}
                          {resultadoReconhecido.unidade || 'un'}
                        </Text>
                      </View>
                    ) : null}

                    {resultadoReconhecido.codigoBarras ? (
                      <View style={styles.chipMeta}>
                        <Ionicons name="barcode-outline" size={12} color={cores.textoSecundario} />
                        <Text style={styles.textoChipMeta}>{resultadoReconhecido.codigoBarras}</Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </View>

              {resultadoReconhecido.precoEtiqueta ? (
                <View style={styles.blocoPrecoEtiqueta}>
                  <Ionicons name="pricetag" size={16} color={cores.destaque} />
                  <View style={styles.blocoPrecoEtiquetaTexto}>
                    <Text style={styles.tituloPrecoEtiqueta}>
                      Preço lido na etiqueta: {formatarReais(resultadoReconhecido.precoEtiqueta)}
                    </Text>
                    {comparacaoEtiqueta ? (
                      <Text
                        style={[
                          styles.subtituloPrecoEtiqueta,
                          comparacaoEtiqueta.tipo === 'alta' && styles.textoAlta,
                          comparacaoEtiqueta.tipo === 'economia' && styles.textoQueda,
                        ]}
                      >
                        {comparacaoEtiqueta.texto}
                      </Text>
                    ) : null}
                  </View>
                </View>
              ) : null}

              {resultadoReconhecido.produtoCadastrado ? (
                <View style={styles.blocoHistoricoEncontrado}>
                  <View style={styles.topoHistoricoEncontrado}>
                    <Ionicons name="analytics-outline" size={16} color={cores.primariaEscura} />
                    <Text style={styles.tituloHistoricoEncontrado}>
                      Encontrado no seu histórico ({resultadoReconhecido.produtoCadastrado.totalRegistros}{' '}
                      {resultadoReconhecido.produtoCadastrado.totalRegistros === 1
                        ? 'registro'
                        : 'registros'}
                      )
                    </Text>
                  </View>

                  <Text style={styles.linhaHistorico}>
                    Último preço:{' '}
                    <Text style={styles.negrito}>
                      {formatarReais(resultadoReconhecido.produtoCadastrado.ultimoPreco)}
                    </Text>{' '}
                    em {resultadoReconhecido.produtoCadastrado.ultimoMercado} (
                    {formatarDataBR(resultadoReconhecido.produtoCadastrado.ultimaData)})
                  </Text>

                  <Text style={styles.linhaHistorico}>
                    Melhor preço:{' '}
                    <Text style={styles.textoMelhor}>
                      {formatarReais(resultadoReconhecido.produtoCadastrado.menorPrecoBase)}/
                      {resultadoReconhecido.produtoCadastrado.unidadeBase}
                    </Text>{' '}
                    em {resultadoReconhecido.produtoCadastrado.melhorMercado}
                  </Text>
                </View>
              ) : (
                <View style={styles.blocoProdutoNovo}>
                  <Ionicons name="sparkles-outline" size={15} color={cores.primaria} />
                  <Text style={styles.textoProdutoNovo}>
                    {resultadoReconhecido.observacao ||
                      'Produto novo — pronto para cadastrar no seu histórico.'}
                  </Text>
                </View>
              )}

              <Pressable
                onPress={usarProdutoNoRegistro}
                accessibilityRole="button"
                accessibilityLabel="Usar produto reconhecido no formulário de registro"
                style={({ pressed }) => [
                  styles.botaoAcaoUsar,
                  pressed && styles.botaoPressionado,
                ]}
              >
                <Ionicons name="checkmark-circle-outline" size={20} color={cores.textoClaro} />
                <Text style={styles.textoBotaoUsar}>Usar no registro</Text>
              </Pressable>

              <View style={styles.linhaAcoesSecundariasCard}>
                {resultadoReconhecido.produtoCadastrado ? (
                  <Pressable
                    onPress={abrirHistoricoProduto}
                    accessibilityRole="button"
                    accessibilityLabel="Ver histórico completo deste produto"
                    style={({ pressed }) => [
                      styles.botaoSecundarioCard,
                      pressed && styles.botaoPressionado,
                    ]}
                  >
                    <Ionicons name="time-outline" size={17} color={cores.primariaEscura} />
                    <Text style={styles.textoBotaoSecundarioCard}>Ver histórico</Text>
                  </Pressable>
                ) : resultadoReconhecido.origem === 'ean_novo' && iaConfigurada ? (
                  <Pressable
                    onPress={() => reiniciarLeitura('produto')}
                    accessibilityRole="button"
                    accessibilityLabel="Reconhecer o rótulo deste produto com IA"
                    style={({ pressed }) => [
                      styles.botaoSecundarioCard,
                      pressed && styles.botaoPressionado,
                    ]}
                  >
                    <Ionicons name="sparkles-outline" size={17} color={cores.primariaEscura} />
                    <Text style={styles.textoBotaoSecundarioCard}>Ler rótulo (IA)</Text>
                  </Pressable>
                ) : null}

                <Pressable
                  onPress={() => reiniciarLeitura()}
                  accessibilityRole="button"
                  accessibilityLabel="Ler outro produto com a câmera"
                  style={({ pressed }) => [
                    styles.botaoLerNovamente,
                    pressed && styles.botaoPressionado,
                  ]}
                >
                  <Ionicons name="refresh-outline" size={17} color={cores.texto} />
                  <Text style={styles.textoBotaoLerNovamente}>Ler novamente</Text>
                </Pressable>
              </View>
            </ScrollView>
          </View>
        ) : (
          <View style={styles.areaInferiorControles}>
            {avisoCamera ? (
              <View
                style={[
                  styles.cartaoAviso,
                  avisoCamera.tipo === 'erro' && styles.cartaoAvisoErro,
                ]}
              >
                <View style={styles.cabecalhoAviso}>
                  <Ionicons
                    name={
                      avisoCamera.tipo === 'config'
                        ? 'key-outline'
                        : avisoCamera.tipo === 'erro'
                        ? 'alert-circle-outline'
                        : 'information-circle-outline'
                    }
                    size={18}
                    color={avisoCamera.tipo === 'erro' ? cores.erro : cores.destaque}
                  />
                  <Text style={styles.tituloAviso}>{avisoCamera.titulo}</Text>
                </View>
                <Text style={styles.textoAviso}>{avisoCamera.mensagem}</Text>

                {avisoCamera.tipo === 'config' ? (
                  <Pressable
                    onPress={() => alternarModo('codigo')}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.botaoTrocarCodigo,
                      pressed && styles.botaoPressionado,
                    ]}
                  >
                    <Ionicons name="barcode-outline" size={16} color={cores.textoClaro} />
                    <Text style={styles.textoBotaoTrocarCodigo}>Usar código de barras</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            <View style={styles.linhaControlesInferiores}>
              <Pressable
                onPress={() => navigation.goBack()}
                accessibilityRole="button"
                accessibilityLabel="Cancelar e voltar"
                style={({ pressed }) => [
                  styles.botaoCancelar,
                  pressed && styles.botaoPressionado,
                ]}
              >
                <Ionicons name="close" size={20} color={cores.textoClaro} />
                <Text style={styles.textoBotaoCancelar}>Cancelar</Text>
              </Pressable>

              {modo === 'produto' ? (
                <Pressable
                  onPress={capturarEReconhecerProduto}
                  disabled={analisando}
                  accessibilityRole="button"
                  accessibilityLabel="Capturar e reconhecer o produto em destaque"
                  style={({ pressed }) => [
                    styles.botaoCapturar,
                    analisando && styles.botaoDesabilitado,
                    pressed && styles.botaoPressionado,
                  ]}
                >
                  {analisando ? (
                    <ActivityIndicator size="small" color={cores.textoClaro} />
                  ) : (
                    <Ionicons name="camera" size={20} color={cores.textoClaro} />
                  )}
                  <Text style={styles.textoBotaoCapturar}>
                    {analisando ? 'Reconhecendo...' : 'Reconhecer produto'}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  centralizado: {
    flex: 1,
    backgroundColor: cores.fundo,
    alignItems: 'center',
    justifyContent: 'center',
    padding: espacamentos.xl,
  },
  iconePermissao: {
    width: 80,
    height: 80,
    borderRadius: bordas.pilula,
    backgroundColor: cores.primariaClara,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: espacamentos.md,
  },
  tituloPermissao: {
    fontSize: tipografia.subtitulo,
    fontWeight: '700',
    color: cores.texto,
    textAlign: 'center',
    marginBottom: espacamentos.sm,
  },
  textoCentral: {
    fontSize: tipografia.corpo,
    color: cores.textoSecundario,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: espacamentos.lg,
  },
  botaoPrimario: {
    minHeight: TAMANHO_MINIMO_TOQUE,
    paddingHorizontal: espacamentos.xl,
    borderRadius: bordas.media,
    backgroundColor: cores.primaria,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: espacamentos.xs,
  },
  textoBotaoPrimario: {
    color: cores.textoClaro,
    fontSize: tipografia.corpo,
    fontWeight: '700',
  },
  botaoSecundario: {
    marginTop: espacamentos.md,
    minHeight: TAMANHO_MINIMO_TOQUE,
    paddingHorizontal: espacamentos.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoBotaoSecundario: {
    color: cores.primaria,
    fontSize: tipografia.pequeno,
    fontWeight: '700',
  },
  containerCamera: {
    flex: 1,
    backgroundColor: '#000000',
  },
  camadaMascara: {
    ...StyleSheet.absoluteFillObject,
  },
  mascaraFlex: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
  },
  mascaraFlexInferior: {
    flex: 1.35,
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
  },
  linhaCentralMascara: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  janelaDestaque: {
    borderRadius: bordas.grande,
    borderWidth: 1.5,
    borderColor: 'rgba(52, 211, 153, 0.55)',
    backgroundColor: 'transparent',
    overflow: 'hidden',
    position: 'relative',
  },
  janelaDestaqueReconhecido: {
    borderColor: '#34D399',
    borderWidth: 2.5,
  },
  canto: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderColor: '#34D399',
  },
  cantoTopoEsq: {
    top: -1,
    left: -1,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: bordas.grande,
  },
  cantoTopoDir: {
    top: -1,
    right: -1,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: bordas.grande,
  },
  cantoBaseEsq: {
    bottom: -1,
    left: -1,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: bordas.grande,
  },
  cantoBaseDir: {
    bottom: -1,
    right: -1,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: bordas.grande,
  },
  guiaLaserCodigo: {
    position: 'absolute',
    left: 16,
    right: 16,
    top: '50%',
    height: 2,
    backgroundColor: 'rgba(52, 211, 153, 0.85)',
  },
  linhaVarredura: {
    position: 'absolute',
    left: 10,
    right: 10,
    height: 3,
    borderRadius: bordas.pilula,
    backgroundColor: '#34D399',
    shadowColor: '#34D399',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 8,
    elevation: 4,
  },
  sobreposicao: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-between',
    paddingHorizontal: espacamentos.lg,
    paddingTop: espacamentos.md,
    paddingBottom: espacamentos.lg,
  },
  topoControles: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espacamentos.sm,
  },
  seletorModos: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    borderRadius: bordas.pilula,
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  abaModo: {
    flex: 1,
    minHeight: 38,
    borderRadius: bordas.pilula,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: espacamentos.sm,
  },
  abaModoAtiva: {
    backgroundColor: cores.primaria,
  },
  textoAbaModo: {
    fontSize: tipografia.pequeno,
    fontWeight: '700',
    color: '#E2E8F0',
  },
  textoAbaModoAtiva: {
    color: cores.textoClaro,
  },
  botaoLanterna: {
    width: TAMANHO_MINIMO_TOQUE,
    height: TAMANHO_MINIMO_TOQUE,
    borderRadius: bordas.pilula,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoLanternaAtiva: {
    backgroundColor: '#FDE68A',
    borderColor: '#F59E0B',
  },
  pilulaInstrucao: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacamentos.sm,
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    paddingHorizontal: espacamentos.md,
    paddingVertical: espacamentos.sm,
    borderRadius: bordas.pilula,
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.35)',
    marginTop: espacamentos.xs,
    maxWidth: '96%',
  },
  textoInstrucao: {
    color: cores.textoClaro,
    fontSize: tipografia.micro,
    fontWeight: '600',
    flexShrink: 1,
  },
  areaInferiorControles: {
    gap: espacamentos.md,
  },
  cartaoAviso: {
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: bordas.media,
    padding: espacamentos.md,
    borderLeftWidth: 4,
    borderLeftColor: cores.destaque,
    gap: espacamentos.xs,
  },
  cartaoAvisoErro: {
    borderLeftColor: cores.erro,
  },
  cabecalhoAviso: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tituloAviso: {
    fontSize: tipografia.pequeno,
    fontWeight: '800',
    color: cores.texto,
  },
  textoAviso: {
    fontSize: tipografia.micro,
    color: cores.textoSecundario,
    lineHeight: 18,
  },
  botaoTrocarCodigo: {
    marginTop: espacamentos.xs,
    alignSelf: 'flex-start',
    minHeight: 36,
    paddingHorizontal: espacamentos.md,
    borderRadius: bordas.pilula,
    backgroundColor: cores.primaria,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  textoBotaoTrocarCodigo: {
    color: cores.textoClaro,
    fontSize: tipografia.micro,
    fontWeight: '700',
  },
  linhaControlesInferiores: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espacamentos.sm,
  },
  botaoCancelar: {
    minHeight: 50,
    paddingHorizontal: espacamentos.lg,
    borderRadius: bordas.pilula,
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  textoBotaoCancelar: {
    color: cores.textoClaro,
    fontSize: tipografia.pequeno,
    fontWeight: '700',
  },
  botaoCapturar: {
    flex: 1,
    minHeight: 50,
    paddingHorizontal: espacamentos.lg,
    borderRadius: bordas.pilula,
    backgroundColor: cores.primaria,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espacamentos.sm,
    borderWidth: 2,
    borderColor: '#34D399',
  },
  textoBotaoCapturar: {
    color: cores.textoClaro,
    fontSize: tipografia.corpo,
    fontWeight: '800',
  },
  cartaoDestaqueContainer: {
    backgroundColor: cores.superficie,
    borderRadius: bordas.grande,
    maxHeight: '62%',
    borderWidth: 1,
    borderColor: cores.borda,
    ...sombras.cartao,
  },
  cartaoDestaqueConteudo: {
    padding: espacamentos.md,
    gap: espacamentos.sm,
  },
  badgeOrigem: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: espacamentos.sm,
    paddingVertical: 4,
    borderRadius: bordas.pilula,
  },
  badgeIa: {
    backgroundColor: cores.primariaClara,
  },
  badgeSucesso: {
    backgroundColor: cores.sucessoClaro,
  },
  badgeAviso: {
    backgroundColor: cores.destaqueClaro,
  },
  textoBadgeOrigem: {
    fontSize: 11,
    fontWeight: '800',
  },
  cabecalhoProdutoReconhecido: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacamentos.md,
  },
  miniaturaProduto: {
    width: 64,
    height: 64,
    borderRadius: bordas.media,
    backgroundColor: cores.fundo,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  iconeMiniatura: {
    width: 64,
    height: 64,
    borderRadius: bordas.media,
    backgroundColor: cores.primariaClara,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoProdutoReconhecido: {
    flex: 1,
    gap: 3,
  },
  nomeReconhecido: {
    fontSize: tipografia.subtitulo,
    fontWeight: '800',
    color: cores.texto,
  },
  marcaReconhecida: {
    fontSize: tipografia.pequeno,
    color: cores.textoSecundario,
    fontWeight: '600',
  },
  linhaChipsMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  chipMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: cores.fundo,
    borderRadius: bordas.pequena,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: cores.bordaSuave,
  },
  textoChipMeta: {
    fontSize: 11,
    fontWeight: '700',
    color: cores.textoSecundario,
  },
  blocoPrecoEtiqueta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacamentos.sm,
    backgroundColor: cores.destaqueClaro,
    borderRadius: bordas.media,
    padding: espacamentos.sm,
  },
  blocoPrecoEtiquetaTexto: {
    flex: 1,
  },
  tituloPrecoEtiqueta: {
    fontSize: tipografia.pequeno,
    fontWeight: '800',
    color: cores.texto,
  },
  subtituloPrecoEtiqueta: {
    fontSize: tipografia.micro,
    fontWeight: '700',
    color: cores.textoSecundario,
    marginTop: 1,
  },
  textoAlta: {
    color: cores.erro,
  },
  textoQueda: {
    color: cores.sucesso,
  },
  blocoHistoricoEncontrado: {
    backgroundColor: cores.fundo,
    borderRadius: bordas.media,
    padding: espacamentos.sm,
    borderWidth: 1,
    borderColor: cores.primaria,
    gap: 3,
  },
  topoHistoricoEncontrado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 2,
  },
  tituloHistoricoEncontrado: {
    fontSize: tipografia.micro,
    fontWeight: '800',
    color: cores.primariaEscura,
  },
  linhaHistorico: {
    fontSize: tipografia.micro,
    color: cores.texto,
    lineHeight: 17,
  },
  negrito: {
    fontWeight: '700',
  },
  textoMelhor: {
    fontWeight: '800',
    color: cores.sucesso,
  },
  blocoProdutoNovo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacamentos.xs,
    backgroundColor: cores.fundo,
    borderRadius: bordas.media,
    padding: espacamentos.sm,
  },
  textoProdutoNovo: {
    flex: 1,
    fontSize: tipografia.micro,
    color: cores.textoSecundario,
    lineHeight: 17,
  },
  botaoAcaoUsar: {
    minHeight: TAMANHO_MINIMO_TOQUE,
    borderRadius: bordas.media,
    backgroundColor: cores.primaria,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espacamentos.xs,
    paddingHorizontal: espacamentos.lg,
  },
  textoBotaoUsar: {
    color: cores.textoClaro,
    fontSize: tipografia.corpo,
    fontWeight: '800',
  },
  linhaAcoesSecundariasCard: {
    flexDirection: 'row',
    gap: espacamentos.sm,
  },
  botaoSecundarioCard: {
    flex: 1,
    minHeight: TAMANHO_MINIMO_TOQUE,
    borderRadius: bordas.media,
    backgroundColor: cores.primariaClara,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: espacamentos.sm,
  },
  textoBotaoSecundarioCard: {
    color: cores.primariaEscura,
    fontSize: tipografia.pequeno,
    fontWeight: '700',
  },
  botaoLerNovamente: {
    flex: 1,
    minHeight: TAMANHO_MINIMO_TOQUE,
    borderRadius: bordas.media,
    backgroundColor: cores.fundo,
    borderWidth: 1,
    borderColor: cores.borda,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: espacamentos.sm,
  },
  textoBotaoLerNovamente: {
    color: cores.texto,
    fontSize: tipografia.pequeno,
    fontWeight: '700',
  },
  botaoPressionado: {
    opacity: 0.85,
  },
  botaoDesabilitado: {
    opacity: 0.65,
  },
});
