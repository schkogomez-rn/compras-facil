/**
 * Arquivo: src/screens/CadastroScreen.js
 * Papel na arquitetura: Tela pública de criação de conta no Supabase Auth (nome, e-mail e senha).
 * Trata tanto o login imediato quanto a exigência de confirmação de e-mail configurável no painel.
 * Conceitos demonstrados: Formulário controlado com validação, cadastro no Supabase Auth,
 * feedback com Alert e acessibilidade.
 */

import React, { useState } from 'react';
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
import { LogoCestinha } from '../components/LogoCestinha';
import { useAuth } from '../context/AuthContext';
import {
  bordas,
  cores,
  espacamentos,
  sombras,
  TAMANHO_MINIMO_TOQUE,
  tipografia,
} from '../theme';

export function CadastroScreen({ navigation }) {
  const { cadastrar } = useAuth();

  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [erroFormulario, setErroFormulario] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function aoCadastrar() {
    setErroFormulario('');

    const nomeLimpo = nome.trim();
    const emailLimpo = email.trim().toLowerCase();

    if (nomeLimpo.length < 2) {
      setErroFormulario('Informe seu nome (pelo menos 2 letras).');
      return;
    }
    if (!emailLimpo || !emailLimpo.includes('@')) {
      setErroFormulario('Digite um endereço de e-mail válido.');
      return;
    }
    if (senha.length < 6) {
      setErroFormulario('A senha precisa ter pelo menos 6 caracteres.');
      return;
    }
    if (senha !== confirmarSenha) {
      setErroFormulario('As senhas digitadas não conferem.');
      return;
    }

    setEnviando(true);
    try {
      const resultado = await cadastrar(nomeLimpo, emailLimpo, senha);

      if (resultado.precisaConfirmarEmail) {
        Alert.alert(
          'Confirme seu e-mail',
          'Conta criada! Abra o link enviado para o seu e-mail e depois faça login.\n\nDica para testes em sala: no painel do Supabase (Authentication -> Providers -> Email), você pode desativar "Confirm email" para entrar direto.',
          [{ text: 'Ir para Login', onPress: () => navigation.goBack() }]
        );
      }
      // Se resultado.sessao vier preenchido, o AuthContext já ativa as rotas protegidas automaticamente.
    } catch (erro) {
      setErroFormulario(erro?.message || 'Não foi possível criar a conta agora.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollConteudo}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.cartaoFormulario}>
            <View style={styles.topoCadastro}>
              <LogoCestinha tamanho={44} variante="verde" />
              <View style={styles.topoTextoCadastro}>
                <Text style={styles.titulo}>Criar conta</Text>
                <Text style={styles.subtitulo}>
                  Compare preços e economize em todas as compras.
                </Text>
              </View>
            </View>

            <CampoTexto
              rotulo="Nome *"
              valor={nome}
              aoMudarTexto={setNome}
              placeholder="Ex.: Maria Silva"
              autoComplete="name"
            />

            <CampoTexto
              rotulo="E-mail *"
              valor={email}
              aoMudarTexto={setEmail}
              placeholder="seuemail@exemplo.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
            />

            <CampoTexto
              rotulo="Senha *"
              valor={senha}
              aoMudarTexto={setSenha}
              placeholder="Mínimo de 6 caracteres"
              autoCapitalize="none"
              secureTextEntry
              autoComplete="new-password"
            />

            <CampoTexto
              rotulo="Confirmar senha *"
              valor={confirmarSenha}
              aoMudarTexto={setConfirmarSenha}
              placeholder="Repita a senha"
              autoCapitalize="none"
              secureTextEntry
              returnKeyType="done"
            />

            {erroFormulario ? (
              <View style={styles.caixaErro}>
                <Ionicons name="alert-circle-outline" size={18} color={cores.erro} />
                <Text style={styles.textoErro}>{erroFormulario}</Text>
              </View>
            ) : null}

            <Pressable
              onPress={aoCadastrar}
              disabled={enviando}
              accessibilityRole="button"
              accessibilityLabel="Concluir criação de conta"
              style={({ pressed }) => [
                styles.botaoPrimario,
                pressed && styles.botaoPressionado,
                enviando && styles.botaoDesabilitado,
              ]}
            >
              {enviando ? (
                <ActivityIndicator size="small" color={cores.textoClaro} />
              ) : (
                <Ionicons name="person-add-outline" size={20} color={cores.textoClaro} />
              )}
              <Text style={styles.textoBotaoPrimario}>
                {enviando ? 'Criando conta...' : 'Criar conta'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => navigation.goBack()}
              disabled={enviando}
              accessibilityRole="button"
              accessibilityLabel="Voltar para a tela de login"
              style={styles.botaoLink}
            >
              <Text style={styles.textoLink}>
                Já tem conta? <Text style={styles.textoLinkDestaque}>Fazer login</Text>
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
  cartaoFormulario: {
    backgroundColor: cores.superficie,
    borderRadius: bordas.grande,
    padding: espacamentos.lg,
    borderWidth: 1,
    borderColor: cores.borda,
    ...sombras.cartao,
  },
  topoCadastro: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: espacamentos.md,
    marginBottom: espacamentos.lg,
  },
  topoTextoCadastro: {
    flex: 1,
  },
  titulo: {
    fontSize: tipografia.titulo,
    fontWeight: '800',
    letterSpacing: -0.3,
    color: cores.texto,
  },
  subtitulo: {
    fontSize: tipografia.pequeno,
    color: cores.textoSecundario,
    marginTop: 2,
    lineHeight: 19,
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
    minHeight: 52,
    borderRadius: bordas.pilula,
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
