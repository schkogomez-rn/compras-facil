/**
 * Arquivo: src/screens/LeitorCodigoScreen.js
 * Papel na arquitetura: Tela de Câmera Inteligente (híbrida) para:
 * 1) Reconhecer produtos visualmente + leitura de textos (OCR) via Gemini Vision,
 *    deduzindo nome, marca/fabricante, peso/unidade, preço em etiqueta e mercado;
 * 2) Ler códigos de barras (EAN-13, EAN-8, UPC-A e UPC-E) com consulta ao catálogo
 *    e Open Food Facts + vinculação automática a produtos semelhantes já cadastrados;
 * 3) Exibir cartão objetivo do produto reconhecido em destaque sobre a câmera.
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
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCompras } from '../context/ComprasContext';
import { buscarProdutoPorCodigoBarras } from '../services/openFoodFacts';
import {
  encontrarProdutoNoCatalogo,
  encontrarProdutosSemelhantesNoCatalogo,
  extrairQuantidadeUnidadeDeTexto,
  geminiEstaConfigurado,
  mesclarDadosComProdutoSemelhante,
  reconhecerProdutoPorImagem,
} from '../services/reconhecimentoProduto';
import {
  bordas,
  cores,
  espacamentos,
  estilosTipografia,
  sombras,
  TAMANHO_MINIMO_TOQUE,
  tipografia,
} from '../theme';
import {
  calcularPrecoBase,
  formatarReais,
  gerarChaveProduto,
} from '../utils/preco';

const CONFIANCA_ROTULO = {
  alta: 'Alta',
  media: 'Média',
  baixa: 'Baixa',
};

const NIVEIS_ZOOM = [
  { rotulo: '1x', valor: 0 },
  { rotulo: '1.5x', valor: 0.14 },
  { rotulo: '2x', valor: 0.3 },
];

export function LeitorCodigoScreen({ navigation, route }) {
  const modoInicial = route?.params?.modoInicial === 'codigo' ? 'codigo' : 'produto';

  const { produtosCadastrados, mercados, buscarCatalogoPorCodigoBarras } = useCompras();
  const [permissao, solicitarPermissao] = useCameraPermissions();
  const { width: larguraTela, height: alturaTela } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [modo, setModo] = useState(modoInicial); // 'produto' | 'codigo'
  const [lanternaAtiva, setLanternaAtiva] = useState(false);
  const [indiceZoom, setIndiceZoom] = useState(0);
  const [cameraPronta, setCameraPronta] = useState(false);
  const [analisando, setAnalisando] = useState(false);
  const [mensagemAnalise, setMensagemAnalise] = useState('');
  const [fotoCapturadaUri, setFotoCapturadaUri] = useState('');
  const [codigoBarrasPendente, setCodigoBarrasPendente] = useState('');
  const [resultadoReconhecido, setResultadoReconhecido] = useState(null);
  const [avisoCamera, setAvisoCamera] = useState(null);

  const cameraRef = useRef(null);
  const montadoRef = useRef(true);
  const bloqueioLeituraRef = useRef(false);
  const linhaScanAnim = useRef(new Animated.Value(0)).current;

  const iaConfigurada = geminiEstaConfigurado();

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
    };
  }, []);

  const dimensoesQuadro = useMemo(() => {
    if (modo === 'codigo') {
      return {
        largura: Math.min(Math.round(larguraTela * 0.84), 340),
        altura: 140,
      };
    }
    return {
      largura: Math.min(Math.round(larguraTela * 0.74), 290),
      altura: Math.min(Math.round(alturaTela * 0.34), 260),
    };
  }, [alturaTela, larguraTela, modo]);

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
          duration: 1200,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(linhaScanAnim, {
          toValue: 0,
          duration: 1200,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    animacao.start();
    return () => animacao.stop();
  }, [analisando, linhaScanAnim]);

  function reiniciarLeitura(novoModo, opcoes = {}) {
    bloqueioLeituraRef.current = false;
    setAnalisando(false);
    setMensagemAnalise('');
    setFotoCapturadaUri('');
    setResultadoReconhecido(null);
    setAvisoCamera(null);
    if (opcoes.manterCodigoBarras) {
      setCodigoBarrasPendente(opcoes.manterCodigoBarras);
    } else if (!opcoes.preservarPendente) {
      setCodigoBarrasPendente('');
    }
    if (novoModo) {
      setModo(novoModo);
    }
  }

  function alternarModo(novoModo) {
    if (novoModo === modo || analisando) {
      return;
    }
    reiniciarLeitura(novoModo, { preservarPendente: novoModo === 'produto' });
  }

  function selecionarProdutoSemelhanteNoCard(itemSemelhante) {
    if (!resultadoReconhecido || !itemSemelhante) {
      return;
    }
    const mesclado = mesclarDadosComProdutoSemelhante(
      {
        ...resultadoReconhecido,
        preco: resultadoReconhecido.precoEtiqueta,
      },
      itemSemelhante
    );

    setResultadoReconhecido((atual) =>
      atual
        ? {
            ...atual,
            nome: mesclado.nome,
            marca: mesclado.marca,
            fabricante: mesclado.fabricante,
            conteudo: mesclado.conteudo,
            unidade: mesclado.unidade,
            codigoBarras: mesclado.codigoBarras,
            mercado: mesclado.mercado,
            produtoCadastrado: itemSemelhante,
            camposPreenchidos: mesclado.camposPreenchidos,
            completouComSemelhante: mesclado.completouComSemelhante,
          }
        : atual
    );
  }

  async function capturarEReconhecerProduto() {
    if (analisando || bloqueioLeituraRef.current) {
      return;
    }

    if (!iaConfigurada) {
      setAvisoCamera({
        tipo: 'config',
        titulo: 'Chave Gemini ausente',
        mensagem:
          'Adicione EXPO_PUBLIC_GEMINI_API_KEY no arquivo .env e reinicie o Expo, ou use o modo Código.',
      });
      return;
    }

    if (!cameraRef.current || !cameraPronta) {
      setAvisoCamera({
        tipo: 'erro',
        titulo: 'Câmera iniciando',
        mensagem: 'Aguarde a imagem focar e tente novamente.',
      });
      return;
    }

    bloqueioLeituraRef.current = true;
    setAvisoCamera(null);
    setResultadoReconhecido(null);
    setAnalisando(true);
    setMensagemAnalise('Capturando imagem...');

    try {
      const foto = await cameraRef.current.takePictureAsync({
        quality: 0.78,
        base64: true,
        shutterSound: false,
      });

      if (!montadoRef.current) {
        return;
      }

      const base64 =
        foto?.base64 ||
        (typeof foto?.uri === 'string' && foto.uri.startsWith('data:') ? foto.uri : '');

      if (!base64) {
        throw new Error('Não foi possível capturar a imagem. Tente novamente.');
      }

      if (foto?.uri) {
        setFotoCapturadaUri(foto.uri);
      }

      setMensagemAnalise('Lendo rótulo e dados...');
      const reconhecimento = await reconhecerProdutoPorImagem(
        base64,
        produtosCadastrados,
        mercados
      );

      if (!montadoRef.current) {
        return;
      }

      if (!reconhecimento.encontrado) {
        setFotoCapturadaUri('');
        setAvisoCamera({
          tipo: 'aviso',
          titulo: 'Produto não identificado',
          mensagem: 'Aproxime o rótulo dentro do quadro e tente novamente.',
        });
        bloqueioLeituraRef.current = false;
        return;
      }

      const eanCombinado = reconhecimento.codigoBarras || codigoBarrasPendente || '';
      let nomeFinal = reconhecimento.nome || '';
      let marcaFinal = reconhecimento.marca || '';
      let conteudoFinal = reconhecimento.conteudo || null;
      let unidadeFinal = reconhecimento.unidade || '';
      let produtoCadastrado = reconhecimento.produtoCadastrado || null;

      if (eanCombinado.length >= 8) {
        if (!produtoCadastrado) {
          setMensagemAnalise('Consultando código EAN...');
          const noCatalogoEan = await buscarCatalogoPorCodigoBarras(eanCombinado);
          if (montadoRef.current && noCatalogoEan) {
            produtoCadastrado = noCatalogoEan;
          }
        }

        if (!produtoCadastrado) {
          try {
            const dadosOff = await buscarProdutoPorCodigoBarras(eanCombinado);
            if (montadoRef.current && dadosOff?.encontrado) {
              if (!nomeFinal && dadosOff.nome) nomeFinal = dadosOff.nome;
              if (!marcaFinal && dadosOff.marca) marcaFinal = dadosOff.marca;
              if ((!conteudoFinal || !unidadeFinal) && dadosOff.quantidadeSugerida) {
                const extraidoOff = extrairQuantidadeUnidadeDeTexto(dadosOff.quantidadeSugerida);
                if (!conteudoFinal && extraidoOff.conteudo) conteudoFinal = extraidoOff.conteudo;
                if (!unidadeFinal && extraidoOff.unidade) unidadeFinal = extraidoOff.unidade;
              }
            }
          } catch {
            // Mantém os dados extraídos da imagem se o Open Food Facts falhar.
          }
        }
      }

      if (!montadoRef.current) {
        return;
      }

      const semelhantes = encontrarProdutosSemelhantesNoCatalogo(
        {
          codigoBarras: eanCombinado,
          nome: nomeFinal,
          marca: marcaFinal,
          fabricante: reconhecimento.fabricante || '',
          textosLidos: reconhecimento.textosLidos || [],
          unidade: unidadeFinal,
        },
        produtosCadastrados,
        4
      );

      if (
        !produtoCadastrado &&
        semelhantes[0] &&
        (semelhantes[0].tipoCorrespondencia === 'ean_exato' || semelhantes[0].pontuacao >= 0.48)
      ) {
        produtoCadastrado = semelhantes[0].produto;
      }

      const mesclado = mesclarDadosComProdutoSemelhante(
        {
          nome: nomeFinal,
          marca: marcaFinal,
          fabricante: reconhecimento.fabricante || '',
          conteudo: conteudoFinal,
          unidade: unidadeFinal,
          codigoBarras: eanCombinado,
          mercado: reconhecimento.mercado || '',
          precoEtiqueta: reconhecimento.precoEtiqueta,
        },
        produtoCadastrado
      );

      setCodigoBarrasPendente('');
      setResultadoReconhecido({
        ...reconhecimento,
        nome: mesclado.nome,
        marca: mesclado.marca,
        fabricante: mesclado.fabricante,
        conteudo: mesclado.conteudo,
        unidade: mesclado.unidade,
        codigoBarras: mesclado.codigoBarras,
        mercado: mesclado.mercado,
        camposPreenchidos: mesclado.camposPreenchidos,
        completouComSemelhante: mesclado.completouComSemelhante,
        fotoUri: foto?.uri || '',
        produtoCadastrado: produtoCadastrado || null,
        produtosSemelhantes: semelhantes,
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
            ? 'Chave Gemini ausente'
            : 'Falha na leitura',
        mensagem: erro?.message || 'Não foi possível ler o produto agora. Tente novamente.',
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
    setMensagemAnalise(`Consultando ${codigoLimpo}...`);

    try {
      const noCatalogo = await buscarCatalogoPorCodigoBarras(codigoLimpo);
      if (!montadoRef.current) {
        return;
      }

      if (noCatalogo) {
        const cadastradoCompleto =
          encontrarProdutoNoCatalogo({ codigoBarras: codigoLimpo }, produtosCadastrados) ||
          noCatalogo;
        const mescladoCat = mesclarDadosComProdutoSemelhante(
          { codigoBarras: codigoLimpo },
          cadastradoCompleto
        );

        setResultadoReconhecido({
          encontrado: true,
          nome: mescladoCat.nome,
          marca: mescladoCat.marca,
          fabricante: '',
          conteudo: mescladoCat.conteudo,
          unidade: mescladoCat.unidade,
          mercado: mescladoCat.mercado,
          precoEtiqueta: null,
          codigoBarras: codigoLimpo,
          confianca: 'alta',
          observacao: 'Encontrado no seu catálogo.',
          origem: 'catalogo_ean',
          produtoCadastrado: cadastradoCompleto,
          produtosSemelhantes: [
            { produto: cadastradoCompleto, pontuacao: 1, tipoCorrespondencia: 'ean_exato' },
          ],
          camposPreenchidos: mescladoCat.camposPreenchidos,
          completouComSemelhante: true,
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
        const semelhantes = encontrarProdutosSemelhantesNoCatalogo(
          {
            codigoBarras: codigoLimpo,
            nome: resultadoApi.nome,
            marca: resultadoApi.marca,
            unidade,
          },
          produtosCadastrados,
          4
        );
        const cadastradoSimilar =
          semelhantes[0] && semelhantes[0].pontuacao >= 0.48 ? semelhantes[0].produto : null;

        const mescladoOff = mesclarDadosComProdutoSemelhante(
          {
            codigoBarras: codigoLimpo,
            nome: resultadoApi.nome,
            marca: resultadoApi.marca || '',
            conteudo,
            unidade,
          },
          cadastradoSimilar
        );

        setResultadoReconhecido({
          encontrado: true,
          nome: mescladoOff.nome,
          marca: mescladoOff.marca,
          fabricante: '',
          conteudo: mescladoOff.conteudo,
          unidade: mescladoOff.unidade,
          mercado: mescladoOff.mercado,
          precoEtiqueta: null,
          codigoBarras: codigoLimpo,
          confianca: 'alta',
          observacao: cadastradoSimilar
            ? 'Combinado com produto semelhante cadastrado.'
            : 'Encontrado no Open Food Facts.',
          origem: 'openfoodfacts',
          produtoCadastrado: cadastradoSimilar || null,
          produtosSemelhantes: semelhantes,
          camposPreenchidos: mescladoOff.camposPreenchidos,
          completouComSemelhante: mescladoOff.completouComSemelhante,
          fotoUri: '',
        });
        return;
      }

      setResultadoReconhecido({
        encontrado: true,
        nome: '',
        marca: '',
        fabricante: '',
        conteudo: null,
        unidade: 'un',
        mercado: '',
        precoEtiqueta: null,
        codigoBarras: codigoLimpo,
        confianca: 'baixa',
        observacao: 'Código novo. Fotografe o rótulo com IA ou cadastre manualmente.',
        origem: 'ean_novo',
        produtoCadastrado: null,
        produtosSemelhantes: [],
        camposPreenchidos: ['código de barras'],
        completouComSemelhante: false,
        fotoUri: '',
      });
    } catch {
      if (!montadoRef.current) {
        return;
      }
      setResultadoReconhecido({
        encontrado: true,
        nome: '',
        marca: '',
        fabricante: '',
        conteudo: null,
        unidade: 'un',
        mercado: '',
        precoEtiqueta: null,
        codigoBarras: codigoLimpo,
        confianca: 'baixa',
        observacao: 'Código lido offline. Toque em "Usar no registro" para completar.',
        origem: 'ean_novo',
        produtoCadastrado: null,
        produtosSemelhantes: [],
        camposPreenchidos: ['código de barras'],
        completouComSemelhante: false,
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
    const mescladoFinal = mesclarDadosComProdutoSemelhante(
      {
        ...resultadoReconhecido,
        preco: resultadoReconhecido.precoEtiqueta,
      },
      cadastrado
    );
    const chave = mescladoFinal.chave || (cadastrado ? gerarChaveProduto(cadastrado) : '');

    navigation.navigate('AbasPrincipais', {
      screen: 'Registrar',
      params: {
        produtoReconhecido: {
          chave,
          codigoBarras: mescladoFinal.codigoBarras,
          nome: mescladoFinal.nome,
          marca: mescladoFinal.marca,
          fabricante: mescladoFinal.fabricante || resultadoReconhecido.fabricante || '',
          textosLidos: Array.isArray(resultadoReconhecido.textosLidos)
            ? resultadoReconhecido.textosLidos.slice(0, 8)
            : [],
          conteudo: mescladoFinal.conteudo || '',
          unidade: mescladoFinal.unidade || 'un',
          preco: mescladoFinal.preco || '',
          mercado: mescladoFinal.mercado,
          origem: resultadoReconhecido.origem || 'ia',
          confianca: resultadoReconhecido.confianca || 'media',
          observacao: resultadoReconhecido.observacao || '',
          camposPreenchidos: mescladoFinal.camposPreenchidos,
          completouComSemelhante: mescladoFinal.completouComSemelhante,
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
      return { tipo: 'economia', texto: 'Novo menor preço!' };
    }
    if (variacaoPct >= 5) {
      return { tipo: 'alta', texto: `+${variacaoPct}% vs. último` };
    }
    if (variacaoPct <= -5) {
      return { tipo: 'economia', texto: `-${Math.abs(variacaoPct)}% vs. último` };
    }
    return { tipo: 'estavel', texto: 'Preço estável' };
  }, [resultadoReconhecido]);

  const badgeOrigem = useMemo(() => {
    if (!resultadoReconhecido) {
      return null;
    }
    switch (resultadoReconhecido.origem) {
      case 'ia':
        return {
          icone: 'sparkles',
          texto: `IA · ${CONFIANCA_ROTULO[resultadoReconhecido.confianca] || 'Média'}`,
          estilo: styles.badgeIa,
          cor: cores.primariaEscura,
        };
      case 'catalogo_ean':
        return {
          icone: 'checkmark-done',
          texto: 'No seu catálogo',
          estilo: styles.badgeSucesso,
          cor: cores.sucesso,
        };
      case 'openfoodfacts':
        return {
          icone: 'globe-outline',
          texto: 'Open Food Facts',
          estilo: styles.badgeIa,
          cor: cores.primariaEscura,
        };
      default:
        return {
          icone: 'barcode-outline',
          texto: 'Novo código EAN',
          estilo: styles.badgeAviso,
          cor: cores.verdeNoite,
        };
    }
  }, [resultadoReconhecido]);

  if (!permissao) {
    return (
      <SafeAreaView style={styles.centralizado} edges={['bottom']}>
        <ActivityIndicator size="large" color={cores.primaria} />
        <Text style={styles.textoCentral}>Verificando câmera...</Text>
      </SafeAreaView>
    );
  }

  if (!permissao.granted) {
    return (
      <SafeAreaView style={styles.centralizado} edges={['bottom']}>
        <View style={styles.iconePermissao}>
          <Ionicons name="camera-outline" size={38} color={cores.primaria} />
        </View>

        <Text style={styles.tituloPermissao}>Acesso à câmera</Text>
        <Text style={styles.textoCentral}>
          Permita a câmera para ler rótulos, preços e códigos de barras automaticamente.
        </Text>

        {permissao.canAskAgain ? (
          <Pressable
            onPress={solicitarPermissao}
            accessibilityRole="button"
            accessibilityLabel="Conceder permissão de acesso à câmera"
            style={({ pressed }) => [styles.botaoPrimario, pressed && styles.botaoPressionado]}
          >
            <Text style={styles.textoBotaoPrimario}>Permitir câmera</Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => Linking.openSettings()}
            accessibilityRole="button"
            accessibilityLabel="Abrir configurações do aparelho para liberar a câmera"
            style={({ pressed }) => [styles.botaoPrimario, pressed && styles.botaoPressionado]}
          >
            <Text style={styles.textoBotaoPrimario}>Abrir configurações</Text>
          </Pressable>
        )}

        <Pressable
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="Voltar e digitar manualmente"
          style={styles.botaoSecundario}
        >
          <Text style={styles.textoBotaoSecundario}>Digitar manualmente</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const translateYLinha = linhaScanAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [12, Math.max(24, dimensoesQuadro.altura - 16)],
  });

  const textoMarcaFabricante = (() => {
    if (!resultadoReconhecido) return '';
    const marcaExibida =
      resultadoReconhecido.marca || resultadoReconhecido.produtoCadastrado?.marca || '';
    const fabExibido = resultadoReconhecido.fabricante || '';
    if (marcaExibida && fabExibido && marcaExibida.toLowerCase() !== fabExibido.toLowerCase()) {
      return `${marcaExibida} · Fab. ${fabExibido}`;
    }
    return marcaExibida || fabExibido;
  })();

  return (
    <View style={styles.containerCamera}>
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing="back"
        mode="picture"
        zoom={NIVEIS_ZOOM[indiceZoom]?.valor || 0}
        enableTorch={lanternaAtiva}
        onCameraReady={() => setCameraPronta(true)}
        barcodeScannerSettings={{
          barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'],
        }}
        onBarcodeScanned={
          modo === 'codigo' && !analisando && !resultadoReconhecido ? aoLerCodigoBarras : undefined
        }
      />

      {fotoCapturadaUri ? (
        <Image
          source={{ uri: fotoCapturadaUri }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
      ) : null}

      {/* Dica objetiva discreta no topo, deixando a visão do produto livre */}
      {!resultadoReconhecido ? (
        <View style={styles.topoDicaContainer} pointerEvents="none">
          <View style={styles.pilulaInstrucao}>
            {analisando ? (
              <ActivityIndicator size="small" color={cores.amareloOferta} />
            ) : (
              <Ionicons
                name={modo === 'produto' ? 'scan-outline' : 'barcode-outline'}
                size={15}
                color={cores.amareloOferta}
              />
            )}
            <Text style={styles.textoInstrucao} numberOfLines={1}>
              {analisando
                ? mensagemAnalise || 'Analisando...'
                : modo === 'produto' && codigoBarrasPendente
                ? `EAN ${codigoBarrasPendente} · Fotografe o rótulo`
                : modo === 'produto'
                ? 'Enquadre o rótulo no quadro'
                : 'Aponte para o código de barras'}
            </Text>
          </View>
        </View>
      ) : null}

      {/* Quadro de enquadramento centralizado na área livre acima da barra inferior */}
      {!resultadoReconhecido ? (
        <View
          style={[
            styles.areaCentralQuadro,
            { bottom: 164 + Math.max(insets.bottom, espacamentos.sm) },
          ]}
          pointerEvents="none"
        >
          <View
            style={[
              styles.janelaDestaque,
              {
                width: dimensoesQuadro.largura,
                height: dimensoesQuadro.altura,
              },
            ]}
          >
            <View style={[styles.canto, styles.cantoTopoEsq]} />
            <View style={[styles.canto, styles.cantoTopoDir]} />
            <View style={[styles.canto, styles.cantoBaseEsq]} />
            <View style={[styles.canto, styles.cantoBaseDir]} />

            {modo === 'codigo' && !analisando ? (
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
        </View>
      ) : null}

      {/* Painel inferior ancorado em bottom: 0 com todos os botões organizados */}
      <View
        style={[
          styles.rodapeAncorado,
          { paddingBottom: Math.max(insets.bottom, espacamentos.md) },
        ]}
        pointerEvents="box-none"
      >
        {resultadoReconhecido ? (
          <View
            style={[
              styles.cartaoDestaqueContainer,
              { maxHeight: Math.round(alturaTela * 0.64) },
            ]}
          >
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.cartaoDestaqueConteudo}
            >
              <View style={styles.topoCardReconhecido}>
                {badgeOrigem ? (
                  <View style={[styles.badgeOrigem, badgeOrigem.estilo]}>
                    <Ionicons name={badgeOrigem.icone} size={13} color={badgeOrigem.cor} />
                    <Text style={[styles.textoBadgeOrigem, { color: badgeOrigem.cor }]}>
                      {badgeOrigem.texto}
                    </Text>
                  </View>
                ) : (
                  <View />
                )}

                <Pressable
                  onPress={() => reiniciarLeitura()}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Fechar resultado e ler novamente"
                  style={styles.botaoFecharCard}
                >
                  <Ionicons name="close" size={18} color={cores.textoSecundario} />
                </Pressable>
              </View>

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
                      size={26}
                      color={cores.primaria}
                    />
                  </View>
                )}

                <View style={styles.infoProdutoReconhecido}>
                  <Text style={styles.nomeReconhecido} numberOfLines={2}>
                    {resultadoReconhecido.nome ||
                      resultadoReconhecido.produtoCadastrado?.nome ||
                      'Produto não identificado'}
                  </Text>

                  {textoMarcaFabricante ? (
                    <Text style={styles.marcaReconhecida} numberOfLines={1}>
                      {textoMarcaFabricante}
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

                    {resultadoReconhecido.mercado ? (
                      <View style={styles.chipMeta}>
                        <Ionicons name="storefront-outline" size={12} color={cores.primariaEscura} />
                        <Text style={styles.textoChipMeta} numberOfLines={1}>
                          {resultadoReconhecido.mercado}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </View>

              {resultadoReconhecido.precoEtiqueta ? (
                <View style={styles.blocoPrecoEtiqueta}>
                  <View style={styles.blocoPrecoEtiquetaEsq}>
                    <Text style={styles.rotuloPrecoEtiqueta}>Etiqueta</Text>
                    {comparacaoEtiqueta ? (
                      <Text
                        style={[
                          styles.subtituloPrecoEtiqueta,
                          comparacaoEtiqueta.tipo === 'alta' && styles.textoAlta,
                        ]}
                      >
                        {comparacaoEtiqueta.texto}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={styles.valorPrecoEtiqueta}>
                    {formatarReais(resultadoReconhecido.precoEtiqueta)}
                  </Text>
                </View>
              ) : null}

              {resultadoReconhecido.produtoCadastrado ? (
                <View style={styles.gradeHistoricoCompacta}>
                  <View style={styles.caixaMetricaHistorico}>
                    <Text style={styles.rotuloMetricaHist}>Último preço</Text>
                    <Text style={styles.valorMetricaHist}>
                      {formatarReais(resultadoReconhecido.produtoCadastrado.ultimoPreco)}
                    </Text>
                    <Text style={styles.subMetricaHist} numberOfLines={1}>
                      {resultadoReconhecido.produtoCadastrado.ultimoMercado}
                    </Text>
                  </View>

                  <View style={styles.caixaMetricaHistorico}>
                    <Text style={styles.rotuloMetricaHist}>Mais barato</Text>
                    <Text style={styles.valorMetricaHistMelhor}>
                      {formatarReais(resultadoReconhecido.produtoCadastrado.menorPrecoBase)}/
                      {resultadoReconhecido.produtoCadastrado.unidadeBase}
                    </Text>
                    <Text style={styles.subMetricaHist} numberOfLines={1}>
                      {resultadoReconhecido.produtoCadastrado.melhorMercado}
                    </Text>
                  </View>
                </View>
              ) : resultadoReconhecido.observacao ? (
                <View style={styles.blocoProdutoNovo}>
                  <Ionicons name="sparkles-outline" size={14} color={cores.primaria} />
                  <Text style={styles.textoProdutoNovo} numberOfLines={2}>
                    {resultadoReconhecido.observacao}
                  </Text>
                </View>
              ) : null}

              {Array.isArray(resultadoReconhecido.textosLidos) &&
              resultadoReconhecido.textosLidos.length > 0 ? (
                <View style={styles.blocoTextosLidos}>
                  <Text style={styles.tituloTextosLidos}>Lido na embalagem</Text>
                  <View style={styles.listaChipsTextosLidos}>
                    {resultadoReconhecido.textosLidos.slice(0, 5).map((trecho, idx) => (
                      <View key={`${trecho}-${idx}`} style={styles.chipTextoLido}>
                        <Text style={styles.textoChipLido} numberOfLines={1}>
                          {trecho}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}

              {Array.isArray(resultadoReconhecido.produtosSemelhantes) &&
              resultadoReconhecido.produtosSemelhantes.length > 1 ? (
                <View style={styles.blocoSemelhantesCard}>
                  <Text style={styles.rotuloSemelhantesCard}>Semelhantes cadastrados</Text>
                  <View style={styles.listaSemelhantesCard}>
                    {resultadoReconhecido.produtosSemelhantes.slice(0, 3).map(({ produto }) => {
                      const selecionado =
                        resultadoReconhecido.produtoCadastrado?.chave === produto.chave;
                      return (
                        <Pressable
                          key={produto.chave}
                          onPress={() => selecionarProdutoSemelhanteNoCard(produto)}
                          accessibilityRole="button"
                          style={({ pressed }) => [
                            styles.chipSemelhanteCard,
                            selecionado && styles.chipSemelhanteCardAtivo,
                            pressed && styles.botaoPressionado,
                          ]}
                        >
                          <Text
                            style={[
                              styles.textoChipSemelhanteCard,
                              selecionado && styles.textoChipSemelhanteCardAtivo,
                            ]}
                            numberOfLines={1}
                          >
                            {produto.nome}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              <Pressable
                onPress={usarProdutoNoRegistro}
                accessibilityRole="button"
                accessibilityLabel="Usar dados no formulário de registro"
                style={({ pressed }) => [
                  styles.botaoAcaoUsar,
                  pressed && styles.botaoPressionado,
                ]}
              >
                <Ionicons name="checkmark-circle" size={19} color={cores.textoClaro} />
                <Text style={styles.textoBotaoUsar} numberOfLines={1}>
                  Usar no registro
                </Text>
              </Pressable>

              <View style={styles.linhaAcoesSecundariasCard}>
                {resultadoReconhecido.produtoCadastrado ? (
                  <Pressable
                    onPress={abrirHistoricoProduto}
                    accessibilityRole="button"
                    accessibilityLabel="Ver histórico deste produto"
                    style={({ pressed }) => [
                      styles.botaoSecundarioCard,
                      pressed && styles.botaoPressionado,
                    ]}
                  >
                    <Ionicons name="time-outline" size={16} color={cores.primariaEscura} />
                    <Text style={styles.textoBotaoSecundarioCard} numberOfLines={1}>
                      Histórico
                    </Text>
                  </Pressable>
                ) : resultadoReconhecido.origem === 'ean_novo' && iaConfigurada ? (
                  <Pressable
                    onPress={() =>
                      reiniciarLeitura('produto', {
                        manterCodigoBarras: resultadoReconhecido.codigoBarras,
                      })
                    }
                    accessibilityRole="button"
                    accessibilityLabel="Ler rótulo com IA"
                    style={({ pressed }) => [
                      styles.botaoSecundarioCard,
                      pressed && styles.botaoPressionado,
                    ]}
                  >
                    <Ionicons name="sparkles" size={15} color={cores.primariaEscura} />
                    <Text style={styles.textoBotaoSecundarioCard} numberOfLines={1}>
                      Ler rótulo
                    </Text>
                  </Pressable>
                ) : null}

                <Pressable
                  onPress={() => reiniciarLeitura()}
                  accessibilityRole="button"
                  accessibilityLabel="Ler outro produto"
                  style={({ pressed }) => [
                    styles.botaoLerNovamente,
                    pressed && styles.botaoPressionado,
                  ]}
                >
                  <Ionicons name="refresh" size={16} color={cores.texto} />
                  <Text style={styles.textoBotaoLerNovamente} numberOfLines={1}>
                    Ler outro
                  </Text>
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
                  <View style={styles.tituloAvisoGrupo}>
                    <Ionicons
                      name={
                        avisoCamera.tipo === 'config'
                          ? 'key-outline'
                          : avisoCamera.tipo === 'erro'
                          ? 'alert-circle-outline'
                          : 'information-circle-outline'
                      }
                      size={17}
                      color={avisoCamera.tipo === 'erro' ? cores.erro : cores.destaque}
                    />
                    <Text style={styles.tituloAviso}>{avisoCamera.titulo}</Text>
                  </View>

                  <Pressable
                    onPress={() => setAvisoCamera(null)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="Fechar aviso"
                    style={styles.botaoFecharAviso}
                  >
                    <Ionicons name="close" size={16} color={cores.textoSecundario} />
                  </Pressable>
                </View>

                <Text style={styles.textoAviso}>{avisoCamera.mensagem}</Text>

                {avisoCamera.tipo === 'config' || avisoCamera.tipo === 'erro' ? (
                  <Pressable
                    onPress={() => alternarModo('codigo')}
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.botaoTrocarCodigo,
                      pressed && styles.botaoPressionado,
                    ]}
                  >
                    <Ionicons name="barcode-outline" size={15} color={cores.textoClaro} />
                    <Text style={styles.textoBotaoTrocarCodigo}>Usar código</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            <View style={styles.dockInferior}>
              <View style={styles.linhaModosEUtilidades}>
                <View style={styles.seletorModos}>
                  <Pressable
                    onPress={() => alternarModo('produto')}
                    accessibilityRole="button"
                    accessibilityState={{ selected: modo === 'produto' }}
                    accessibilityLabel="Modo reconhecer produto por foto"
                    style={[styles.abaModo, modo === 'produto' && styles.abaModoAtiva]}
                  >
                    <Ionicons
                      name="sparkles"
                      size={14}
                      color={modo === 'produto' ? cores.verdeNoite : '#E2E8F0'}
                    />
                    <Text
                      numberOfLines={1}
                      style={[styles.textoAbaModo, modo === 'produto' && styles.textoAbaModoAtiva]}
                    >
                      Produto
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
                      size={15}
                      color={modo === 'codigo' ? cores.verdeNoite : '#E2E8F0'}
                    />
                    <Text
                      numberOfLines={1}
                      style={[styles.textoAbaModo, modo === 'codigo' && styles.textoAbaModoAtiva]}
                    >
                      Código
                    </Text>
                  </Pressable>
                </View>

                <View style={styles.grupoUtilidades}>
                  <Pressable
                    onPress={() => setIndiceZoom((atual) => (atual + 1) % NIVEIS_ZOOM.length)}
                    accessibilityRole="button"
                    accessibilityLabel={`Zoom ${NIVEIS_ZOOM[indiceZoom].rotulo}`}
                    style={({ pressed }) => [
                      styles.botaoUtilidade,
                      indiceZoom > 0 && styles.botaoUtilidadeAtivo,
                      pressed && styles.botaoPressionado,
                    ]}
                  >
                    <Text
                      style={[
                        styles.textoBotaoZoom,
                        indiceZoom > 0 && styles.textoBotaoZoomAtivo,
                      ]}
                    >
                      {NIVEIS_ZOOM[indiceZoom].rotulo}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => setLanternaAtiva((atual) => !atual)}
                    accessibilityRole="button"
                    accessibilityLabel={lanternaAtiva ? 'Desligar lanterna' : 'Ligar lanterna'}
                    style={({ pressed }) => [
                      styles.botaoUtilidade,
                      lanternaAtiva && styles.botaoUtilidadeAtivo,
                      pressed && styles.botaoPressionado,
                    ]}
                  >
                    <Ionicons
                      name={lanternaAtiva ? 'flashlight' : 'flashlight-outline'}
                      size={18}
                      color={lanternaAtiva ? cores.verdeNoite : cores.textoClaro}
                    />
                  </Pressable>
                </View>
              </View>

              <View style={styles.linhaControlesInferiores}>
                <Pressable
                  onPress={() => navigation.goBack()}
                  accessibilityRole="button"
                  accessibilityLabel="Cancelar e voltar"
                  style={({ pressed }) => [
                    modo === 'produto' ? styles.botaoFecharRedondo : styles.botaoCancelarPilula,
                    pressed && styles.botaoPressionado,
                  ]}
                >
                  <Ionicons name="close" size={22} color={cores.textoClaro} />
                  {modo !== 'produto' ? (
                    <Text style={styles.textoBotaoCancelar} numberOfLines={1}>
                      Cancelar
                    </Text>
                  ) : null}
                </Pressable>

                {modo === 'produto' ? (
                  <Pressable
                    onPress={capturarEReconhecerProduto}
                    disabled={analisando}
                    accessibilityRole="button"
                    accessibilityLabel="Capturar e reconhecer produto"
                    style={({ pressed }) => [
                      styles.botaoCapturar,
                      analisando && styles.botaoDesabilitado,
                      pressed && styles.botaoPressionado,
                    ]}
                  >
                    {analisando ? (
                      <ActivityIndicator size="small" color={cores.textoClaro} />
                    ) : (
                      <Ionicons name="camera" size={20} color={cores.amareloOferta} />
                    )}
                    <Text style={styles.textoBotaoCapturar} numberOfLines={1}>
                      {analisando ? 'Analisando...' : 'Reconhecer'}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          </View>
        )}
      </View>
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
    width: 76,
    height: 76,
    borderRadius: 20,
    backgroundColor: cores.hortela,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: espacamentos.md,
  },
  tituloPermissao: {
    fontSize: tipografia.subtitulo,
    fontWeight: '800',
    color: cores.texto,
    textAlign: 'center',
    marginBottom: espacamentos.xs,
  },
  textoCentral: {
    fontSize: tipografia.corpo,
    color: cores.textoSecundario,
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: espacamentos.lg,
  },
  botaoPrimario: {
    minHeight: TAMANHO_MINIMO_TOQUE + 4,
    paddingHorizontal: espacamentos.xl,
    borderRadius: bordas.pilula,
    backgroundColor: cores.primaria,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: espacamentos.xs,
  },
  textoBotaoPrimario: {
    color: cores.textoClaro,
    fontSize: tipografia.corpo,
    fontWeight: '800',
  },
  botaoSecundario: {
    marginTop: espacamentos.sm,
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
    width: '100%',
    height: '100%',
    backgroundColor: '#000000',
    position: 'relative',
  },
  topoDicaContainer: {
    position: 'absolute',
    top: espacamentos.md,
    left: espacamentos.md,
    right: espacamentos.md,
    alignItems: 'center',
  },
  pilulaInstrucao: {
    maxWidth: '100%',
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(18, 38, 28, 0.84)',
    paddingHorizontal: espacamentos.md,
    paddingVertical: 8,
    borderRadius: bordas.pilula,
    borderWidth: 1,
    borderColor: 'rgba(255, 200, 61, 0.4)',
  },
  textoInstrucao: {
    color: cores.textoClaro,
    fontSize: tipografia.micro,
    fontWeight: '700',
    flexShrink: 1,
  },
  areaCentralQuadro: {
    position: 'absolute',
    top: 60,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rodapeAncorado: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: espacamentos.md,
  },
  dockInferior: {
    backgroundColor: 'rgba(18, 38, 28, 0.88)',
    borderRadius: bordas.extraGrande,
    padding: espacamentos.md,
    gap: espacamentos.sm,
    borderWidth: 1,
    borderColor: 'rgba(207, 232, 216, 0.2)',
  },
  linhaModosEUtilidades: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacamentos.sm,
  },
  seletorModos: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: bordas.pilula,
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(207, 232, 216, 0.16)',
  },
  abaModo: {
    flex: 1,
    minHeight: 38,
    borderRadius: bordas.pilula,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: espacamentos.sm,
  },
  abaModoAtiva: {
    backgroundColor: cores.amareloOferta,
  },
  textoAbaModo: {
    fontSize: tipografia.pequeno,
    fontWeight: '800',
    color: '#E2E8F0',
  },
  textoAbaModoAtiva: {
    color: cores.verdeNoite,
  },
  grupoUtilidades: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  botaoUtilidade: {
    width: 42,
    height: 42,
    borderRadius: bordas.pilula,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(207, 232, 216, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoUtilidadeAtivo: {
    backgroundColor: cores.amareloOferta,
    borderColor: cores.amareloOferta,
  },
  textoBotaoZoom: {
    fontSize: 12,
    fontWeight: '800',
    color: cores.textoClaro,
    fontVariant: ['tabular-nums'],
  },
  textoBotaoZoomAtivo: {
    color: cores.verdeNoite,
  },
  janelaDestaque: {
    borderRadius: bordas.grande,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 200, 61, 0.45)',
    backgroundColor: 'transparent',
    overflow: 'hidden',
    position: 'relative',
  },
  canto: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderColor: cores.amareloOferta,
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
    backgroundColor: 'rgba(255, 200, 61, 0.9)',
  },
  linhaVarredura: {
    position: 'absolute',
    left: 10,
    right: 10,
    height: 3,
    borderRadius: bordas.pilula,
    backgroundColor: cores.amareloOferta,
    shadowColor: cores.amareloOferta,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 8,
    elevation: 4,
  },
  areaInferiorControles: {
    gap: espacamentos.sm,
  },
  cartaoAviso: {
    backgroundColor: 'rgba(255, 255, 255, 0.97)',
    borderRadius: bordas.grande,
    padding: espacamentos.md,
    borderLeftWidth: 4,
    borderLeftColor: cores.amareloOferta,
    gap: 6,
    ...sombras.flutuante,
  },
  cartaoAvisoErro: {
    borderLeftColor: cores.erro,
  },
  cabecalhoAviso: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espacamentos.sm,
  },
  tituloAvisoGrupo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  tituloAviso: {
    fontSize: tipografia.pequeno,
    fontWeight: '800',
    color: cores.texto,
  },
  botaoFecharAviso: {
    width: 26,
    height: 26,
    borderRadius: bordas.pilula,
    backgroundColor: cores.fundo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoAviso: {
    fontSize: tipografia.micro,
    color: cores.textoSecundario,
    lineHeight: 17,
  },
  botaoTrocarCodigo: {
    marginTop: 2,
    alignSelf: 'flex-start',
    minHeight: 34,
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
  botaoFecharRedondo: {
    width: 52,
    height: 52,
    borderRadius: bordas.pilula,
    backgroundColor: 'rgba(18, 38, 28, 0.86)',
    borderWidth: 1,
    borderColor: 'rgba(207, 232, 216, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoCancelarPilula: {
    minHeight: 50,
    paddingHorizontal: espacamentos.xl,
    borderRadius: bordas.pilula,
    backgroundColor: 'rgba(18, 38, 28, 0.86)',
    borderWidth: 1,
    borderColor: 'rgba(207, 232, 216, 0.25)',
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
    minHeight: 52,
    paddingHorizontal: espacamentos.lg,
    borderRadius: bordas.pilula,
    backgroundColor: cores.primaria,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espacamentos.sm,
    borderWidth: 2,
    borderColor: cores.amareloOferta,
    ...sombras.flutuante,
  },
  textoBotaoCapturar: {
    color: cores.textoClaro,
    fontSize: tipografia.corpo,
    fontWeight: '800',
  },
  cartaoDestaqueContainer: {
    backgroundColor: cores.superficie,
    borderRadius: bordas.extraGrande,
    borderWidth: 1,
    borderColor: cores.borda,
    ...sombras.flutuante,
  },
  cartaoDestaqueConteudo: {
    padding: espacamentos.md,
    gap: espacamentos.sm,
  },
  topoCardReconhecido: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: espacamentos.sm,
  },
  botaoFecharCard: {
    width: 30,
    height: 30,
    borderRadius: bordas.pilula,
    backgroundColor: cores.fundo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeOrigem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: bordas.pilula,
  },
  badgeIa: {
    backgroundColor: cores.hortela,
  },
  badgeSucesso: {
    backgroundColor: cores.sucessoClaro,
  },
  badgeAviso: {
    backgroundColor: cores.amareloOferta,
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
    width: 60,
    height: 60,
    borderRadius: bordas.media,
    backgroundColor: cores.fundo,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  iconeMiniatura: {
    width: 60,
    height: 60,
    borderRadius: bordas.media,
    backgroundColor: cores.hortela,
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
    letterSpacing: -0.2,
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
    gap: 5,
    marginTop: 2,
  },
  chipMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: cores.fundo,
    borderRadius: bordas.pilula,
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
    justifyContent: 'space-between',
    gap: espacamentos.sm,
    backgroundColor: cores.amareloOferta,
    borderRadius: bordas.media,
    paddingHorizontal: espacamentos.md,
    paddingVertical: espacamentos.sm,
  },
  blocoPrecoEtiquetaEsq: {
    flex: 1,
  },
  rotuloPrecoEtiqueta: {
    fontSize: 11,
    fontWeight: '800',
    color: cores.verdeNoite,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  subtituloPrecoEtiqueta: {
    fontSize: 12,
    fontWeight: '700',
    color: cores.verdeNoite,
    marginTop: 1,
  },
  valorPrecoEtiqueta: {
    fontSize: 20,
    ...estilosTipografia.preco,
    color: cores.verdeNoite,
  },
  textoAlta: {
    color: cores.erro,
  },
  gradeHistoricoCompacta: {
    flexDirection: 'row',
    gap: espacamentos.sm,
  },
  caixaMetricaHistorico: {
    flex: 1,
    backgroundColor: cores.fundo,
    borderRadius: bordas.media,
    borderWidth: 1,
    borderColor: cores.bordaSuave,
    paddingHorizontal: espacamentos.sm,
    paddingVertical: espacamentos.sm,
    gap: 2,
  },
  rotuloMetricaHist: {
    fontSize: 10,
    fontWeight: '700',
    color: cores.textoSecundario,
    textTransform: 'uppercase',
  },
  valorMetricaHist: {
    fontSize: tipografia.corpo,
    ...estilosTipografia.preco,
    color: cores.texto,
  },
  valorMetricaHistMelhor: {
    fontSize: tipografia.corpo,
    ...estilosTipografia.preco,
    color: cores.primaria,
  },
  subMetricaHist: {
    fontSize: 11,
    color: cores.textoSecundario,
    fontWeight: '500',
  },
  blocoProdutoNovo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: cores.primariaClara,
    borderRadius: bordas.media,
    paddingHorizontal: espacamentos.sm,
    paddingVertical: 7,
  },
  textoProdutoNovo: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: cores.primariaEscura,
  },
  blocoTextosLidos: {
    gap: 5,
  },
  tituloTextosLidos: {
    fontSize: 11,
    fontWeight: '700',
    color: cores.textoSecundario,
  },
  listaChipsTextosLidos: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  chipTextoLido: {
    maxWidth: '100%',
    backgroundColor: cores.fundo,
    borderWidth: 1,
    borderColor: cores.bordaSuave,
    borderRadius: bordas.pequena,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  textoChipLido: {
    fontSize: 11,
    fontWeight: '600',
    color: cores.texto,
  },
  blocoSemelhantesCard: {
    gap: 5,
  },
  rotuloSemelhantesCard: {
    fontSize: 11,
    fontWeight: '700',
    color: cores.textoSecundario,
  },
  listaSemelhantesCard: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chipSemelhanteCard: {
    maxWidth: '100%',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: bordas.pilula,
    backgroundColor: cores.fundo,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  chipSemelhanteCardAtivo: {
    backgroundColor: cores.hortela,
    borderColor: cores.primaria,
  },
  textoChipSemelhanteCard: {
    fontSize: 11,
    fontWeight: '700',
    color: cores.texto,
  },
  textoChipSemelhanteCardAtivo: {
    color: cores.primariaEscura,
  },
  botaoAcaoUsar: {
    minHeight: TAMANHO_MINIMO_TOQUE + 4,
    borderRadius: bordas.pilula,
    backgroundColor: cores.primaria,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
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
    borderRadius: bordas.pilula,
    backgroundColor: cores.primariaClara,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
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
    borderRadius: bordas.pilula,
    backgroundColor: cores.fundo,
    borderWidth: 1,
    borderColor: cores.borda,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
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
