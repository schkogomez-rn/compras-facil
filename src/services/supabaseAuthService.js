/**
 * Arquivo: src/services/supabaseAuthService.js
 * Papel na arquitetura: Camada de autenticação com o Supabase Auth (GoTrue REST API),
 * usando apenas fetch nativo e a chave publicável (EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY).
 * Conceitos demonstrados: Autenticação JWT, cadastro/login com e-mail e senha,
 * renovação de token (refresh_token), validação de sessão no servidor (/auth/v1/user) e logout.
 */

const SUPABASE_URL = String(process.env.EXPO_PUBLIC_SUPABASE_URL || '')
  .trim()
  .replace(/\/+$/, '');

// Prefere a nova chave publishable (sb_publishable_...); mantém fallback para legacy anon key.
const SUPABASE_PUBLIC_KEY = String(
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
    ''
).trim();

const TEMPO_LIMITE_MS = 10000;

export function authSupabaseEstaConfigurado() {
  return Boolean(
    SUPABASE_URL &&
      SUPABASE_PUBLIC_KEY &&
      !SUPABASE_URL.includes('SEU-PROJETO-AQUI') &&
      !SUPABASE_PUBLIC_KEY.includes('SUA-CHAVE')
  );
}

/**
 * Traduz mensagens técnicas do Supabase Auth para português claro ao usuário final.
 */
function traduzirErroAuth(mensagemOriginal, statusHttp) {
  const texto = String(mensagemOriginal || '').toLowerCase();

  if (texto.includes('invalid login credentials')) {
    return 'E-mail ou senha incorretos.';
  }
  if (texto.includes('email not confirmed')) {
    return 'Confirme seu e-mail pelo link enviado antes de entrar (ou desative "Confirm email" no painel do Supabase para testes).';
  }
  if (texto.includes('user already registered') || texto.includes('already been registered')) {
    return 'Este e-mail já está cadastrado. Tente fazer login.';
  }
  if (texto.includes('password should be at least')) {
    return 'A senha precisa ter pelo menos 6 caracteres.';
  }
  if (texto.includes('unable to validate email address') || texto.includes('invalid email')) {
    return 'Digite um endereço de e-mail válido.';
  }
  if (statusHttp === 429 || texto.includes('rate limit')) {
    return 'Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.';
  }

  return mensagemOriginal || 'Não foi possível autenticar no momento. Verifique sua internet.';
}

/**
 * Executa uma chamada HTTP para os endpoints /auth/v1/* do Supabase.
 */
async function requisicaoAuth(caminho, opcoes = {}) {
  if (!authSupabaseEstaConfigurado()) {
    throw new Error(
      'Supabase não configurado. Preencha EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY no arquivo .env.'
    );
  }

  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), TEMPO_LIMITE_MS);

  const cabecalhos = {
    apikey: SUPABASE_PUBLIC_KEY,
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...(opcoes.accessToken ? { Authorization: `Bearer ${opcoes.accessToken}` } : {}),
  };

  try {
    const resposta = await fetch(`${SUPABASE_URL}/auth/v1/${caminho}`, {
      method: opcoes.method || 'GET',
      headers: cabecalhos,
      body: opcoes.body ? JSON.stringify(opcoes.body) : undefined,
      signal: controlador.signal,
    });

    const texto = await resposta.text();
    let corpo = null;
    try {
      corpo = texto ? JSON.parse(texto) : null;
    } catch {
      corpo = null;
    }

    if (!resposta.ok) {
      const msgBruta = corpo?.msg || corpo?.error_description || corpo?.message || '';
      throw new Error(traduzirErroAuth(msgBruta, resposta.status));
    }

    return corpo;
  } catch (erro) {
    if (erro?.name === 'AbortError') {
      throw new Error('Tempo esgotado ao conectar no serviço de autenticação.');
    }
    throw erro;
  } finally {
    clearTimeout(temporizador);
  }
}

/**
 * Normaliza a resposta de sessão do Supabase Auth para um objeto enxuto e serializável.
 */
function montarSessao(dados) {
  if (!dados?.access_token || !dados?.refresh_token) {
    return null;
  }

  const expiresIn = Number(dados.expires_in || 3600);
  const expiraEm = dados.expires_at
    ? Number(dados.expires_at) * 1000
    : Date.now() + expiresIn * 1000;

  return {
    accessToken: dados.access_token,
    refreshToken: dados.refresh_token,
    expiraEm,
    usuario: dados.user
      ? {
          id: dados.user.id,
          email: dados.user.email || '',
          nome: dados.user.user_metadata?.nome || '',
        }
      : null,
  };
}

/**
 * Faz login com e-mail e senha usando POST /auth/v1/token?grant_type=password.
 */
export async function entrarComEmailSenha(email, senha) {
  const dados = await requisicaoAuth('token?grant_type=password', {
    method: 'POST',
    body: {
      email: String(email).trim().toLowerCase(),
      password: String(senha),
    },
  });

  const sessao = montarSessao(dados);
  if (!sessao) {
    throw new Error('Resposta de login inválida do servidor.');
  }
  return sessao;
}

/**
 * Cria uma nova conta com e-mail, senha e nome de exibição usando POST /auth/v1/signup.
 * Retorna { sessao, precisaConfirmarEmail }.
 */
export async function cadastrarComEmailSenha(nome, email, senha) {
  const dados = await requisicaoAuth('signup', {
    method: 'POST',
    body: {
      email: String(email).trim().toLowerCase(),
      password: String(senha),
      data: {
        nome: String(nome || '').trim(),
      },
    },
  });

  const sessao = montarSessao(dados);
  return {
    sessao,
    precisaConfirmarEmail: !sessao,
  };
}

/**
 * Renova o access_token expirado usando refresh_token (POST /auth/v1/token?grant_type=refresh_token).
 */
export async function renovarSessao(refreshToken) {
  const dados = await requisicaoAuth('token?grant_type=refresh_token', {
    method: 'POST',
    body: {
      refresh_token: refreshToken,
    },
  });

  const sessao = montarSessao(dados);
  if (!sessao) {
    throw new Error('Não foi possível renovar sua sessão. Faça login novamente.');
  }
  return sessao;
}

/**
 * Valida o access_token diretamente no servidor Supabase Auth (GET /auth/v1/user).
 * Por que validar no servidor? Confirma que o token não foi revogado nem expirou.
 */
export async function buscarUsuarioAtual(accessToken) {
  const usuario = await requisicaoAuth('user', {
    method: 'GET',
    accessToken,
  });

  if (!usuario?.id) {
    return null;
  }

  return {
    id: usuario.id,
    email: usuario.email || '',
    nome: usuario.user_metadata?.nome || '',
  };
}

/**
 * Revoga a sessão atual no servidor Supabase Auth (POST /auth/v1/logout).
 */
export async function encerrarSessaoRemota(accessToken) {
  if (!accessToken || !authSupabaseEstaConfigurado()) {
    return;
  }

  try {
    await requisicaoAuth('logout', {
      method: 'POST',
      accessToken,
    });
  } catch (erro) {
    // Mesmo sem internet, o logout local continua funcionando normalmente.
    console.warn('Falha ao revogar token no servidor durante logout:', erro);
  }
}
