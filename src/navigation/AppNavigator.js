/**
 * Arquivo: src/navigation/AppNavigator.js
 * Papel na arquitetura: Implementa rotas protegidas por autenticação (Supabase Auth)
 * e combina Bottom Tabs (5 itens com botão central Escanear em destaque) com Native Stack
 * Navigator (DetalheProduto, DetalheMercado e LeitorCodigo).
 * Conceitos demonstrados: Rotas protegidas (Auth Flow condicional do React Navigation),
 * navegação combinada (Tabs dentro de Stack), tabBarButton customizado com ação direta
 * para o Stack, transições nativas do React Navigation 7 e ícones centralizados.
 */

import React from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BotaoIcone } from '../components/BotaoIcone';
import { MarcaCestinhaCabecalho } from '../components/LogoCestinha';
import { useAuth } from '../context/AuthContext';
import { CadastroScreen } from '../screens/CadastroScreen';
import { CompararScreen } from '../screens/CompararScreen';
import { DetalheMercadoScreen } from '../screens/DetalheMercadoScreen';
import { DetalheProdutoScreen } from '../screens/DetalheProdutoScreen';
import { HistoricoScreen } from '../screens/HistoricoScreen';
import { LeitorCodigoScreen } from '../screens/LeitorCodigoScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { MercadosScreen } from '../screens/MercadosScreen';
import { RegistrarScreen } from '../screens/RegistrarScreen';
import {
  bordas,
  cores,
  espacamentos,
  opcoesCabecalhoPadrao,
  sombras,
  tamanhosIcone,
  TAMANHO_MINIMO_TOQUE,
  tipografia,
} from '../theme';
import { toqueDestaque, toqueLeve } from '../utils/haptics';
import { ICONES_DOMINIO, obterIconeAba } from './icones';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

// Mude para false se quiser demonstrar em sala apenas as 3 abas do MVP.
const ATIVAR_ABA_MERCADOS_SPRINT_2 = true;

// Componente vazio usado apenas como marcador da posição central na barra inferior;
// o toque abre diretamente a rota LeitorCodigo no Stack sem criar uma tela de aba.
function TelaAtalhoVazia() {
  return null;
}

function BotaoSairCabecalho() {
  const { usuario, sair } = useAuth();

  function confirmarSaida() {
    toqueLeve();
    Alert.alert(
      'Sair da conta',
      `Deseja encerrar a sessão de ${usuario?.email || 'sua conta'}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sair',
          style: 'destructive',
          onPress: () => {
            sair();
          },
        },
      ]
    );
  }

  return (
    <BotaoIcone
      icone={ICONES_DOMINIO.sairContorno}
      variante="cabecalho"
      tamanhoIcone={22}
      aoPressionar={confirmarSaida}
      accessibilityLabel="Sair da conta"
      estilo={styles.botaoSair}
    />
  );
}

// CONCEITO: tabBarButton customizado — permite manter o botão central "Escanear"
// em destaque visual e acessível de qualquer aba, navegando diretamente para LeitorCodigo no Stack.
function BotaoCentralEscanear({ aoPressionar }) {
  return (
    <View style={styles.envelopeBotaoCentral}>
      <Pressable
        onPress={aoPressionar}
        accessibilityRole="button"
        accessibilityLabel="Escanear produto ou código de barras"
        style={({ pressed }) => [
          styles.botaoCentral,
          pressed && styles.botaoCentralPressionado,
        ]}
      >
        <Ionicons
          name={ICONES_DOMINIO.escanear}
          size={tamanhosIcone.lg}
          color={cores.verdeNoite}
        />
      </Pressable>
      <Text style={styles.rotuloBotaoCentral} numberOfLines={1}>
        Escanear
      </Text>
    </View>
  );
}

function AbasPrincipais({ navigation }) {
  const insets = useSafeAreaInsets();
  const espacoInferior = Math.max(insets.bottom, 10);

  function abrirLeitorCamera() {
    toqueDestaque();
    navigation.navigate('LeitorCodigo', { modoInicial: 'produto' });
  }

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        ...opcoesCabecalhoPadrao,
        // CONCEITO: Transição nativa de abas no React Navigation 7 ('shift' | 'fade' | 'none').
        animation: 'shift',
        headerRight: () => <BotaoSairCabecalho />,
        tabBarActiveTintColor: cores.primaria,
        tabBarInactiveTintColor: cores.inativo,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          marginBottom: 2,
          textAlign: 'center',
        },
        tabBarItemStyle: {
          minHeight: TAMANHO_MINIMO_TOQUE,
          justifyContent: 'center',
        },
        // CONCEITO: Safe Area na barra de abas — soma insets.bottom para evitar que a barra
        // de navegação do sistema (Android edge-to-edge / gesto do iOS) corte ou bloqueie o toque nas abas.
        tabBarStyle: {
          backgroundColor: cores.superficie,
          borderTopColor: cores.borda,
          borderTopWidth: 1,
          height: 64 + espacoInferior,
          paddingTop: 6,
          paddingBottom: espacoInferior,
        },
        // CONCEITO: Ícones dinâmicos centralizados em src/navigation/icones.js.
        tabBarIcon: ({ focused, color, size }) => {
          const nomeIcone = obterIconeAba(route.name, focused);
          return (
            <View style={[styles.iconeAbaContainer, focused && styles.iconeAbaAtiva]}>
              <Ionicons name={nomeIcone} size={size - 1} color={color} />
            </View>
          );
        },
      })}
    >
      <Tab.Screen
        name="Comparar"
        component={CompararScreen}
        options={{
          title: 'Cestinha',
          headerTitle: () => <MarcaCestinhaCabecalho titulo="Cestinha" />,
          tabBarLabel: 'Comparar',
        }}
      />

      <Tab.Screen
        name="Historico"
        component={HistoricoScreen}
        options={{
          title: 'Histórico',
          tabBarLabel: 'Histórico',
        }}
      />

      <Tab.Screen
        name="EscanearAtalho"
        component={TelaAtalhoVazia}
        listeners={{
          tabPress: (evento) => {
            evento.preventDefault();
            abrirLeitorCamera();
          },
        }}
        options={{
          title: 'Escanear',
          tabBarLabel: 'Escanear',
          tabBarButton: () => <BotaoCentralEscanear aoPressionar={abrirLeitorCamera} />,
        }}
      />

      <Tab.Screen
        name="Registrar"
        component={RegistrarScreen}
        options={{
          title: 'Registrar compra',
          tabBarLabel: 'Registrar',
        }}
      />

      {ATIVAR_ABA_MERCADOS_SPRINT_2 ? (
        <Tab.Screen
          name="Mercados"
          component={MercadosScreen}
          options={{
            title: 'Mercados (Natal/RN)',
            tabBarLabel: 'Mercados',
          }}
        />
      ) : null}
    </Tab.Navigator>
  );
}

// CONCEITO: Rotas protegidas — enquanto a sessão está sendo verificada, mostramos loading.
// Se NÃO estiver autenticado, apenas Login e Cadastro existem na árvore de navegação;
// as telas internas do app só são montadas quando estaAutenticado === true.
export function AppNavigator() {
  const { estaAutenticado, carregandoSessao } = useAuth();

  if (carregandoSessao) {
    return (
      <View style={styles.telaCarregando}>
        <ActivityIndicator size="large" color={cores.primaria} />
        <Text style={styles.textoCarregando}>Verificando sua sessão...</Text>
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          ...opcoesCabecalhoPadrao,
          headerBackTitleVisible: false,
          // CONCEITO: Transição nativa do Native Stack Navigator (React Navigation 7).
          animation: 'slide_from_right',
        }}
      >
        {estaAutenticado ? (
          // Grupo de rotas PROTEGIDAS (exige login no Supabase Auth)
          <>
            <Stack.Screen
              name="AbasPrincipais"
              component={AbasPrincipais}
              options={{ headerShown: false, animation: 'fade' }}
            />
            <Stack.Screen
              name="DetalheProduto"
              component={DetalheProdutoScreen}
              options={{ title: 'Detalhe do produto' }}
            />
            <Stack.Screen
              name="DetalheMercado"
              component={DetalheMercadoScreen}
              options={{ title: 'Detalhe do mercado' }}
            />
            <Stack.Screen
              name="LeitorCodigo"
              component={LeitorCodigoScreen}
              options={{
                title: 'Reconhecer produto',
                animation: 'slide_from_bottom',
              }}
            />
          </>
        ) : (
          // Grupo de rotas PÚBLICAS (autenticação)
          <>
            <Stack.Screen
              name="Login"
              component={LoginScreen}
              options={{ headerShown: false, animation: 'fade' }}
            />
            <Stack.Screen
              name="Cadastro"
              component={CadastroScreen}
              options={{ title: 'Criar conta' }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  telaCarregando: {
    flex: 1,
    backgroundColor: cores.fundo,
    alignItems: 'center',
    justifyContent: 'center',
    gap: espacamentos.md,
  },
  textoCarregando: {
    fontSize: tipografia.corpo,
    color: cores.textoSecundario,
    fontWeight: '600',
  },
  botaoSair: {
    marginRight: espacamentos.xs,
  },
  iconeAbaContainer: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: bordas.pilula,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconeAbaAtiva: {
    backgroundColor: cores.primariaClara,
  },
  envelopeBotaoCentral: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: -18,
  },
  botaoCentral: {
    width: 52,
    height: 52,
    borderRadius: bordas.pilula,
    backgroundColor: cores.amareloOferta,
    borderWidth: 3,
    borderColor: cores.superficie,
    alignItems: 'center',
    justifyContent: 'center',
    ...sombras.destaqueBotao,
  },
  botaoCentralPressionado: {
    transform: [{ scale: 0.94 }],
    opacity: 0.92,
  },
  rotuloBotaoCentral: {
    fontSize: 11,
    fontWeight: '800',
    color: cores.primariaEscura,
    marginTop: 2,
    marginBottom: 2,
  },
});
