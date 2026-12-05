/**
 * Arquivo: src/context/AuthContext.js
 * Papel na arquitetura: Gerencia a sessão autenticada do usuário no Supabase Auth,
 * persiste tokens com segurança via comprasRepository, renova access_token automaticamente
 * e controla o acesso às rotas protegidas no AppNavigator.
 * Conceitos demonstrados: Context API de autenticação, proteção de rotas,
 * ciclo de vida de sessão JWT (login, cadastro, validação no servidor, refresh e logout).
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
import {
  authSupabaseEstaConfigurado,
  buscarUsuarioAtual,
  cadastrarComEmailSenha,
  encerrarSessaoRemota,
  entrarComEmailSenha,
  renovarSessao,
} from '../services/supabaseAuthService';
import {
  carregarSessaoAuth,
  limparSessaoAuth,
  salvarSessaoAuth,
} from '../storage/comprasRepository';

const AuthContext = createContext(null);

// Margem de 60 segundos antes do vencimento para renovar o JWT preventivamente.
const MARGEM_RENOVACAO_MS = 60 * 1000;

export function AuthProvider({ children }) {
  const [sessao, setSessao] = useState(null);
  const [carregandoSessao, setCarregandoSessao] = useState(true);
  const sessaoRef = useRef(null);

  useEffect(() => {
    sessaoRef.current = sessao;
  }, [sessao]);

  // CONCEITO: Efeito de hidratação da sessão — ao abrir o app, recupera a sessão salva
  // no AsyncStorage, renova o token se estiver vencido e valida o usuário no servidor.
  useEffect(() => {
    let ativo = true;

    async function restaurarSessao() {
      try {
        const sessaoSalva = await carregarSessaoAuth();
        if (!sessaoSalva) {
          if (ativo) setSessao(null);
          return;
        }

        let sessaoAtual = sessaoSalva;

        if (authSupabaseEstaConfigurado()) {
          const precisaRenovar =
            !sessaoAtual.expiraEm || sessaoAtual.expiraEm - Date.now() < MARGEM_RENOVACAO_MS;

          try {
            if (precisaRenovar && sessaoAtual.refreshToken) {
              sessaoAtual = await renovarSessao(sessaoAtual.refreshToken);
              await salvarSessaoAuth(sessaoAtual);
            }

            const usuarioValidado = await buscarUsuarioAtual(sessaoAtual.accessToken);
            if (usuarioValidado) {
              sessaoAtual = { ...sessaoAtual, usuario: usuarioValidado };
              await salvarSessaoAuth(sessaoAtual);
            }
          } catch (erro) {
            const mensagem = String(erro?.message || '').toLowerCase();
            const erroDeRede =
              mensagem.includes('network') ||
              mensagem.includes('tempo esgotado') ||
              mensagem.includes('failed to fetch') ||
              mensagem.includes('verifique sua internet');

            // Se a sessão foi revogada/inválida (não é apenas queda de internet), limpa e pede login.
            if (!erroDeRede) {
              await limparSessaoAuth();
              sessaoAtual = null;
            }
          }
        }

        if (ativo) {
          sessaoRef.current = sessaoAtual;
          setSessao(sessaoAtual);
        }
      } finally {
        if (ativo) {
          setCarregandoSessao(false);
        }
      }
    }

    restaurarSessao();

    return () => {
      ativo = false;
    };
  }, []);

  /**
   * Realiza login com e-mail e senha no Supabase Auth e salva a sessão localmente.
   */
  const entrar = useCallback(async (email, senha) => {
    const novaSessao = await entrarComEmailSenha(email, senha);
    await salvarSessaoAuth(novaSessao);
    sessaoRef.current = novaSessao;
    setSessao(novaSessao);
    return novaSessao;
  }, []);

  /**
   * Cria uma nova conta no Supabase Auth.
   * Se o projeto estiver sem confirmação obrigatória de e-mail, já entra automaticamente.
   */
  const cadastrar = useCallback(async (nome, email, senha) => {
    const resultado = await cadastrarComEmailSenha(nome, email, senha);
    if (resultado.sessao) {
      await salvarSessaoAuth(resultado.sessao);
      sessaoRef.current = resultado.sessao;
      setSessao(resultado.sessao);
    }
    return resultado;
  }, []);

  /**
   * Encerra a sessão no servidor Supabase e limpa o estado local (retorna para a tela de Login).
   */
  const sair = useCallback(async () => {
    const tokenAtual = sessaoRef.current?.accessToken;
    await encerrarSessaoRemota(tokenAtual);
    await limparSessaoAuth();
    sessaoRef.current = null;
    setSessao(null);
  }, []);

  /**
   * Devolve sempre um accessToken válido, renovando via refresh_token se estiver perto de expirar.
   */
  const obterTokenValido = useCallback(async () => {
    const atual = sessaoRef.current;
    if (!atual?.accessToken) {
      return null;
    }

    const pertoDeExpirar = !atual.expiraEm || atual.expiraEm - Date.now() < MARGEM_RENOVACAO_MS;
    if (!pertoDeExpirar) {
      return atual.accessToken;
    }

    if (!atual.refreshToken) {
      return atual.accessToken;
    }

    try {
      const renovada = await renovarSessao(atual.refreshToken);
      await salvarSessaoAuth(renovada);
      sessaoRef.current = renovada;
      setSessao(renovada);
      return renovada.accessToken;
    } catch (erro) {
      console.warn('Não foi possível renovar o token JWT:', erro);
      return atual.accessToken;
    }
  }, []);

  const usuario = sessao?.usuario || null;
  const estaAutenticado = Boolean(sessao?.accessToken && usuario?.id);

  const valorContexto = useMemo(
    () => ({
      sessao,
      usuario,
      estaAutenticado,
      carregandoSessao,
      authConfigurado: authSupabaseEstaConfigurado(),
      entrar,
      cadastrar,
      sair,
      obterTokenValido,
    }),
    [sessao, usuario, estaAutenticado, carregandoSessao, entrar, cadastrar, sair, obterTokenValido]
  );

  return <AuthContext.Provider value={valorContexto}>{children}</AuthContext.Provider>;
}

/**
 * Hook customizado para acessar o estado de autenticação nas telas e na navegação.
 */
export function useAuth() {
  const contexto = useContext(AuthContext);
  if (!contexto) {
    throw new Error('useAuth deve ser usado dentro de um AuthProvider.');
  }
  return contexto;
}
