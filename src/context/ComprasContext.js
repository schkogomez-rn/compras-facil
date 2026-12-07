/**
 * Arquivo: src/context/ComprasContext.js
 * Papel na arquitetura: Estado global de compras, orçamento mensal, mercados e catálogo
 * de consulta por código de barras (produtos_codigo_barras).
 * Faz a ponte offline-first entre as telas, o repositório local (AsyncStorage isolado por user_id)
 * e o banco externo na nuvem (Supabase com RLS por auth.uid()).
 * Conceitos demonstrados: Context API, integração entre AuthContext e ComprasContext,
 * useState, useEffect, useCallback, useMemo, useRef e sincronização autenticada.
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { MERCADOS_NATAL } from '../data/mercadosNatal';
import { PRODUTOS_NFCE } from '../data/produtosNfce';
import {
  atualizarMercadoRemoto,
  buscarOrcamentoRemoto,
  buscarProdutoCodigoBarrasRemoto,
  enviarComprasEmLote,
  listarComprasRemotas,
  listarMercadosRemotos,
  listarProdutosCodigoBarrasRemotos,
  removerCompraRemota,
  salvarCompraRemota,
  salvarOrcamentoRemoto,
  supabaseEstaConfigurado,
} from '../services/supabaseService';
import {
  carregarCompras,
  carregarMercadosCustomizados,
  carregarNotificacoesComparacaoLimpas,
  carregarOrcamentoMensal,
  salvarCompras,
  salvarMercadosCustomizados,
  salvarNotificacoesComparacaoLimpas,
  salvarOrcamentoMensal,
} from '../storage/comprasRepository';
import { gerarNotificacoesComparativasMensais } from '../utils/alertasOrcamento';
import {
  agruparPorProduto,
  calcularPrecoBase,
  hojeISO,
  ordenarMaisRecentePrimeiro,
} from '../utils/preco';
import { useAuth } from './AuthContext';

// CONCEITO: Contexto — compartilha compras, catálogo por código de barras, orçamento,
// mercados e status da nuvem entre todas as telas protegidas sem prop drilling.
const ComprasContext = createContext(null);

/**
 * Monta o catálogo de consulta por código de barras localmente a partir das compras
 * (garante funcionamento 100% offline com os mesmos campos de public.produtos_codigo_barras).
 */
function construirCatalogoLocalCodigoBarras(listaCompras) {
  const porCodigo = new Map();

  for (const compra of listaCompras) {
    const codigo = String(compra.codigoBarras || '').replace(/\D/g, '');
    if (codigo.length < 8) {
      continue;
    }

    const { precoBase, unidadeBase } = calcularPrecoBase(
      compra.preco,
      compra.conteudo,
      compra.unidade
    );
    const registro = { ...compra, codigoBarras: codigo, precoBase, unidadeBase };

    if (!porCodigo.has(codigo)) {
      porCodigo.set(codigo, [registro]);
    } else {
      porCodigo.get(codigo).push(registro);
    }
  }

  const resultado = [];
  for (const [codigoBarras, registros] of porCodigo.entries()) {
    const ordenados = [...registros].sort(ordenarMaisRecentePrimeiro);
    const ultima = ordenados[0];
    const anterior = ordenados[1] || null;

    let melhor = ordenados[0];
    let maiorPrecoBase = ordenados[0].precoBase;
    for (const item of ordenados) {
      if (item.precoBase < melhor.precoBase) {
        melhor = item;
      }
      if (item.precoBase > maiorPrecoBase) {
        maiorPrecoBase = item.precoBase;
      }
    }

    const variacaoPercentual =
      anterior && anterior.precoBase > 0
        ? Number((((ultima.precoBase - anterior.precoBase) / anterior.precoBase) * 100).toFixed(2))
        : null;

    resultado.push({
      codigoBarras,
      nome: ultima.nome,
      marca: ultima.marca || '',
      conteudoPadrao: Number(ultima.conteudo),
      unidadePadrao: ultima.unidade,
      unidadeBase: ultima.unidadeBase,
      ultimoPreco: Number(ultima.preco),
      ultimoPrecoBase: ultima.precoBase,
      precoBaseAnterior: anterior ? anterior.precoBase : null,
      variacaoPercentual,
      menorPrecoBase: melhor.precoBase,
      maiorPrecoBase,
      ultimoMercado: ultima.mercado,
      melhorMercado: melhor.mercado,
      totalRegistros: ordenados.length,
      ultimaData: ultima.data,
      atualizadoEm: ultima.data,
    });
  }

  return resultado.sort((a, b) => (b.ultimaData || '').localeCompare(a.ultimaData || ''));
}

/**
 * Monta o catálogo unificado de TODOS os produtos cadastrados a partir do histórico de compras
 * (com ou sem código de barras), mantendo Cadastrados, Registrar, Histórico e Comparar sincronizados.
 */
function construirCatalogoProdutosCadastrados(produtosAgrupados, catalogoRemoto) {
  const mapaRemotoPorEan = new Map();
  if (Array.isArray(catalogoRemoto)) {
    for (const item of catalogoRemoto) {
      const codigo = String(item?.codigoBarras || '').replace(/\D/g, '');
      if (codigo.length >= 8) {
        mapaRemotoPorEan.set(codigo, item);
      }
    }
  }

  return produtosAgrupados
    .map((grupo) => {
      const ordenadas = grupo.compras || [];
      const ultima = ordenadas[0] || grupo.melhorCompra;
      const anterior = ordenadas[1] || null;
      const codigoLimpo = String(grupo.codigoBarras || '').replace(/\D/g, '');
      const remoto = codigoLimpo.length >= 8 ? mapaRemotoPorEan.get(codigoLimpo) : null;

      let maiorPrecoBase = ultima?.precoBase || 0;
      for (const item of ordenadas) {
        if (item.precoBase > maiorPrecoBase) {
          maiorPrecoBase = item.precoBase;
        }
      }

      const variacaoPercentual =
        anterior && anterior.precoBase > 0
          ? Number((((ultima.precoBase - anterior.precoBase) / anterior.precoBase) * 100).toFixed(2))
          : null;

      return {
        chave: grupo.chave,
        codigoBarras: codigoLimpo,
        nome: ultima?.nome || grupo.nome,
        marca: ultima?.marca ?? grupo.marca ?? '',
        conteudoPadrao: Number(ultima?.conteudo) || 1,
        unidadePadrao: ultima?.unidade || 'un',
        unidadeBase: grupo.unidadeBase,
        ultimoPreco: Number(ultima?.preco) || 0,
        ultimoPrecoBase: ultima?.precoBase || 0,
        precoBaseAnterior: anterior ? anterior.precoBase : null,
        variacaoPercentual,
        menorPrecoBase: grupo.melhorCompra?.precoBase || 0,
        maiorPrecoBase,
        ultimoMercado: ultima?.mercado || '',
        melhorMercado: grupo.melhorCompra?.mercado || '',
        totalRegistros: grupo.totalRegistros,
        totalMercados: grupo.totalMercados,
        ultimaData: grupo.ultimaData,
        atualizadoEm: grupo.ultimaData,
        origem: remoto ? 'supabase' : 'historico',
      };
    })
    .sort((a, b) => {
      const cmpData = (b.ultimaData || '').localeCompare(a.ultimaData || '');
      if (cmpData !== 0) {
        return cmpData;
      }
      return a.nome.localeCompare(b.nome, 'pt-BR');
    });
}

/**
 * Garante a carga inicial dos produtos da NFC-e apenas quando o usuário ainda não tem
 * compras salvas, preservando sempre todos os novos cadastros, edições e exclusões.
 */
function prepararComprasIniciais(listaSalva) {
  if (Array.isArray(listaSalva) && listaSalva.length > 0) {
    return { lista: listaSalva, inicializouPadrao: false };
  }
  return { lista: PRODUTOS_NFCE, inicializouPadrao: true };
}

function aplicarEdicoesMercados(listaBase, mapaOverrides) {
  if (!mapaOverrides || typeof mapaOverrides !== 'object') {
    return listaBase;
  }

  return listaBase.map((mercado) => {
    const editado = mapaOverrides[mercado.id];
    if (!editado) {
      return mercado;
    }
    return {
      ...mercado,
      ...editado,
      id: mercado.id,
    };
  });
}

export function ComprasProvider({ children }) {
  const { usuario, estaAutenticado, obterTokenValido } = useAuth();
  const userId = usuario?.id || null;

  // CONCEITO: Estado (useState) — guarda os dados reativos que disparam re-renderização na interface.
  const [compras, setCompras] = useState([]);
  const [orcamentoMensal, setOrcamentoMensalState] = useState(0);
  const [mercados, setMercados] = useState(MERCADOS_NATAL);
  const [mercadosVemDaNuvem, setMercadosVemDaNuvem] = useState(false);
  const [catalogoRemotoCodigoBarras, setCatalogoRemotoCodigoBarras] = useState(null);
  const [idsNotificacoesLimpas, setIdsNotificacoesLimpas] = useState([]);
  const [carregando, setCarregando] = useState(false);
  const [sincronizando, setSincronizando] = useState(false);
  const [erroPersistencia, setErroPersistencia] = useState('');
  const [statusNuvem, setStatusNuvem] = useState('local');
  const [mensagemNuvem, setMensagemNuvem] = useState('Aguardando login...');

  const comprasRef = useRef([]);
  const orcamentoRef = useRef(0);
  const mercadosCustomizadosRef = useRef({});
  const idsPendentesEnvioRef = useRef(new Set());

  useEffect(() => {
    comprasRef.current = compras;
  }, [compras]);

  useEffect(() => {
    orcamentoRef.current = orcamentoMensal;
  }, [orcamentoMensal]);

  /**
   * Sincroniza compras, orçamento, mercados e catálogo por código de barras com o Supabase.
   */
  const sincronizarComNuvem = useCallback(async () => {
    if (!estaAutenticado || !userId) {
      return false;
    }

    if (!supabaseEstaConfigurado()) {
      setStatusNuvem('local');
      setMensagemNuvem('Modo local (configure o .env para sincronizar com o Supabase)');
      return false;
    }

    const accessToken = await obterTokenValido();
    if (!accessToken) {
      setStatusNuvem('erro');
      setMensagemNuvem('Sessão expirada. Faça login novamente.');
      return false;
    }

    setSincronizando(true);
    setStatusNuvem('sincronizando');
    setMensagemNuvem('Atualizando nuvem...');

    try {
      // 1) Envia compras criadas enquanto o aparelho estava sem internet.
      if (idsPendentesEnvioRef.current.size > 0) {
        const pendentes = comprasRef.current.filter((item) =>
          idsPendentesEnvioRef.current.has(item.id)
        );
        if (pendentes.length > 0) {
          await enviarComprasEmLote(pendentes, accessToken, userId);
        }
        idsPendentesEnvioRef.current.clear();
      }

      // 2) Busca os dados autenticados do usuário em paralelo (RLS filtra por auth.uid()).
      const [comprasRemotas, orcamentoRemoto, mercadosRemotos, catalogoRemoto] =
        await Promise.all([
          listarComprasRemotas(accessToken),
          buscarOrcamentoRemoto(accessToken, userId),
          listarMercadosRemotos(accessToken),
          listarProdutosCodigoBarrasRemotos(accessToken),
        ]);

      // 3) Preserva todos os cadastros do usuário na nuvem; só envia carga inicial se o banco estiver vazio.
      let comprasFinais = comprasRemotas;
      let catalogoFinal = catalogoRemoto;

      if (comprasRemotas.length === 0) {
        const baseParaEnviar =
          comprasRef.current.length > 0 ? comprasRef.current : PRODUTOS_NFCE;
        if (baseParaEnviar.length > 0) {
          await enviarComprasEmLote(baseParaEnviar, accessToken, userId);
          comprasFinais = baseParaEnviar;
          catalogoFinal = await listarProdutosCodigoBarrasRemotos(accessToken);
        }
      }

      comprasRef.current = comprasFinais;
      await salvarCompras(comprasFinais, userId);
      setCompras(comprasFinais);
      setCatalogoRemotoCodigoBarras(catalogoFinal);

      let orcamentoFinal = orcamentoRemoto;
      if (orcamentoRemoto === 0 && orcamentoRef.current > 0) {
        await salvarOrcamentoRemoto(orcamentoRef.current, accessToken, userId);
        orcamentoFinal = orcamentoRef.current;
      }

      await salvarOrcamentoMensal(orcamentoFinal, userId);
      setOrcamentoMensalState(orcamentoFinal);

      if (mercadosRemotos.length > 0) {
        setMercados(aplicarEdicoesMercados(mercadosRemotos, mercadosCustomizadosRef.current));
        setMercadosVemDaNuvem(true);
      } else {
        setMercados(aplicarEdicoesMercados(MERCADOS_NATAL, mercadosCustomizadosRef.current));
        setMercadosVemDaNuvem(false);
      }

      setStatusNuvem('conectado');
      setMensagemNuvem('Nuvem atualizada');
      return true;
    } catch (erro) {
      console.warn('Falha na sincronização com o Supabase:', erro);
      setStatusNuvem('erro');
      setMensagemNuvem('Não atualizado na nuvem · Toque para sincronizar');
      return false;
    } finally {
      setSincronizando(false);
    }
  }, [estaAutenticado, obterTokenValido, userId, usuario?.email]);

  // CONCEITO: Efeito reativo à autenticação — isola completamente o estado entre contas.
  useEffect(() => {
    let ativo = true;

    if (!estaAutenticado || !userId) {
      comprasRef.current = [];
      orcamentoRef.current = 0;
      mercadosCustomizadosRef.current = {};
      idsPendentesEnvioRef.current.clear();
      setCompras([]);
      setOrcamentoMensalState(0);
      setMercados(MERCADOS_NATAL);
      setMercadosVemDaNuvem(false);
      setCatalogoRemotoCodigoBarras(null);
      setIdsNotificacoesLimpas([]);
      setCarregando(false);
      setStatusNuvem('local');
      setMensagemNuvem('Faça login para sincronizar com o Supabase');
      return () => {
        ativo = false;
      };
    }

    async function inicializarDadosUsuario() {
      setCarregando(true);
      setErroPersistencia('');

      try {
        const [comprasSalvas, orcamentoSalvo, mercadosEditados, notificacoesLimpasSalvas] =
          await Promise.all([
            carregarCompras(userId),
            carregarOrcamentoMensal(userId),
            carregarMercadosCustomizados(userId),
            carregarNotificacoesComparacaoLimpas(userId),
          ]);

        const { lista: comprasIniciais, inicializouPadrao } = prepararComprasIniciais(comprasSalvas);
        if (inicializouPadrao) {
          await salvarCompras(comprasIniciais, userId);
        }

        if (ativo) {
          comprasRef.current = comprasIniciais;
          orcamentoRef.current = orcamentoSalvo;
          mercadosCustomizadosRef.current = mercadosEditados;
          setCompras(comprasIniciais);
          setOrcamentoMensalState(orcamentoSalvo);
          setMercados(aplicarEdicoesMercados(MERCADOS_NATAL, mercadosEditados));
          setIdsNotificacoesLimpas(notificacoesLimpasSalvas);
        }
      } catch (erro) {
        if (ativo) {
          setErroPersistencia('Não foi possível carregar os registros salvos.');
        }
      } finally {
        if (ativo) {
          setCarregando(false);
        }
      }

      if (ativo && supabaseEstaConfigurado()) {
        await sincronizarComNuvem();
      }
    }

    inicializarDadosUsuario();

    return () => {
      ativo = false;
    };
  }, [estaAutenticado, sincronizarComNuvem, userId]);

  /**
   * Adiciona uma nova compra: grava no AsyncStorage (offline-first), envia para o Supabase
   * (o trigger no PostgreSQL atualiza public.produtos_codigo_barras automaticamente) e
   * recarrega o catálogo remoto.
   */
  const adicionarCompra = useCallback(
    async (dadosNovaCompra) => {
      setErroPersistencia('');

      const novaCompra = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        nome: dadosNovaCompra.nome.trim(),
        marca: (dadosNovaCompra.marca || '').trim(),
        mercado: dadosNovaCompra.mercado.trim(),
        preco: Number(dadosNovaCompra.preco),
        conteudo: Number(dadosNovaCompra.conteudo),
        unidade: dadosNovaCompra.unidade,
        codigoBarras: (dadosNovaCompra.codigoBarras || '').replace(/\D/g, ''),
        data: dadosNovaCompra.data || hojeISO(),
      };

      const listaAtualizada = [novaCompra, ...comprasRef.current];
      comprasRef.current = listaAtualizada;
      await salvarCompras(listaAtualizada, userId);
      setCompras(listaAtualizada);

      if (estaAutenticado && userId && supabaseEstaConfigurado()) {
        try {
          const accessToken = await obterTokenValido();
          await salvarCompraRemota(novaCompra, accessToken, userId);
          const catalogoAtualizado = await listarProdutosCodigoBarrasRemotos(accessToken);
          setCatalogoRemotoCodigoBarras(catalogoAtualizado);
          setStatusNuvem('conectado');
          setMensagemNuvem(`Sincronizado (${usuario?.email || 'conta ativa'})`);
        } catch (erro) {
          console.warn('Compra salva apenas localmente; será enviada ao sincronizar:', erro);
          idsPendentesEnvioRef.current.add(novaCompra.id);
          setCatalogoRemotoCodigoBarras(null);
          setStatusNuvem('erro');
          setMensagemNuvem('Salvo no aparelho (puxe para sincronizar com o Supabase).');
        }
      }

      return novaCompra;
    },
    [estaAutenticado, obterTokenValido, userId, usuario?.email]
  );

  /**
   * Remove uma compra pelo id no cache local e no Supabase (o trigger recalcula o catálogo EAN).
   */
  const removerCompra = useCallback(
    async (idCompra) => {
      setErroPersistencia('');
      const listaAtualizada = comprasRef.current.filter((item) => item.id !== idCompra);
      comprasRef.current = listaAtualizada;
      await salvarCompras(listaAtualizada, userId);
      setCompras(listaAtualizada);
      idsPendentesEnvioRef.current.delete(idCompra);

      if (estaAutenticado && userId && supabaseEstaConfigurado()) {
        try {
          const accessToken = await obterTokenValido();
          await removerCompraRemota(idCompra, accessToken);
          const catalogoAtualizado = await listarProdutosCodigoBarrasRemotos(accessToken);
          setCatalogoRemotoCodigoBarras(catalogoAtualizado);
          setStatusNuvem('conectado');
          setMensagemNuvem('Nuvem atualizada');
        } catch (erro) {
          console.warn('Erro ao remover compra no Supabase:', erro);
          setCatalogoRemotoCodigoBarras(null);
          setStatusNuvem('erro');
          setMensagemNuvem('Não atualizado na nuvem · Toque para sincronizar');
        }
      }
    },
    [estaAutenticado, obterTokenValido, userId]
  );

  /**
   * Atualiza todos os campos de uma compra existente no cache local e no Supabase.
   */
  const atualizarCompra = useCallback(
    async (compraEditada) => {
      setErroPersistencia('');
      const compraNormalizada = {
        ...compraEditada,
        nome: String(compraEditada.nome || '').trim(),
        marca: String(compraEditada.marca || '').trim(),
        mercado: String(compraEditada.mercado || '').trim(),
        preco: Number(compraEditada.preco),
        conteudo: Number(compraEditada.conteudo),
        unidade: compraEditada.unidade || 'un',
        codigoBarras: String(compraEditada.codigoBarras || '').replace(/\D/g, ''),
        data: compraEditada.data || hojeISO(),
      };

      const listaAtualizada = comprasRef.current.map((item) =>
        item.id === compraNormalizada.id ? compraNormalizada : item
      );
      comprasRef.current = listaAtualizada;
      await salvarCompras(listaAtualizada, userId);
      setCompras(listaAtualizada);

      if (estaAutenticado && userId && supabaseEstaConfigurado()) {
        try {
          const accessToken = await obterTokenValido();
          await salvarCompraRemota(compraNormalizada, accessToken, userId);
          const catalogoAtualizado = await listarProdutosCodigoBarrasRemotos(accessToken);
          setCatalogoRemotoCodigoBarras(catalogoAtualizado);
          setStatusNuvem('conectado');
          setMensagemNuvem('Nuvem atualizada');
        } catch (erro) {
          console.warn('Erro ao atualizar compra no Supabase:', erro);
          idsPendentesEnvioRef.current.add(compraNormalizada.id);
          setCatalogoRemotoCodigoBarras(null);
          setStatusNuvem('erro');
          setMensagemNuvem('Não atualizado na nuvem · Toque para sincronizar');
        }
      }

      return compraNormalizada;
    },
    [estaAutenticado, obterTokenValido, userId]
  );

  /**
   * Atualiza os dados de um mercado (nome, rede, bairro, endereço, horário, telefone e coordenadas),
   * persistindo localmente e tentando sincronizar com o Supabase quando permitido.
   */
  const atualizarMercado = useCallback(
    async (mercadoEditado) => {
      setErroPersistencia('');
      const mercadoNormalizado = {
        ...mercadoEditado,
        id: String(mercadoEditado.id),
        nome: String(mercadoEditado.nome || '').trim(),
        rede: String(mercadoEditado.rede || '').trim(),
        bairro: String(mercadoEditado.bairro || '').trim(),
        endereco: String(mercadoEditado.endereco || '').trim(),
        horario: String(mercadoEditado.horario || '').trim(),
        telefone: String(mercadoEditado.telefone || '').trim(),
        latitude: Number.isFinite(Number(mercadoEditado.latitude))
          ? Number(mercadoEditado.latitude)
          : 0,
        longitude: Number.isFinite(Number(mercadoEditado.longitude))
          ? Number(mercadoEditado.longitude)
          : 0,
      };

      const novoMapa = {
        ...mercadosCustomizadosRef.current,
        [mercadoNormalizado.id]: mercadoNormalizado,
      };
      mercadosCustomizadosRef.current = novoMapa;
      await salvarMercadosCustomizados(novoMapa, userId);

      setMercados((listaAtual) =>
        listaAtual.map((item) =>
          item.id === mercadoNormalizado.id ? { ...item, ...mercadoNormalizado } : item
        )
      );

      if (estaAutenticado && userId && supabaseEstaConfigurado()) {
        try {
          const accessToken = await obterTokenValido();
          if (accessToken) {
            await atualizarMercadoRemoto(mercadoNormalizado, accessToken);
          }
        } catch (erro) {
          // A tabela public.mercados é somente leitura por RLS padrão; alterações seguem salvas localmente.
          console.warn('Edição do mercado mantida localmente:', erro?.message || erro);
        }
      }

      return mercadoNormalizado;
    },
    [estaAutenticado, obterTokenValido, userId]
  );

  /**
   * Atualiza e persiste o orçamento mensal do usuário no AsyncStorage e no Supabase.
   */
  const definirOrcamentoMensal = useCallback(
    async (novoValor) => {
      setErroPersistencia('');
      const valorValido = Number.isFinite(novoValor) && novoValor > 0 ? novoValor : 0;
      await salvarOrcamentoMensal(valorValido, userId);
      setOrcamentoMensalState(valorValido);

      if (estaAutenticado && userId && supabaseEstaConfigurado()) {
        try {
          const accessToken = await obterTokenValido();
          await salvarOrcamentoRemoto(valorValido, accessToken, userId);
          setStatusNuvem('conectado');
          setMensagemNuvem(`Sincronizado (${usuario?.email || 'conta ativa'})`);
        } catch (erro) {
          console.warn('Erro ao salvar orçamento no Supabase:', erro);
          setStatusNuvem('erro');
          setMensagemNuvem('Orçamento salvo no aparelho (sem conexão com a nuvem).');
        }
      }
    },
    [estaAutenticado, obterTokenValido, userId, usuario?.email]
  );

  // Catálogo local derivado das compras (fallback imediato e offline).
  const catalogoLocalCodigoBarras = useMemo(
    () => construirCatalogoLocalCodigoBarras(compras),
    [compras]
  );

  // Usa a tabela do Supabase quando sincronizada; se estiver offline ou pendente, usa o cálculo local.
  const produtosCodigoBarras = useMemo(() => {
    if (Array.isArray(catalogoRemotoCodigoBarras) && idsPendentesEnvioRef.current.size === 0) {
      return catalogoRemotoCodigoBarras;
    }
    return catalogoLocalCodigoBarras;
  }, [catalogoLocalCodigoBarras, catalogoRemotoCodigoBarras]);

  /**
   * Consulta um código de barras na tabela public.produtos_codigo_barras (Supabase)
   * com fallback automático para o catálogo local em caso de falta de internet.
   */
  const buscarCatalogoPorCodigoBarras = useCallback(
    async (codigoBarras) => {
      const codigoLimpo = String(codigoBarras || '').replace(/\D/g, '');
      if (codigoLimpo.length < 8) {
        return null;
      }

      if (estaAutenticado && supabaseEstaConfigurado()) {
        try {
          const accessToken = await obterTokenValido();
          if (accessToken) {
            const remoto = await buscarProdutoCodigoBarrasRemoto(codigoLimpo, accessToken);
            if (remoto) {
              return { ...remoto, origem: 'supabase' };
            }
          }
        } catch (erro) {
          console.warn('Consulta remota por código de barras falhou; usando catálogo local:', erro);
        }
      }

      const local = catalogoLocalCodigoBarras.find(
        (item) => item.codigoBarras === codigoLimpo
      );
      return local ? { ...local, origem: 'local' } : null;
    },
    [catalogoLocalCodigoBarras, estaAutenticado, obterTokenValido]
  );

  // Por que useMemo no agrupamento?
  // Agrupar e ordenar percorre todas as compras; com useMemo, esse cálculo só roda novamente
  // quando o array "compras" mudar de fato, preservando a fluidez da interface.
  const produtosAgrupados = useMemo(() => agruparPorProduto(compras), [compras]);

  // Catálogo completo de TODOS os produtos cadastrados (com ou sem código de barras),
  // interligado em tempo real com o histórico de compras e o Supabase.
  const produtosCadastrados = useMemo(
    () => construirCatalogoProdutosCadastrados(produtosAgrupados, catalogoRemotoCodigoBarras),
    [produtosAgrupados, catalogoRemotoCodigoBarras]
  );

  const comprasOrdenadas = useMemo(
    () => [...compras].sort(ordenarMaisRecentePrimeiro),
    [compras]
  );

  // Notificações comparativas de alterações de valores a cada mês (gasto mensal + produtos).
  const todasNotificacoesComparacao = useMemo(
    () => gerarNotificacoesComparativasMensais(compras),
    [compras]
  );

  const notificacoesComparacao = useMemo(() => {
    if (idsNotificacoesLimpas.length === 0) {
      return todasNotificacoesComparacao;
    }
    const conjuntoLimpas = new Set(idsNotificacoesLimpas);
    return todasNotificacoesComparacao.filter((item) => !conjuntoLimpas.has(item.id));
  }, [idsNotificacoesLimpas, todasNotificacoesComparacao]);

  const limparNotificacoesComparacao = useCallback(async () => {
    const novosIds = Array.from(
      new Set([
        ...idsNotificacoesLimpas,
        ...todasNotificacoesComparacao.map((item) => item.id),
      ])
    );
    setIdsNotificacoesLimpas(novosIds);
    await salvarNotificacoesComparacaoLimpas(novosIds, userId);
  }, [idsNotificacoesLimpas, todasNotificacoesComparacao, userId]);

  const dispensarNotificacaoComparacao = useCallback(
    async (idNotificacao) => {
      if (!idNotificacao) {
        return;
      }
      const novosIds = Array.from(new Set([...idsNotificacoesLimpas, String(idNotificacao)]));
      setIdsNotificacoesLimpas(novosIds);
      await salvarNotificacoesComparacaoLimpas(novosIds, userId);
    },
    [idsNotificacoesLimpas, userId]
  );

  const restaurarNotificacoesComparacao = useCallback(async () => {
    setIdsNotificacoesLimpas([]);
    await salvarNotificacoesComparacaoLimpas([], userId);
  }, [userId]);

  const buscarProdutoPorChave = useCallback(
    (chaveProduto) => produtosAgrupados.find((grupo) => grupo.chave === chaveProduto) || null,
    [produtosAgrupados]
  );

  const buscarCadastradoPorChave = useCallback(
    (chaveProduto) => produtosCadastrados.find((item) => item.chave === chaveProduto) || null,
    [produtosCadastrados]
  );

  const buscarMercadoPorId = useCallback(
    (idMercado) => mercados.find((item) => item.id === idMercado) || null,
    [mercados]
  );

  const valorContexto = useMemo(
    () => ({
      compras: comprasOrdenadas,
      produtosAgrupados,
      produtosCadastrados,
      produtosCodigoBarras,
      notificacoesComparacao,
      totalNotificacoesComparacaoGeradas: todasNotificacoesComparacao.length,
      orcamentoMensal,
      mercados,
      mercadosVemDaNuvem,
      carregando,
      sincronizando,
      statusNuvem,
      mensagemNuvem,
      erroPersistencia,
      adicionarCompra,
      atualizarCompra,
      removerCompra,
      atualizarMercado,
      definirOrcamentoMensal,
      buscarProdutoPorChave,
      buscarCadastradoPorChave,
      buscarMercadoPorId,
      buscarCatalogoPorCodigoBarras,
      sincronizarComNuvem,
      limparNotificacoesComparacao,
      dispensarNotificacaoComparacao,
      restaurarNotificacoesComparacao,
    }),
    [
      comprasOrdenadas,
      produtosAgrupados,
      produtosCadastrados,
      produtosCodigoBarras,
      notificacoesComparacao,
      todasNotificacoesComparacao.length,
      orcamentoMensal,
      mercados,
      mercadosVemDaNuvem,
      carregando,
      sincronizando,
      statusNuvem,
      mensagemNuvem,
      erroPersistencia,
      adicionarCompra,
      atualizarCompra,
      removerCompra,
      atualizarMercado,
      definirOrcamentoMensal,
      buscarProdutoPorChave,
      buscarCadastradoPorChave,
      buscarMercadoPorId,
      buscarCatalogoPorCodigoBarras,
      sincronizarComNuvem,
      limparNotificacoesComparacao,
      dispensarNotificacaoComparacao,
      restaurarNotificacoesComparacao,
    ]
  );

  return <ComprasContext.Provider value={valorContexto}>{children}</ComprasContext.Provider>;
}

/**
 * Hook customizado para consumir o ComprasContext com segurança.
 */
export function useCompras() {
  const contexto = useContext(ComprasContext);
  if (!contexto) {
    throw new Error('useCompras deve ser usado dentro de um ComprasProvider.');
  }
  return contexto;
}
