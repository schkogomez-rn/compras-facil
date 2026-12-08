/**
 * Arquivo: src/navigation/AppNavigator.js
 * Papel na arquitetura: Implementa rotas protegidas por autenticação (Supabase Auth)
 * e combina Bottom Tabs (abas principais) com Native Stack Navigator (DetalheProduto e LeitorCodigo).
 * Conceitos demonstrados: Rotas protegidas (Auth Flow condicional do React Navigation),
 * navegação combinada (Tabs dentro de Stack), ícones dinâmicos Ionicons e botão de logout.
 */

import React from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
import { cores, espacamentos, TAMANHO_MINIMO_TOQUE, tipografia } from '../theme';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

// Mude para false se quiser demonstrar em sala apenas as 3 abas do MVP.
const ATIVAR_ABA_MERCADOS_SPRINT_2 = true;

// Mapa de ícones do Ionicons: versão cheia quando a aba está ativa e contorno quando inativa.
const ICONES_ABAS = {
  Comparar: { ativo: 'pricetag', inativo: 'pricetag-outline' },
  Registrar: { ativo: 'add-circle', inativo: 'add-circle-outline' },
  Historico: { ativo: 'receipt', inativo: 'receipt-outline' },
  Mercados: { ativo: 'storefront', inativo: 'storefront-outline' },
};

function BotaoSairCabecalho() {
  const { usuario, sair } = useAuth();

  function confirmarSaida() {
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
    <Pressable
      onPress={confirmarSaida}
      accessibilityRole="button"
      accessibilityLabel="Sair da conta"
      style={({ pressed }) => [styles.botaoSair, pressed && styles.botaoPressionado]}
    >
      <Ionicons name="log-out-outline" size={22} color={cores.textoClaro} />
    </Pressable>
  );
}

function AbasPrincipais() {
  const insets = useSafeAreaInsets();
  const espacoInferior = Math.max(insets.bottom, 10);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerStyle: { backgroundColor: cores.primaria },
        headerShadowVisible: false,
        headerTintColor: cores.textoClaro,
        headerTitleStyle: { fontWeight: '800', fontSize: 18, letterSpacing: -0.3 },
        headerRight: () => <BotaoSairCabecalho />,
        tabBarActiveTintColor: cores.primaria,
        tabBarInactiveTintColor: cores.inativo,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700', marginBottom: 2, textAlign: 'center' },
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
          height: 60 + espacoInferior,
          paddingTop: 6,
          paddingBottom: espacoInferior,
        },
        // CONCEITO: Ícones dinâmicos na barra de abas — muda entre preenchido e contorno via focused.
        tabBarIcon: ({ focused, color, size }) => {
          const parIcones = ICONES_ABAS[route.name] || ICONES_ABAS.Comparar;
          const nomeIcone = focused ? parIcones.ativo : parIcones.inativo;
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
        name="Registrar"
        component={RegistrarScreen}
        options={{ title: 'Registrar compra', tabBarLabel: 'Registrar' }}
      />
      <Tab.Screen
        name="Historico"
        component={HistoricoScreen}
        options={{ title: 'Lista de Compras', tabBarLabel: 'Lista de Compras' }}
      />
      {ATIVAR_ABA_MERCADOS_SPRINT_2 ? (
        <Tab.Screen
          name="Mercados"
          component={MercadosScreen}
          options={{ title: 'Mercados (Natal/RN)', tabBarLabel: 'Mercados' }}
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
          headerStyle: { backgroundColor: cores.primaria },
          headerTintColor: cores.textoClaro,
          headerTitleStyle: { fontWeight: '700' },
        }}
      >
        {estaAutenticado ? (
          // Grupo de rotas PROTEGIDAS (exige login no Supabase Auth)
          <>
            <Stack.Screen
              name="AbasPrincipais"
              component={AbasPrincipais}
              options={{ headerShown: false }}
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
              options={{ title: 'Reconhecer produto' }}
            />
          </>
        ) : (
          // Grupo de rotas PÚBLICAS (autenticação)
          <>
            <Stack.Screen
              name="Login"
              component={LoginScreen}
              options={{ headerShown: false }}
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
    minWidth: TAMANHO_MINIMO_TOQUE,
    minHeight: TAMANHO_MINIMO_TOQUE,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: espacamentos.xs,
  },
  botaoPressionado: {
    opacity: 0.7,
  },
  iconeAbaContainer: {
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconeAbaAtiva: {
    backgroundColor: cores.primariaClara,
  },
});
