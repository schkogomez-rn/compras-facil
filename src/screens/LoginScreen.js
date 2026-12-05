/**
 * Arquivo: src/screens/LoginScreen.js
 * Papel na arquitetura: Tela pública de autenticação (Login com e-mail e senha via Supabase Auth).
 * Usuários não autenticados só têm acesso a esta tela e à tela Cadastro até entrarem na conta.
 * Conceitos demonstrados: Autenticação JWT, validação de formulário, reutilização de CampoTexto,
 * KeyboardAvoidingView multiplataforma e acessibilidade.
 */

import React, { useState } from 'react';
import {
  ActivityIndicator,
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
import { useAuth } from '../context/AuthContext';
import { bordas, cores, espacamentos, TAMANHO_MINIMO_TOQUE, tipografia } from '../theme';

export function LoginScreen({ navigation }) {
  const { entrar, authConfigurado } = useAuth();

  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erroFormulario, setErroFormulario] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function aoEntrar() {
    setErroFormulario('');

    const emailLimpo = email.trim().toLowerCase();
    if (!emailLimpo || !emailLimpo.includes('@')) {
      setErroFormulario('Digite um e-mail válido para entrar.');
      return;
    }
    if (senha.length < 6) {
      setErroFormulario('A senha deve ter pelo menos 6 caracteres.');
      return;
    }

    setEnviando(true);
    try {
      await entrar(emailLimpo, senha);
      // Não é preciso chamar navigation.navigate manualmente:
      // ao autenticar, o AppNavigator troca automaticamente para as rotas protegidas!
    } catch (erro) {
      setErroFormulario(erro?.message || 'Não foi possível entrar. Tente novamente.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollConteudo}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.cabecalho}>
            <View style={styles.circuloLogo}>
              <Ionicons name="cart" size={38} color={cores.textoClaro} />
            </View>
            <Text style={styles.titulo}>Compras Fácil</Text>
            <Text style={styles.subtitulo}>
              Entre na sua conta para sincronizar e comparar preços com segurança no Supabase.
            </Text>
          </View>

          {!authConfigurado ? (
            <View style={styles.bannerAviso}>
              <Ionicons name="warning-outline" size={18} color={cores.destaque} />
              <Text style={styles.textoAviso}>
                Configure EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY no
                arquivo .env e reinicie com npx expo start -c.
              </Text>
            </View>
          ) : null}

          <View style={styles.cartaoFormulario}>
            <CampoTexto
              rotulo="E-mail"
              valor={email}
              aoMudarTexto={setEmail}
              placeholder="seuemail@exemplo.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
            />

            <CampoTexto
              rotulo="Senha"
              valor={senha}
              aoMudarTexto={setSenha}
              placeholder="Digite sua senha"
              autoCapitalize="none"
              secureTextEntry
              autoComplete="password"
              returnKeyType="done"
            />

            {erroFormulario ? (
              <View style={styles.caixaErro}>
                <Ionicons name="alert-circle-outline" size={18} color={cores.erro} />
                <Text style={styles.textoErro}>{erroFormulario}</Text>
              </View>
            ) : null}

            <Pressable
              onPress={aoEntrar}
              disabled={enviando}
              accessibilityRole="button"
              accessibilityLabel="Entrar na conta Compras Fácil"
              style={({ pressed }) => [
                styles.botaoPrimario,
                pressed && styles.botaoPressionado,
                enviando && styles.botaoDesabilitado,
              ]}
            >
              {enviando ? (
                <ActivityIndicator size="small" color={cores.textoClaro} />
              ) : (
                <Ionicons name="log-in-outline" size={20} color={cores.textoClaro} />
              )}
              <Text style={styles.textoBotaoPrimario}>
                {enviando ? 'Entrando...' : 'Entrar'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => navigation.navigate('Cadastro')}
              disabled={enviando}
              accessibilityRole="button"
              accessibilityLabel="Ir para a tela de criar nova conta"
              style={styles.botaoLink}
            >
              <Text style={styles.textoLink}>
                Ainda não tem conta? <Text style={styles.textoLinkDestaque}>Criar conta</Text>
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
    flexGrow: 1,
    justifyContent: 'center',
    padding: espacamentos.xl,
  },
  cabecalho: {
    alignItems: 'center',
    marginBottom: espacamentos.xl,
  },
  circuloLogo: {
    width: 76,
    height: 76,
    borderRadius: bordas.pilula,
    backgroundColor: cores.primaria,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: espacamentos.md,
  },
  titulo: {
    fontSize: 26,
    fontWeight: '800',
    color: cores.texto,
  },
  subtitulo: {
    fontSize: tipografia.pequeno,
    color: cores.textoSecundario,
    textAlign: 'center',
    marginTop: espacamentos.xs,
    lineHeight: 20,
  },
  bannerAviso: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacamentos.sm,
    backgroundColor: cores.destaqueClaro,
    padding: espacamentos.md,
    borderRadius: bordas.media,
    marginBottom: espacamentos.md,
  },
  textoAviso: {
    flex: 1,
    fontSize: tipografia.micro,
    color: cores.texto,
    fontWeight: '600',
  },
  cartaoFormulario: {
    backgroundColor: cores.superficie,
    borderRadius: bordas.grande,
    padding: espacamentos.lg,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  caixaErro: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacamentos.xs,
    backgroundColor: cores.erroClaro,
    padding: espacamentos.sm,
    borderRadius: bordas.pequena,
    marginBottom: espacamentos.md,
  },
  textoErro: {
    flex: 1,
    fontSize: tipografia.pequeno,
    color: cores.erro,
    fontWeight: '600',
  },
  botaoPrimario: {
    minHeight: 50,
    borderRadius: bordas.media,
    backgroundColor: cores.primaria,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espacamentos.sm,
    marginTop: espacamentos.xs,
  },
  textoBotaoPrimario: {
    color: cores.textoClaro,
    fontSize: tipografia.subtitulo,
    fontWeight: '700',
  },
  botaoLink: {
    minHeight: TAMANHO_MINIMO_TOQUE,
    marginTop: espacamentos.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoLink: {
    fontSize: tipografia.pequeno,
    color: cores.textoSecundario,
  },
  textoLinkDestaque: {
    color: cores.primaria,
    fontWeight: '700',
  },
  botaoPressionado: {
    opacity: 0.85,
  },
  botaoDesabilitado: {
    opacity: 0.55,
  },
});
