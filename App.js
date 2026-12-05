/**
 * Arquivo: App.js
 * Papel na arquitetura: Ponto de entrada enxuto da aplicação. Monta apenas os provedores
 * globais (SafeAreaProvider, AuthProvider e ComprasProvider), a barra de status e a navegação.
 * Conceitos demonstrados: Separação de responsabilidades, SafeAreaProvider multiplataforma
 * e composição hierárquica de Providers (AuthProvider envolve ComprasProvider).
 */

import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/context/AuthContext';
import { ComprasProvider } from './src/context/ComprasContext';
import { AppNavigator } from './src/navigation/AppNavigator';

// Por que AuthProvider envolve ComprasProvider?
// Porque ComprasProvider usa o hook useAuth() para isolar o cache local e enviar o JWT
// autenticado nas requisições protegidas por RLS no Supabase.
export default function App() {
  return (
    // CONCEITO: SafeAreaProvider — garante margens seguras contra notch, barra de status
    // e barra de gestos tanto no iOS quanto no Android.
    <SafeAreaProvider>
      <AuthProvider>
        <ComprasProvider>
          <StatusBar style="light" />
          <AppNavigator />
        </ComprasProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
