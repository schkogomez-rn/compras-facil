/**
 * Arquivo: src/screens/RegistrarScreen.js
 * Papel na arquitetura: Formulário de cadastro e atualização de preços com validação,
 * seletor de supermercados (Zona Oeste de Natal/RN), seletor de unidades em chips,
 * consulta inteligente por código de barras (tabela produtos_codigo_barras no Supabase
 * + fallback Open Food Facts) e comparação de variação em tempo real.
 * Conceitos demonstrados: Estado controlado (useState), efeito com consulta remota/API
 * (useEffect + fetch), tratamento de erro, ActivityIndicator, KeyboardAvoidingView multiplataforma.
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CampoTexto } from '../components/CampoTexto';
import { CatalogoCodigoBarrasModal } from '../components/CatalogoCodigoBarrasModal';
import { SeletorMercadoModal } from '../components/SeletorMercadoModal';
import { useCompras } from '../context/ComprasContext';
import { buscarProdutoPorCodigoBarras } from '../services/openFoodFacts';
import {
  encontrarProdutoNoCatalogo,
  encontrarProdutosSemelhantesNoCatalogo,
  extrairQuantidadeUnidadeDeTexto,
  mesclarDadosComProdutoSemelhante,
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
import { avaliarVariacaoNovaCompra } from '../utils/alertasOrcamento';
import { feedbackSucesso } from '../utils/haptics';
import {
  calcularPrecoBase,
  converterNumeroDecimal,
  formatarDataBR,
  formatarReais,
  gerarChaveProduto,
  hojeISO,
  UNIDADES_DISPONIVEIS,
} from '../utils/preco';

export function RegistrarScreen({ navigation, route }) {
  const {
    compras,
    mercados,
    produtosCadastrados,
    adicionarCompra,
    buscarCadastradoPorChave,
    buscarCatalogoPorCodigoBarras,
  } = useCompras();

  // CONCEITO: Estado controlado — cada campo do formulário guarda seu texto em um useState.
  const [nome, setNome] = useState('');
  const [marca, setMarca] = useState('');
  const [mercado, setMercado] = useState('');
  const [modalMercadoAberto, setModalMercadoAberto] = useState(false);
  const [modalCatalogoAberto, setModalCatalogoAberto] = useState(false);
  const [precoTexto, setPrecoTexto] = useState('');
  const [conteudoTexto, setConteudoTexto] = useState('');
  const [unidade, setUnidade] = useState('g');
  const [codigoBarras, setCodigoBarras] = useState('');
  const [erros, setErros] = useState({});
  const [salvando, setSalvando] = useState(false);

  // Estados da consulta por código de barras (1º tabela produtos_codigo_barras, 2º Open Food Facts).
  const [buscandoCodigo, setBuscandoCodigo] = useState(false);
  const [statusConsulta, setStatusConsulta] = useState(null);
  const [produtoCatalogoEncontrado, setProdutoCatalogoEncontrado] = useState(null);
  const [codigoParaConsultar, setCodigoParaConsultar] = useState('');

  // Parâmetros vindos de LeitorCodigo (IA ou EAN), MercadosScreen ou DetalheProdutoScreen.
  const codigoBarrasLido = route?.params?.codigoBarrasLido;
  const lidoEm = route?.params?.lidoEm;
  const produtoReconhecido = route?.params?.produtoReconhecido;
  const reconhecidoEm = route?.params?.reconhecidoEm;
  const mercadoInicial = route?.params?.mercadoInicial;
  const produtoParaAtualizar = route?.params?.produtoParaAtualizar;
  const atualizadoEmParam = route?.params?.atualizadoEm;

  function preencherComProdutoCatalogo(produtoCatalogo, opcoes = {}) {
    const eanAtualLimpo = codigoBarras.replace(/\D/g, '');
    const eanFinal =
      produtoCatalogo.codigoBarras ||
      (opcoes.preservarCodigoBarras && eanAtualLimpo.length >= 8 ? eanAtualLimpo : '');

    setCodigoBarras(eanFinal);
    setNome(produtoCatalogo.nome || '');
    setMarca(produtoCatalogo.marca || '');
    if (produtoCatalogo.ultimoMercado) {
      setMercado(produtoCatalogo.ultimoMercado);
    }
    setConteudoTexto(String(produtoCatalogo.conteudoPadrao || '').replace('.', ','));
    setUnidade(produtoCatalogo.unidadePadrao || 'un');
    setProdutoCatalogoEncontrado(produtoCatalogo);
    setErros((ant) => ({ ...ant, nome: undefined, conteudo: undefined, mercado: undefined }));
    setStatusConsulta({
      tipo: 'sucesso',
      mensagem:
        opcoes.mensagemPersonalizada ||
        (produtoCatalogo.origem === 'supabase'
          ? 'Produto carregado dos seus cadastrados no Supabase. Informe o novo preço para atualizar!'
          : 'Campos preenchidos com o produto semelhante já cadastrado. Informe o novo preço para atualizar!'),
    });
  }

  useEffect(() => {
    if (codigoBarrasLido) {
      setCodigoBarras(codigoBarrasLido);
      setCodigoParaConsultar(codigoBarrasLido);
      setStatusConsulta(null);
      setProdutoCatalogoEncontrado(null);
    }
  }, [codigoBarrasLido, lidoEm]);

  useEffect(() => {
    if (!produtoReconhecido) {
      return;
    }

    const chaveAlvo =
      produtoReconhecido.chave || gerarChaveProduto(produtoReconhecido);
    const cadastradoExistente =
      buscarCadastradoPorChave(chaveAlvo) ||
      encontrarProdutoNoCatalogo(produtoReconhecido, produtosCadastrados);

    const mesclado = mesclarDadosComProdutoSemelhante(
      {
        ...produtoReconhecido,
        preco: produtoReconhecido.preco,
      },
      cadastradoExistente
    );

    setCodigoBarras(mesclado.codigoBarras || '');
    setNome(mesclado.nome || '');
    setMarca(mesclado.marca || '');
    if (mesclado.mercado) {
      setMercado(mesclado.mercado);
    }
    if (mesclado.conteudo) {
      setConteudoTexto(String(mesclado.conteudo).replace('.', ','));
    }
    if (mesclado.unidade) {
      setUnidade(mesclado.unidade);
    }
    if (mesclado.preco) {
      setPrecoTexto(String(Number(mesclado.preco).toFixed(2)).replace('.', ','));
    } else {
      setPrecoTexto('');
    }

    setProdutoCatalogoEncontrado(cadastradoExistente || null);
    setErros({});

    const resumoCampos =
      mesclado.camposPreenchidos.length > 0
        ? ` (${mesclado.camposPreenchidos.join(', ')})`
        : '';

    const origem = produtoReconhecido.origem;
    if (origem === 'ia') {
      const notaFabricante =
        mesclado.fabricante &&
        mesclado.marca &&
        mesclado.fabricante.toLowerCase() !== mesclado.marca.toLowerCase()
          ? ` · Fabricante deduzido: ${mesclado.fabricante}`
          : '';
      setStatusConsulta({
        tipo: 'sucesso',
        mensagem: mesclado.completouComSemelhante
          ? `Leitura visual/OCR + produto semelhante preenchidos${resumoCampos}${notaFabricante}. Confira e salve!`
          : mesclado.preco
          ? `Dados e preço da etiqueta deduzidos da imagem${resumoCampos}${notaFabricante}. Confira e salve!`
          : `Dados deduzidos pela leitura da imagem${resumoCampos}${notaFabricante}. Confira e informe o preço!`,
      });
    } else if (origem === 'catalogo_ean') {
      setStatusConsulta({
        tipo: 'sucesso',
        mensagem: `Produto preenchido pelo código de barras do seu catálogo${resumoCampos}. Informe o novo preço para atualizar!`,
      });
    } else if (origem === 'openfoodfacts') {
      setStatusConsulta({
        tipo: 'sucesso',
        mensagem: mesclado.completouComSemelhante
          ? `Código de barras + produto semelhante preenchidos automaticamente${resumoCampos}. Confira e informe o preço!`
          : `Campos preenchidos pelo código de barras via Open Food Facts${resumoCampos}. Informe o preço para salvar!`,
      });
    } else {
      setStatusConsulta({
        tipo: 'aviso',
        mensagem:
          produtoReconhecido.observacao ||
          'Código de barras preenchido. Digite o nome para vincular a um produto semelhante ou cadastrar.',
      });
    }
  }, [buscarCadastradoPorChave, produtoReconhecido, produtosCadastrados, reconhecidoEm]);

  useEffect(() => {
    if (mercadoInicial) {
      setMercado(mercadoInicial);
      setErros((anteriores) => ({ ...anteriores, mercado: undefined }));
    }
  }, [mercadoInicial]);

  useEffect(() => {
    if (!produtoParaAtualizar) {
      return;
    }

    const chaveAlvo =
      produtoParaAtualizar.chave || gerarChaveProduto(produtoParaAtualizar);
    const cadastradoExistente = buscarCadastradoPorChave(chaveAlvo);

    if (produtoParaAtualizar.codigoBarras) {
      setCodigoBarras(produtoParaAtualizar.codigoBarras);
      setCodigoParaConsultar(produtoParaAtualizar.codigoBarras);
    } else {
      setCodigoBarras('');
      setProdutoCatalogoEncontrado(cadastradoExistente || null);
      setStatusConsulta(
        cadastradoExistente
          ? {
              tipo: 'sucesso',
              mensagem:
                'Produto vinculado ao seu histórico. Informe o novo preço para registrar a atualização!',
            }
          : null
      );
    }

    if (produtoParaAtualizar.nome) setNome(produtoParaAtualizar.nome);
    if (produtoParaAtualizar.marca !== undefined) setMarca(produtoParaAtualizar.marca || '');
    if (produtoParaAtualizar.mercado) {
      setMercado(produtoParaAtualizar.mercado);
    } else if (cadastradoExistente?.ultimoMercado) {
      setMercado(cadastradoExistente.ultimoMercado);
    }
    if (produtoParaAtualizar.conteudo) {
      setConteudoTexto(String(produtoParaAtualizar.conteudo).replace('.', ','));
    }
    if (produtoParaAtualizar.unidade) setUnidade(produtoParaAtualizar.unidade);
    setPrecoTexto('');
    setErros({});
  }, [buscarCadastradoPorChave, produtoParaAtualizar, atualizadoEmParam]);

  // CONCEITO: Efeito (useEffect) — consulta primeiro a tabela produtos_codigo_barras (Supabase/local)
  // para atualização rápida de preço e histórico; se não existir, consulta a API Open Food Facts.
  useEffect(() => {
    if (!codigoParaConsultar) {
      return;
    }

    let cancelado = false;

    async function consultarCodigoBarras() {
      setBuscandoCodigo(true);
      setStatusConsulta(null);
      setProdutoCatalogoEncontrado(null);

      try {
        const noCatalogo = await buscarCatalogoPorCodigoBarras(codigoParaConsultar);
        if (cancelado) {
          return;
        }

        if (noCatalogo) {
          preencherComProdutoCatalogo(noCatalogo);
          return;
        }

        const resultadoApi = await buscarProdutoPorCodigoBarras(codigoParaConsultar);
        if (cancelado) {
          return;
        }

        if (resultadoApi.encontrado) {
          const { conteudo: qtdExtraida, unidade: unidExtraida } =
            extrairQuantidadeUnidadeDeTexto(resultadoApi.quantidadeSugerida);

          const produtoSemelhante = encontrarProdutoNoCatalogo(
            {
              codigoBarras: codigoParaConsultar,
              nome: resultadoApi.nome,
              marca: resultadoApi.marca,
              unidade: unidExtraida,
            },
            produtosCadastrados
          );

          const mescladoOff = mesclarDadosComProdutoSemelhante(
            {
              codigoBarras: codigoParaConsultar,
              nome: resultadoApi.nome,
              marca: resultadoApi.marca,
              conteudo: qtdExtraida,
              unidade: unidExtraida,
            },
            produtoSemelhante
          );

          if (mescladoOff.nome) {
            setNome(mescladoOff.nome);
          }
          if (mescladoOff.marca) {
            setMarca(mescladoOff.marca);
          }
          if (mescladoOff.mercado) {
            setMercado(mescladoOff.mercado);
          }
          if (mescladoOff.conteudo) {
            setConteudoTexto(String(mescladoOff.conteudo).replace('.', ','));
          }
          if (mescladoOff.unidade) {
            setUnidade(mescladoOff.unidade);
          }
          if (produtoSemelhante) {
            setProdutoCatalogoEncontrado(produtoSemelhante);
          }
          setErros((ant) => ({ ...ant, nome: undefined, conteudo: undefined, mercado: undefined }));

          setStatusConsulta({
            tipo: 'sucesso',
            mensagem: produtoSemelhante
              ? `Código de barras preenchido via Open Food Facts e completado com o produto semelhante "${produtoSemelhante.nome}"!`
              : resultadoApi.quantidadeSugerida
              ? `Novo produto preenchido via Open Food Facts (embalagem: ${resultadoApi.quantidadeSugerida}). Ao salvar, ele entrará na sua tabela de códigos de barras.`
              : 'Novo produto preenchido via Open Food Facts. Ao salvar, ele entrará na sua tabela de códigos de barras.',
          });
        } else {
          setStatusConsulta({
            tipo: 'aviso',
            mensagem: resultadoApi.mensagem,
          });
        }
      } catch (erro) {
        if (!cancelado) {
          setStatusConsulta({
            tipo: 'erro',
            mensagem: erro.message || 'Não foi possível consultar o código agora.',
          });
        }
      } finally {
        if (!cancelado) {
          setBuscandoCodigo(false);
          setCodigoParaConsultar('');
        }
      }
    }

    consultarCodigoBarras();

    return () => {
      cancelado = true;
    };
  }, [buscarCatalogoPorCodigoBarras, codigoParaConsultar, produtosCadastrados]);

  // Mantém o vínculo em tempo real com o histórico de cadastrados (por EAN ou por nome+marca).
  const produtoVinculadoHistorico = useMemo(() => {
    const chaveAtual = gerarChaveProduto({
      codigoBarras: codigoBarras.replace(/\D/g, ''),
      nome,
      marca,
    });

    const correspondenciaAtual = produtosCadastrados.find((item) => item.chave === chaveAtual);
    if (correspondenciaAtual) {
      return correspondenciaAtual;
    }

    if (produtoCatalogoEncontrado) {
      const chaveSelecionada =
        produtoCatalogoEncontrado.chave || gerarChaveProduto(produtoCatalogoEncontrado);
      return (
        produtosCadastrados.find((item) => item.chave === chaveSelecionada) ||
        produtoCatalogoEncontrado
      );
    }

    return null;
  }, [codigoBarras, marca, nome, produtoCatalogoEncontrado, produtosCadastrados]);

  // Sugestões inteligentes de produtos semelhantes já cadastrados enquanto o usuário digita nome/marca.
  const sugestoesProdutos = useMemo(() => {
    const termo = nome.trim().toLowerCase();
    const marcaLimpa = marca.trim().toLowerCase();
    if (termo.length < 2 && marcaLimpa.length < 2) {
      return [];
    }

    const jaCorrespondeExato = produtosCadastrados.some(
      (item) =>
        item.nome.trim().toLowerCase() === termo &&
        (item.marca || '').trim().toLowerCase() === marcaLimpa
    );
    if (jaCorrespondeExato) {
      return [];
    }

    const porSimilaridade = encontrarProdutosSemelhantesNoCatalogo(
      {
        codigoBarras: codigoBarras.replace(/\D/g, ''),
        nome,
        marca,
        unidade,
      },
      produtosCadastrados,
      4
    );

    if (porSimilaridade.length > 0) {
      return porSimilaridade;
    }

    // Fallback por substring curta enquanto o usuário ainda digitou poucas letras.
    return produtosCadastrados
      .filter(
        (item) =>
          (termo && item.nome.toLowerCase().includes(termo)) ||
          (termo && (item.marca || '').toLowerCase().includes(termo)) ||
          (marcaLimpa && (item.marca || '').toLowerCase().includes(marcaLimpa))
      )
      .slice(0, 4)
      .map((produto) => ({
        produto,
        pontuacao: 0.4,
        tipoCorrespondencia: 'semelhante',
      }));
  }, [codigoBarras, marca, nome, produtosCadastrados, unidade]);

  // Sugestões rápidas conforme o usuário digita no campo "Supermercado *".
  const sugestoesMercados = useMemo(() => {
    const termo = mercado.trim().toLowerCase();
    if (!termo) {
      return [];
    }
    const correspondenciaExata = mercados.some(
      (item) => item.nome.trim().toLowerCase() === termo
    );
    if (correspondenciaExata) {
      return [];
    }
    return mercados
      .filter(
        (item) =>
          item.nome.toLowerCase().includes(termo) ||
          item.bairro.toLowerCase().includes(termo) ||
          (item.rede || '').toLowerCase().includes(termo)
      )
      .slice(0, 4);
  }, [mercado, mercados]);

  // Prévia em tempo real do preço por unidade base enquanto o usuário digita.
  const previaPrecoBase = useMemo(() => {
    const preco = converterNumeroDecimal(precoTexto);
    const conteudo = converterNumeroDecimal(conteudoTexto);
    if (!Number.isFinite(preco) || preco <= 0 || !Number.isFinite(conteudo) || conteudo <= 0) {
      return null;
    }
    return calcularPrecoBase(preco, conteudo, unidade);
  }, [precoTexto, conteudoTexto, unidade]);

  // Compara em tempo real o novo preço digitado contra o último e o menor preço do histórico salvo.
  const comparacaoTempoReal = useMemo(() => {
    if (!produtoVinculadoHistorico || !previaPrecoBase) {
      return null;
    }
    if (previaPrecoBase.unidadeBase !== produtoVinculadoHistorico.unidadeBase) {
      return null;
    }

    const baseAnterior = produtoVinculadoHistorico.ultimoPrecoBase;
    if (!baseAnterior || baseAnterior <= 0) {
      return null;
    }

    const variacaoPct = Math.round(
      ((previaPrecoBase.precoBase - baseAnterior) / baseAnterior) * 100
    );
    const novoRecorde = previaPrecoBase.precoBase < produtoVinculadoHistorico.menorPrecoBase;

    if (novoRecorde) {
      return {
        tipo: 'economia',
        mensagem: `Novo melhor preço! ${
          variacaoPct < 0 ? `${Math.abs(variacaoPct)}% abaixo` : 'Melhor'
        } do menor valor já registrado (${formatarReais(produtoVinculadoHistorico.menorPrecoBase)}/${produtoVinculadoHistorico.unidadeBase}).`,
      };
    }

    if (variacaoPct >= 5) {
      return {
        tipo: 'alta',
        mensagem: `Atenção: está ${variacaoPct}% mais caro do que o último registro (${formatarReais(baseAnterior)}/${produtoVinculadoHistorico.unidadeBase}).`,
      };
    }

    if (variacaoPct <= -5) {
      return {
        tipo: 'economia',
        mensagem: `Boa queda: ${Math.abs(variacaoPct)}% mais barato do que o último registro (${formatarReais(baseAnterior)}/${produtoVinculadoHistorico.unidadeBase}).`,
      };
    }

    return {
      tipo: 'estavel',
      mensagem: `Preço estável (${variacaoPct >= 0 ? `+${variacaoPct}%` : `${variacaoPct}%`} frente ao último registro).`,
    };
  }, [previaPrecoBase, produtoVinculadoHistorico]);

  function validarFormulario() {
    const novosErros = {};
    const preco = converterNumeroDecimal(precoTexto);
    const conteudo = converterNumeroDecimal(conteudoTexto);

    if (!nome.trim()) {
      novosErros.nome = 'Informe o nome do produto (ex.: Café em pó).';
    }
    if (!mercado.trim()) {
      novosErros.mercado = 'Informe o nome do mercado.';
    }
    if (!Number.isFinite(preco) || preco <= 0) {
      novosErros.preco = 'Digite um preço maior que zero (ex.: 14,90).';
    }
    if (!Number.isFinite(conteudo) || conteudo <= 0) {
      novosErros.conteudo = 'Digite a quantidade ou peso da embalagem maior que zero (ex.: 500).';
    }

    setErros(novosErros);
    return {
      valido: Object.keys(novosErros).length === 0,
      preco,
      conteudo,
    };
  }

  function limparFormulario() {
    setNome('');
    setMarca('');
    setMercado('');
    setPrecoTexto('');
    setConteudoTexto('');
    setUnidade('g');
    setCodigoBarras('');
    setErros({});
    setStatusConsulta(null);
    setProdutoCatalogoEncontrado(null);
  }

  async function aoSalvarCompra() {
    const { valido, preco, conteudo } = validarFormulario();
    if (!valido) {
      return;
    }

    setSalvando(true);
    try {
      const novaCompra = {
        nome,
        marca,
        mercado,
        preco,
        conteudo,
        unidade,
        codigoBarras,
        data: hojeISO(),
      };

      const alertaVariacao = avaliarVariacaoNovaCompra(novaCompra, compras);
      const compraSalva = await adicionarCompra(novaCompra);
      const chaveSalva = gerarChaveProduto(compraSalva);

      limparFormulario();
      feedbackSucesso();

      const mensagemSucesso = alertaVariacao
        ? `Compra registrada e histórico atualizado!\n\n${alertaVariacao}`
        : 'Compra registrada com sucesso! Seu histórico e catálogo de cadastrados foram atualizados.';

      Alert.alert('Compra salva', mensagemSucesso, [
        {
          text: 'Ver histórico',
          onPress: () => navigation.navigate('Historico'),
        },
        {
          text: 'Ver produto',
          onPress: () => navigation.navigate('DetalheProduto', { chaveProduto: chaveSalva }),
        },
        {
          text: 'Comparar',
          onPress: () => navigation.navigate('Comparar'),
        },
      ]);
    } catch (erro) {
      Alert.alert(
        'Erro ao salvar',
        erro.message || 'Ocorreu um problema ao gravar a compra no dispositivo.'
      );
    } finally {
      setSalvando(false);
    }
  }

  function consultarCodigoDigitado() {
    const codigoLimpo = codigoBarras.replace(/\D/g, '');
    if (codigoLimpo.length < 8) {
      Alert.alert(
        'Código incompleto',
        'Digite ao menos 8 números do código de barras ou use a câmera.'
      );
      return;
    }
    setCodigoParaConsultar(codigoLimpo);
  }

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      {/* Por que behavior="padding" só no iOS? No Android, o sistema já redimensiona a janela
          para o teclado; aplicar padding nos dois pode gerar um espaço vazio duplicado no Android. */}
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollConteudo}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.blocoScanner}>
            <View style={styles.cabecalhoScanner}>
              <Text style={styles.tituloSecao}>
                Câmera inteligente (produto em destaque ou código)
              </Text>
            </View>

            <Pressable
              onPress={() => navigation.navigate('LeitorCodigo', { modoInicial: 'produto' })}
              accessibilityRole="button"
              accessibilityLabel="Reconhecer produto em destaque usando a câmera com IA"
              style={({ pressed }) => [
                styles.botaoReconhecerDestaque,
                pressed && styles.botaoPressionado,
              ]}
            >
              <View style={styles.iconeDestaqueBotao}>
                <Ionicons name="sparkles" size={16} color={cores.verdeNoite} />
              </View>
              <Text style={styles.textoBotaoCamera}>Reconhecer produto pela câmera</Text>
            </Pressable>

            <View style={styles.linhaBotoesScanner}>
              <Pressable
                onPress={() => navigation.navigate('LeitorCodigo', { modoInicial: 'codigo' })}
                accessibilityRole="button"
                accessibilityLabel="Abrir leitor de código de barras pela câmera"
                style={({ pressed }) => [
                  styles.botaoCodigoBarrasSecundario,
                  pressed && styles.botaoPressionado,
                ]}
              >
                <Ionicons name="barcode-outline" size={18} color={cores.primariaEscura} />
                <Text style={styles.textoBotaoCatalogo}>Ler código</Text>
              </Pressable>

              <Pressable
                onPress={() => setModalCatalogoAberto(true)}
                accessibilityRole="button"
                accessibilityLabel="Abrir tabela de produtos já cadastrados por código de barras"
                style={({ pressed }) => [
                  styles.botaoCatalogo,
                  pressed && styles.botaoPressionado,
                ]}
              >
                <Ionicons name="list-outline" size={18} color={cores.primariaEscura} />
                <Text style={styles.textoBotaoCatalogo}>
                  Cadastrados ({produtosCadastrados.length})
                </Text>
              </Pressable>
            </View>

            <View style={styles.linhaCodigo}>
              <View style={styles.campoCodigoFlex}>
                <CampoTexto
                  valor={codigoBarras}
                  aoMudarTexto={(texto) => {
                    setCodigoBarras(texto);
                    if (produtoCatalogoEncontrado && texto.trim() !== produtoCatalogoEncontrado.codigoBarras) {
                      setProdutoCatalogoEncontrado(null);
                    }
                  }}
                  placeholder="Ex.: 7891000100103"
                  keyboardType="number-pad"
                  accessibilityLabel="Código de barras do produto"
                />
              </View>

              <Pressable
                onPress={consultarCodigoDigitado}
                disabled={buscandoCodigo}
                accessibilityRole="button"
                accessibilityLabel="Consultar código de barras no catálogo e Open Food Facts"
                style={({ pressed }) => [
                  styles.botaoBuscarApi,
                  pressed && styles.botaoPressionado,
                  buscandoCodigo && styles.botaoDesabilitado,
                ]}
              >
                {buscandoCodigo ? (
                  <ActivityIndicator size="small" color={cores.primaria} />
                ) : (
                  <Ionicons name="search" size={20} color={cores.primaria} />
                )}
              </Pressable>
            </View>

            {buscandoCodigo ? (
              <View style={styles.estadoApi}>
                <ActivityIndicator size="small" color={cores.primaria} />
                <Text style={styles.textoEstadoApi}>
                  Consultando sua tabela de códigos e Open Food Facts...
                </Text>
              </View>
            ) : null}

            {statusConsulta ? (
              <View
                style={[
                  styles.caixaStatusApi,
                  statusConsulta.tipo === 'sucesso' && styles.statusSucesso,
                  statusConsulta.tipo === 'aviso' && styles.statusAviso,
                  statusConsulta.tipo === 'erro' && styles.statusErro,
                ]}
              >
                <Text style={styles.textoStatusApi}>{statusConsulta.mensagem}</Text>
              </View>
            ) : null}

            {produtoVinculadoHistorico ? (
              <View style={styles.cartaoHistoricoEan}>
                <View style={styles.topoHistoricoEan}>
                  <Ionicons name="analytics-outline" size={18} color={cores.primariaEscura} />
                  <Text style={styles.tituloHistoricoEan}>
                    Histórico salvo ({produtoVinculadoHistorico.totalRegistros}{' '}
                    {produtoVinculadoHistorico.totalRegistros === 1 ? 'registro' : 'registros'})
                  </Text>
                </View>

                <Text style={styles.linhaHistoricoEan}>
                  Último preço:{' '}
                  <Text style={styles.negrito}>
                    {formatarReais(produtoVinculadoHistorico.ultimoPreco)}
                  </Text>{' '}
                  ({formatarReais(produtoVinculadoHistorico.ultimoPrecoBase)}/
                  {produtoVinculadoHistorico.unidadeBase}) em{' '}
                  {produtoVinculadoHistorico.ultimoMercado} (
                  {formatarDataBR(produtoVinculadoHistorico.ultimaData)})
                </Text>

                <Text style={styles.linhaHistoricoEan}>
                  Menor preço:{' '}
                  <Text style={styles.textoVerde}>
                    {formatarReais(produtoVinculadoHistorico.menorPrecoBase)}/
                    {produtoVinculadoHistorico.unidadeBase}
                  </Text>{' '}
                  em {produtoVinculadoHistorico.melhorMercado} · Maior:{' '}
                  {formatarReais(produtoVinculadoHistorico.maiorPrecoBase)}/
                  {produtoVinculadoHistorico.unidadeBase}
                </Text>

                {produtoVinculadoHistorico.variacaoPercentual !== null &&
                produtoVinculadoHistorico.variacaoPercentual !== undefined ? (
                  <Text style={styles.linhaHistoricoEan}>
                    Última variação registrada:{' '}
                    <Text
                      style={
                        produtoVinculadoHistorico.variacaoPercentual >= 5
                          ? styles.textoVermelho
                          : produtoVinculadoHistorico.variacaoPercentual <= -5
                          ? styles.textoVerde
                          : styles.negrito
                      }
                    >
                      {produtoVinculadoHistorico.variacaoPercentual > 0
                        ? `+${Math.round(produtoVinculadoHistorico.variacaoPercentual)}%`
                        : `${Math.round(produtoVinculadoHistorico.variacaoPercentual)}%`}
                    </Text>
                  </Text>
                ) : null}

                <View style={styles.linhaAcoesHistorico}>
                  {!precoTexto.trim() && produtoVinculadoHistorico.ultimoPreco > 0 ? (
                    <Pressable
                      onPress={() => {
                        setPrecoTexto(
                          Number(produtoVinculadoHistorico.ultimoPreco).toFixed(2).replace('.', ',')
                        );
                        setErros((ant) => ({ ...ant, preco: undefined }));
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Preencher com último preço ${formatarReais(produtoVinculadoHistorico.ultimoPreco)}`}
                      style={({ pressed }) => [
                        styles.botaoUsarUltimoPreco,
                        pressed && styles.botaoPressionado,
                      ]}
                    >
                      <Ionicons name="pricetag-outline" size={14} color={cores.verdeNoite} />
                      <Text style={styles.textoBotaoUsarUltimoPreco}>
                        Usar último preço ({formatarReais(produtoVinculadoHistorico.ultimoPreco)})
                      </Text>
                    </Pressable>
                  ) : null}

                  <Pressable
                    onPress={() =>
                      navigation.navigate('DetalheProduto', {
                        chaveProduto:
                          produtoVinculadoHistorico.chave ||
                          gerarChaveProduto(produtoVinculadoHistorico),
                      })
                    }
                    accessibilityRole="button"
                    accessibilityLabel="Ver histórico completo de preços deste produto"
                    style={styles.botaoVerHistorico}
                  >
                    <Text style={styles.textoBotaoVerHistorico}>
                      Ver histórico completo deste produto
                    </Text>
                    <Ionicons name="arrow-forward" size={16} color={cores.primaria} />
                  </Pressable>
                </View>
              </View>
            ) : null}
          </View>

          <View style={styles.blocoMercado}>
            <CampoTexto
              rotulo="Produto *"
              valor={nome}
              aoMudarTexto={(texto) => {
                setNome(texto);
                if (erros.nome) setErros((ant) => ({ ...ant, nome: undefined }));
              }}
              placeholder="Ex.: Arroz branco, Café torrado, Leite integral"
              erro={erros.nome}
            />

            {sugestoesProdutos.length > 0 ? (
              <View style={styles.caixaSugestoes}>
                <View style={styles.cabecalhoSugestoes}>
                  <Ionicons name="sparkles-outline" size={13} color={cores.primariaEscura} />
                  <Text style={styles.tituloSugestoes}>
                    Produtos semelhantes já cadastrados (toque para preencher)
                  </Text>
                </View>
                {sugestoesProdutos.map(({ produto: item, tipoCorrespondencia }) => (
                  <Pressable
                    key={item.chave}
                    onPress={() =>
                      preencherComProdutoCatalogo(item, {
                        preservarCodigoBarras: true,
                      })
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`Autopreencher com produto semelhante ${item.nome}`}
                    style={({ pressed }) => [
                      styles.itemSugestao,
                      pressed && styles.botaoPressionado,
                    ]}
                  >
                    <Ionicons name="time-outline" size={16} color={cores.primaria} />
                    <View style={styles.textoSugestaoColuna}>
                      <Text style={styles.nomeSugestao} numberOfLines={1}>
                        {item.nome}
                        {item.marca ? ` · ${item.marca}` : ''}
                      </Text>
                      <Text style={styles.bairroSugestao} numberOfLines={1}>
                        {item.conteudoPadrao} {item.unidadePadrao} · Último:{' '}
                        {formatarReais(item.ultimoPreco)}
                        {item.ultimoMercado ? ` · ${item.ultimoMercado}` : ''}
                      </Text>
                    </View>
                    <View style={styles.badgeSemelhanteSugestao}>
                      <Text style={styles.textoBadgeSemelhanteSugestao}>
                        {tipoCorrespondencia === 'ean_exato'
                          ? 'EAN'
                          : tipoCorrespondencia === 'exato'
                          ? 'Cadastrado'
                          : 'Semelhante'}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>

          <CampoTexto
            rotulo="Marca / Fabricante (opcional)"
            valor={marca}
            aoMudarTexto={setMarca}
            placeholder="Ex.: Pilão, Nestlé, Camil, Itambé"
          />

          <View style={styles.blocoMercado}>
            <View style={styles.cabecalhoCampoMercado}>
              <Text style={styles.rotuloCampoMercado}>Supermercado *</Text>
              <Pressable
                onPress={() => setModalMercadoAberto(true)}
                accessibilityRole="button"
                accessibilityLabel="Escolher supermercado da lista da Zona Oeste de Natal"
                style={({ pressed }) => [
                  styles.botaoEscolherMercado,
                  pressed && styles.botaoPressionado,
                ]}
              >
                <Ionicons name="storefront-outline" size={16} color={cores.primariaEscura} />
                <Text style={styles.textoBotaoEscolher}>Escolher da lista</Text>
                <Ionicons name="chevron-down" size={16} color={cores.primariaEscura} />
              </Pressable>
            </View>

            <CampoTexto
              valor={mercado}
              aoMudarTexto={(texto) => {
                setMercado(texto);
                if (erros.mercado) setErros((ant) => ({ ...ant, mercado: undefined }));
              }}
              placeholder="Toque em 'Escolher da lista' ou digite o mercado"
              erro={erros.mercado}
              accessibilityLabel="Nome do supermercado"
            />

            {sugestoesMercados.length > 0 ? (
              <View style={styles.caixaSugestoes}>
                {sugestoesMercados.map((item) => (
                  <Pressable
                    key={item.id}
                    onPress={() => {
                      setMercado(item.nome);
                      if (erros.mercado) setErros((ant) => ({ ...ant, mercado: undefined }));
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Usar supermercado ${item.nome}`}
                    style={({ pressed }) => [
                      styles.itemSugestao,
                      pressed && styles.botaoPressionado,
                    ]}
                  >
                    <Ionicons name="location-outline" size={16} color={cores.primaria} />
                    <View style={styles.textoSugestaoColuna}>
                      <Text style={styles.nomeSugestao}>{item.nome}</Text>
                      <Text style={styles.bairroSugestao}>{item.bairro}</Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>

          <View style={styles.linhaDupla}>
            <View style={styles.colunaMetade}>
              <CampoTexto
                rotulo="Preço pago (R$) *"
                valor={precoTexto}
                aoMudarTexto={(texto) => {
                  setPrecoTexto(texto);
                  if (erros.preco) setErros((ant) => ({ ...ant, preco: undefined }));
                }}
                placeholder="Ex.: 7,50"
                keyboardType="decimal-pad"
                erro={erros.preco}
              />
            </View>

            <View style={styles.colunaMetade}>
              <CampoTexto
                rotulo="Quantidade / Peso *"
                valor={conteudoTexto}
                aoMudarTexto={(texto) => {
                  setConteudoTexto(texto);
                  if (erros.conteudo) setErros((ant) => ({ ...ant, conteudo: undefined }));
                }}
                placeholder="Ex.: 500"
                keyboardType="decimal-pad"
                erro={erros.conteudo}
              />
            </View>
          </View>

          <Text style={styles.rotuloUnidade}>Unidade da embalagem *</Text>
          <View style={styles.gradeChips}>
            {UNIDADES_DISPONIVEIS.map((item) => {
              const selecionada = unidade === item.codigo;
              return (
                <Pressable
                  key={item.codigo}
                  onPress={() => setUnidade(item.codigo)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: selecionada }}
                  accessibilityLabel={`Selecionar unidade ${item.rotulo}`}
                  style={[styles.chip, selecionada && styles.chipSelecionado]}
                >
                  <Text style={[styles.textoChip, selecionada && styles.textoChipSelecionado]}>
                    {item.rotulo}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {previaPrecoBase ? (
            <View style={styles.caixaPrevia}>
              <Ionicons name="calculator-outline" size={20} color={cores.primaria} />
              <Text style={styles.textoPrevia}>
                Preço base calculado:{' '}
                <Text style={styles.valorPrevia}>
                  {formatarReais(previaPrecoBase.precoBase)} / {previaPrecoBase.unidadeBase}
                </Text>
              </Text>
            </View>
          ) : null}

          {comparacaoTempoReal ? (
            <View
              style={[
                styles.caixaComparacaoLive,
                comparacaoTempoReal.tipo === 'alta' && styles.liveAlta,
                comparacaoTempoReal.tipo === 'economia' && styles.liveEconomia,
              ]}
            >
              <Ionicons
                name={
                  comparacaoTempoReal.tipo === 'alta'
                    ? 'trending-up'
                    : comparacaoTempoReal.tipo === 'economia'
                    ? 'trending-down'
                    : 'swap-horizontal-outline'
                }
                size={18}
                color={
                  comparacaoTempoReal.tipo === 'alta'
                    ? cores.erro
                    : comparacaoTempoReal.tipo === 'economia'
                    ? cores.sucesso
                    : cores.textoSecundario
                }
              />
              <Text style={styles.textoComparacaoLive}>{comparacaoTempoReal.mensagem}</Text>
            </View>
          ) : null}

          <Pressable
            onPress={aoSalvarCompra}
            disabled={salvando}
            accessibilityRole="button"
            accessibilityLabel="Salvar registro de compra"
            style={({ pressed }) => [
              styles.botaoSalvar,
              pressed && styles.botaoPressionado,
              salvando && styles.botaoDesabilitado,
            ]}
          >
            {salvando ? (
              <ActivityIndicator size="small" color={cores.textoClaro} />
            ) : (
              <Ionicons name="checkmark-circle-outline" size={22} color={cores.textoClaro} />
            )}
            <Text style={styles.textoBotaoSalvar}>
              {salvando
                ? 'Salvando compra...'
                : produtoVinculadoHistorico
                ? 'Salvar atualização de preço'
                : 'Salvar compra'}
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>

      <SeletorMercadoModal
        visivel={modalMercadoAberto}
        mercados={mercados}
        mercadoSelecionado={mercado}
        aoSelecionar={(nomeEscolhido) => {
          setMercado(nomeEscolhido);
          if (erros.mercado) setErros((ant) => ({ ...ant, mercado: undefined }));
        }}
        aoFechar={() => setModalMercadoAberto(false)}
      />

      <CatalogoCodigoBarrasModal
        visivel={modalCatalogoAberto}
        produtos={produtosCadastrados}
        aoSelecionar={preencherComProdutoCatalogo}
        aoVerHistorico={(produto) =>
          navigation.navigate('DetalheProduto', {
            chaveProduto: produto.chave || gerarChaveProduto(produto),
          })
        }
        aoFechar={() => setModalCatalogoAberto(false)}
      />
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
  scrollConteudo: {
    padding: espacamentos.lg,
    paddingBottom: 40,
  },
  blocoScanner: {
    backgroundColor: cores.superficie,
    borderRadius: bordas.grande,
    padding: espacamentos.md,
    borderWidth: 1,
    borderColor: cores.borda,
    marginBottom: espacamentos.lg,
    ...sombras.cartao,
  },
  cabecalhoScanner: {
    marginBottom: espacamentos.sm,
  },
  tituloSecao: {
    fontSize: tipografia.pequeno,
    fontWeight: '800',
    color: cores.texto,
  },
  botaoReconhecerDestaque: {
    minHeight: TAMANHO_MINIMO_TOQUE + 4,
    paddingHorizontal: espacamentos.md,
    borderRadius: bordas.pilula,
    backgroundColor: cores.primaria,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espacamentos.sm,
    marginBottom: espacamentos.sm,
  },
  iconeDestaqueBotao: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: cores.amareloOferta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botaoCodigoBarrasSecundario: {
    flex: 1,
    minHeight: TAMANHO_MINIMO_TOQUE,
    paddingHorizontal: espacamentos.sm,
    borderRadius: bordas.media,
    backgroundColor: cores.fundo,
    borderWidth: 1,
    borderColor: cores.borda,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  linhaBotoesScanner: {
    flexDirection: 'row',
    gap: espacamentos.sm,
    marginBottom: espacamentos.md,
  },
  botaoCamera: {
    flex: 1,
    minHeight: TAMANHO_MINIMO_TOQUE,
    paddingHorizontal: espacamentos.sm,
    borderRadius: bordas.media,
    backgroundColor: cores.primaria,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  textoBotaoCamera: {
    color: cores.textoClaro,
    fontWeight: '700',
    fontSize: tipografia.pequeno,
  },
  botaoCatalogo: {
    flex: 1,
    minHeight: TAMANHO_MINIMO_TOQUE,
    paddingHorizontal: espacamentos.sm,
    borderRadius: bordas.media,
    backgroundColor: cores.primariaClara,
    borderWidth: 1,
    borderColor: cores.primaria,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  textoBotaoCatalogo: {
    color: cores.primariaEscura,
    fontWeight: '700',
    fontSize: tipografia.pequeno,
  },
  linhaCodigo: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: espacamentos.sm,
  },
  campoCodigoFlex: {
    flex: 1,
  },
  botaoBuscarApi: {
    minWidth: TAMANHO_MINIMO_TOQUE,
    minHeight: TAMANHO_MINIMO_TOQUE,
    borderRadius: bordas.media,
    borderWidth: 1,
    borderColor: cores.primaria,
    backgroundColor: cores.primariaClara,
    alignItems: 'center',
    justifyContent: 'center',
  },
  estadoApi: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacamentos.sm,
    marginTop: espacamentos.xs,
  },
  textoEstadoApi: {
    fontSize: tipografia.pequeno,
    color: cores.textoSecundario,
    flex: 1,
  },
  caixaStatusApi: {
    padding: espacamentos.sm,
    borderRadius: bordas.pequena,
    marginTop: espacamentos.xs,
  },
  statusSucesso: {
    backgroundColor: cores.sucessoClaro,
  },
  statusAviso: {
    backgroundColor: cores.destaqueClaro,
  },
  statusErro: {
    backgroundColor: cores.erroClaro,
  },
  textoStatusApi: {
    fontSize: tipografia.micro,
    color: cores.texto,
  },
  cartaoHistoricoEan: {
    marginTop: espacamentos.sm,
    backgroundColor: cores.fundo,
    borderRadius: bordas.media,
    padding: espacamentos.md,
    borderWidth: 1,
    borderColor: cores.primaria,
    gap: 4,
  },
  topoHistoricoEan: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  tituloHistoricoEan: {
    fontSize: tipografia.pequeno,
    fontWeight: '800',
    color: cores.primariaEscura,
  },
  linhaHistoricoEan: {
    fontSize: tipografia.micro,
    color: cores.texto,
    lineHeight: 18,
  },
  negrito: {
    fontWeight: '700',
  },
  textoVerde: {
    fontWeight: '700',
    color: cores.sucesso,
  },
  textoVermelho: {
    fontWeight: '700',
    color: cores.erro,
  },
  linhaAcoesHistorico: {
    marginTop: espacamentos.xs,
    gap: espacamentos.xs,
  },
  botaoUsarUltimoPreco: {
    alignSelf: 'flex-start',
    minHeight: 34,
    paddingHorizontal: espacamentos.md,
    borderRadius: bordas.pilula,
    backgroundColor: cores.amareloOferta,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  textoBotaoUsarUltimoPreco: {
    fontSize: tipografia.micro,
    fontWeight: '800',
    color: cores.verdeNoite,
  },
  botaoVerHistorico: {
    marginTop: 2,
    minHeight: TAMANHO_MINIMO_TOQUE,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  textoBotaoVerHistorico: {
    fontSize: tipografia.pequeno,
    fontWeight: '700',
    color: cores.primaria,
  },
  blocoMercado: {
    marginBottom: espacamentos.xs,
  },
  cabecalhoCampoMercado: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: espacamentos.xs,
    gap: espacamentos.sm,
  },
  rotuloCampoMercado: {
    fontSize: tipografia.pequeno,
    fontWeight: '600',
    color: cores.texto,
  },
  botaoEscolherMercado: {
    minHeight: TAMANHO_MINIMO_TOQUE,
    paddingHorizontal: espacamentos.md,
    borderRadius: bordas.pilula,
    backgroundColor: cores.primariaClara,
    borderWidth: 1,
    borderColor: cores.primaria,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  textoBotaoEscolher: {
    fontSize: tipografia.micro,
    fontWeight: '700',
    color: cores.primariaEscura,
  },
  caixaSugestoes: {
    marginTop: -espacamentos.sm,
    marginBottom: espacamentos.md,
    backgroundColor: cores.superficie,
    borderRadius: bordas.media,
    borderWidth: 1,
    borderColor: cores.borda,
    overflow: 'hidden',
  },
  cabecalhoSugestoes: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: espacamentos.md,
    paddingVertical: 7,
    backgroundColor: cores.primariaClara,
    borderBottomWidth: 1,
    borderBottomColor: cores.bordaSuave,
  },
  tituloSugestoes: {
    fontSize: 11,
    fontWeight: '700',
    color: cores.primariaEscura,
    flex: 1,
  },
  badgeSemelhanteSugestao: {
    backgroundColor: cores.hortela,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: bordas.pilula,
  },
  textoBadgeSemelhanteSugestao: {
    fontSize: 10,
    fontWeight: '800',
    color: cores.primariaEscura,
  },
  itemSugestao: {
    minHeight: TAMANHO_MINIMO_TOQUE,
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacamentos.sm,
    paddingHorizontal: espacamentos.md,
    paddingVertical: espacamentos.sm,
    borderBottomWidth: 1,
    borderBottomColor: cores.fundo,
  },
  textoSugestaoColuna: {
    flex: 1,
  },
  nomeSugestao: {
    fontSize: tipografia.pequeno,
    fontWeight: '700',
    color: cores.texto,
  },
  bairroSugestao: {
    fontSize: tipografia.micro,
    color: cores.textoSecundario,
  },
  linhaDupla: {
    flexDirection: 'row',
    gap: espacamentos.md,
  },
  colunaMetade: {
    flex: 1,
  },
  rotuloUnidade: {
    fontSize: tipografia.pequeno,
    fontWeight: '600',
    color: cores.texto,
    marginBottom: espacamentos.sm,
  },
  gradeChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: espacamentos.sm,
    marginBottom: espacamentos.lg,
  },
  chip: {
    minWidth: 56,
    minHeight: TAMANHO_MINIMO_TOQUE,
    paddingHorizontal: espacamentos.md,
    borderRadius: bordas.pilula,
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelecionado: {
    backgroundColor: cores.primaria,
    borderColor: cores.primaria,
  },
  textoChip: {
    fontSize: tipografia.corpo,
    fontWeight: '600',
    color: cores.texto,
  },
  textoChipSelecionado: {
    color: cores.textoClaro,
  },
  caixaPrevia: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacamentos.sm,
    backgroundColor: cores.primariaClara,
    padding: espacamentos.md,
    borderRadius: bordas.media,
    marginBottom: espacamentos.sm,
  },
  textoPrevia: {
    flex: 1,
    fontSize: tipografia.pequeno,
    color: cores.texto,
  },
  valorPrevia: {
    ...estilosTipografia.preco,
    color: cores.primariaEscura,
  },
  caixaComparacaoLive: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacamentos.sm,
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
    padding: espacamentos.md,
    borderRadius: bordas.media,
    marginBottom: espacamentos.lg,
  },
  liveAlta: {
    backgroundColor: cores.erroClaro,
    borderColor: cores.erro,
  },
  liveEconomia: {
    backgroundColor: cores.sucessoClaro,
    borderColor: cores.sucesso,
  },
  textoComparacaoLive: {
    flex: 1,
    fontSize: tipografia.pequeno,
    fontWeight: '600',
    color: cores.texto,
  },
  botaoSalvar: {
    marginTop: espacamentos.sm,
    minHeight: 52,
    borderRadius: bordas.pilula,
    backgroundColor: cores.primaria,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espacamentos.sm,
    ...sombras.cartao,
  },
  textoBotaoSalvar: {
    color: cores.textoClaro,
    fontSize: tipografia.subtitulo,
    fontWeight: '700',
  },
  botaoPressionado: {
    opacity: 0.85,
  },
  botaoDesabilitado: {
    opacity: 0.55,
  },
});
