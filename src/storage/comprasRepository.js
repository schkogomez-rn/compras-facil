/**
 * Arquivo: src/storage/comprasRepository.js
 * Papel na arquitetura: Camada de persistência local (Padrão Repositório). É o ÚNICO arquivo
 * do projeto autorizado a importar e conversar com o AsyncStorage.
 * Conceitos demonstrados: Persistência local, Padrão Repositório, chaves versionadas por usuário,
 * persistência de sessão autenticada, serialização JSON e tratamento de erro com try/catch.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

// CONCEITO: Persistência com chaves versionadas — o sufixo ":v1" permite migrar o formato
// dos dados no futuro, e o id do usuário isola o cache local entre contas no mesmo aparelho.
const CHAVE_SESSAO = '@comprasfacil:sessao:v1';

function chaveCompras(userId) {
  return userId ? `@comprasfacil:compras:${userId}:v1` : '@comprasfacil:compras:v1';
}

function chaveOrcamento(userId) {
  return userId ? `@comprasfacil:orcamento:${userId}:v1` : '@comprasfacil:orcamento:v1';
}

function chaveMercadosCustomizados(userId) {
  return userId
    ? `@comprasfacil:mercados_editados:${userId}:v1`
    : '@comprasfacil:mercados_editados:v1';
}

function chaveNotificacoesComparacaoLimpas(userId) {
  return userId
    ? `@comprasfacil:notif_comparacao_limpas:${userId}:v1`
    : '@comprasfacil:notif_comparacao_limpas:v1';
}

// Por que isolar o AsyncStorage aqui?
// Se trocarmos o AsyncStorage por SecureStore ou SQLite no futuro, alteramos apenas este arquivo,
// sem precisar mexer em nenhuma tela nem nos Contextos.

/**
 * Lê todas as compras salvas localmente para o usuário informado.
 */
export async function carregarCompras(userId) {
  // CONCEITO: Tratamento de erro — leitura de disco pode falhar ou conter JSON inválido;
  // o try/catch impede que o app feche inesperadamente na inicialização.
  try {
    const textoSalvo = await AsyncStorage.getItem(chaveCompras(userId));
    if (!textoSalvo) {
      return [];
    }

    const dados = JSON.parse(textoSalvo);
    return Array.isArray(dados) ? dados : [];
  } catch (erro) {
    console.warn('Falha ao ler compras do AsyncStorage:', erro);
    return [];
  }
}

/**
 * Grava a lista completa de compras no AsyncStorage em formato JSON.
 */
export async function salvarCompras(listaCompras, userId) {
  try {
    const textoJson = JSON.stringify(listaCompras);
    await AsyncStorage.setItem(chaveCompras(userId), textoJson);
  } catch (erro) {
    console.warn('Falha ao salvar compras no AsyncStorage:', erro);
    throw new Error('Não foi possível salvar os dados no aparelho.');
  }
}

/**
 * Lê o valor do orçamento mensal configurado pelo usuário.
 */
export async function carregarOrcamentoMensal(userId) {
  try {
    const textoSalvo = await AsyncStorage.getItem(chaveOrcamento(userId));
    if (!textoSalvo) {
      return 0;
    }

    const valor = Number(JSON.parse(textoSalvo));
    return Number.isFinite(valor) && valor > 0 ? valor : 0;
  } catch (erro) {
    console.warn('Falha ao ler orçamento mensal:', erro);
    return 0;
  }
}

/**
 * Salva o valor do orçamento mensal no dispositivo.
 */
export async function salvarOrcamentoMensal(valorOrcamento, userId) {
  try {
    const numeroSeguro = Number.isFinite(valorOrcamento) && valorOrcamento > 0 ? valorOrcamento : 0;
    await AsyncStorage.setItem(chaveOrcamento(userId), JSON.stringify(numeroSeguro));
  } catch (erro) {
    console.warn('Falha ao salvar orçamento mensal:', erro);
    throw new Error('Não foi possível salvar o orçamento mensal.');
  }
}

/**
 * Lê edições locais feitas pelo usuário nos dados dos mercados (mapa por id).
 */
export async function carregarMercadosCustomizados(userId) {
  try {
    const textoSalvo = await AsyncStorage.getItem(chaveMercadosCustomizados(userId));
    if (!textoSalvo) {
      return {};
    }

    const dados = JSON.parse(textoSalvo);
    return dados && typeof dados === 'object' && !Array.isArray(dados) ? dados : {};
  } catch (erro) {
    console.warn('Falha ao ler mercados editados do AsyncStorage:', erro);
    return {};
  }
}

/**
 * Salva o mapa de mercados editados pelo usuário no AsyncStorage.
 */
export async function salvarMercadosCustomizados(mapaMercados, userId) {
  try {
    await AsyncStorage.setItem(
      chaveMercadosCustomizados(userId),
      JSON.stringify(mapaMercados || {})
    );
  } catch (erro) {
    console.warn('Falha ao salvar mercados editados:', erro);
    throw new Error('Não foi possível salvar as alterações do mercado no aparelho.');
  }
}

/**
 * Lê os IDs das notificações comparativas que o usuário já limpou/dispensou.
 */
export async function carregarNotificacoesComparacaoLimpas(userId) {
  try {
    const textoSalvo = await AsyncStorage.getItem(chaveNotificacoesComparacaoLimpas(userId));
    if (!textoSalvo) {
      return [];
    }

    const dados = JSON.parse(textoSalvo);
    return Array.isArray(dados) ? dados.map(String) : [];
  } catch (erro) {
    console.warn('Falha ao ler notificações comparativas limpas:', erro);
    return [];
  }
}

/**
 * Salva os IDs das notificações comparativas limpas pelo usuário no AsyncStorage.
 */
export async function salvarNotificacoesComparacaoLimpas(listaIds, userId) {
  try {
    const idsSeguros = Array.isArray(listaIds) ? Array.from(new Set(listaIds.map(String))) : [];
    await AsyncStorage.setItem(
      chaveNotificacoesComparacaoLimpas(userId),
      JSON.stringify(idsSeguros)
    );
  } catch (erro) {
    console.warn('Falha ao salvar notificações comparativas limpas:', erro);
  }
}

/**
 * Lê a sessão autenticada do Supabase salva localmente (tokens e dados básicos do usuário).
 */
export async function carregarSessaoAuth() {
  try {
    const textoSalvo = await AsyncStorage.getItem(CHAVE_SESSAO);
    if (!textoSalvo) {
      return null;
    }

    const sessao = JSON.parse(textoSalvo);
    if (!sessao || !sessao.accessToken || !sessao.refreshToken) {
      return null;
    }
    return sessao;
  } catch (erro) {
    console.warn('Falha ao ler sessão de autenticação:', erro);
    return null;
  }
}

/**
 * Salva a sessão autenticada do Supabase para manter o usuário logado ao reabrir o app.
 */
export async function salvarSessaoAuth(sessao) {
  try {
    if (!sessao) {
      await AsyncStorage.removeItem(CHAVE_SESSAO);
      return;
    }
    await AsyncStorage.setItem(CHAVE_SESSAO, JSON.stringify(sessao));
  } catch (erro) {
    console.warn('Falha ao salvar sessão de autenticação:', erro);
  }
}

/**
 * Remove a sessão salva localmente ao encerrar a conta (logout).
 */
export async function limparSessaoAuth() {
  try {
    await AsyncStorage.removeItem(CHAVE_SESSAO);
  } catch (erro) {
    console.warn('Falha ao limpar sessão de autenticação:', erro);
  }
}
