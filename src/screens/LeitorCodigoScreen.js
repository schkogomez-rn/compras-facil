/**
 * Arquivo: src/screens/LeitorCodigoScreen.js
 * Papel na arquitetura: Tela da Sprint 2 para ler códigos de barras (EAN-13, EAN-8 e UPC-A)
 * com expo-camera, gerenciar permissão de câmera e devolver o código à aba Registrar via route.params.
 * Conceitos demonstrados: Permissões nativas (useCameraPermissions), CameraView,
 * bloqueio de leitura duplicada com useRef e retorno de parâmetros pela navegação.
 */

import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { bordas, cores, espacamentos, TAMANHO_MINIMO_TOQUE, tipografia } from '../theme';

export function LeitorCodigoScreen({ navigation }) {
  // CONCEITO: Permissão nativa — useCameraPermissions verifica e solicita acesso à câmera
  // respeitando o fluxo exigido por Android e iOS.
  const [permissao, solicitarPermissao] = useCameraPermissions();
  const [lendo, setLendo] = useState(true);

  // Por que usar useRef além de useState?
  // O evento onBarcodeScanned pode disparar vários frames por segundo antes do React
  // re-renderizar o estado; a trava síncrona no ref evita navegar duas vezes seguidas.
  const jaLeuRef = useRef(false);

  function aoLerCodigoBarras({ data }) {
    if (jaLeuRef.current || !data) {
      return;
    }

    jaLeuRef.current = true;
    setLendo(false);

    // CONCEITO: Retorno via route.params — devolve apenas dados serializáveis para a aba Registrar.
    navigation.navigate('AbasPrincipais', {
      screen: 'Registrar',
      params: {
        codigoBarrasLido: String(data).trim(),
        lidoEm: Date.now(),
      },
    });
  }

  if (!permissao) {
    return (
      <SafeAreaView style={styles.centralizado} edges={['bottom']}>
        <ActivityIndicator size="large" color={cores.primaria} />
        <Text style={styles.textoCentral}>Verificando permissão da câmera...</Text>
      </SafeAreaView>
    );
  }

  if (!permissao.granted) {
    return (
      <SafeAreaView style={styles.centralizado} edges={['bottom']}>
        <View style={styles.iconePermissao}>
          <Ionicons name="camera-outline" size={40} color={cores.primaria} />
        </View>

        <Text style={styles.tituloPermissao}>Permissão de câmera necessária</Text>
        <Text style={styles.textoCentral}>
          Usamos a câmera apenas para ler o código de barras das embalagens e preencher
          nome e marca do produto automaticamente.
        </Text>

        {permissao.canAskAgain ? (
          <Pressable
            onPress={solicitarPermissao}
            accessibilityRole="button"
            accessibilityLabel="Conceder permissão de acesso à câmera"
            style={({ pressed }) => [
              styles.botaoPrimario,
              pressed && styles.botaoPressionado,
            ]}
          >
            <Text style={styles.textoBotaoPrimario}>Permitir câmera</Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => Linking.openSettings()}
            accessibilityRole="button"
            accessibilityLabel="Abrir configurações do aparelho para liberar a câmera"
            style={({ pressed }) => [
              styles.botaoPrimario,
              pressed && styles.botaoPressionado,
            ]}
          >
            <Text style={styles.textoBotaoPrimario}>Abrir configurações</Text>
          </Pressable>
        )}

        <Pressable
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="Voltar para o formulário de registro"
          style={styles.botaoSecundario}
        >
          <Text style={styles.textoBotaoSecundario}>Voltar e digitar manualmente</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.containerCamera}>
      {/* Por que a sobreposição fica como irmã de CameraView e não filha?
          Em versões recentes do expo-camera, manter o overlay absoluto como irmão garante
          renderização consistente entre Android e iOS. */}
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{
          barcodeTypes: ['ean13', 'ean8', 'upc_a'],
        }}
        onBarcodeScanned={lendo ? aoLerCodigoBarras : undefined}
      />

      <SafeAreaView style={styles.sobreposicao} edges={['bottom']}>
        <View style={styles.cartaoInstrucao}>
          <Text style={styles.textoInstrucao}>
            Aponte a câmera para o código de barras do produto (EAN-13, EAN-8 ou UPC-A).
          </Text>
        </View>

        <View style={styles.molduraLeitura} />

        <Pressable
          onPress={() => navigation.goBack()}
          accessibilityRole="button"
          accessibilityLabel="Cancelar leitura de código de barras"
          style={({ pressed }) => [
            styles.botaoCancelar,
            pressed && styles.botaoPressionado,
          ]}
        >
          <Ionicons name="close" size={20} color={cores.textoClaro} />
          <Text style={styles.textoBotaoPrimario}>Cancelar</Text>
        </Pressable>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  centralizado: {
    flex: 1,
    backgroundColor: cores.fundo,
    alignItems: 'center',
    justifyContent: 'center',
    padding: espacamentos.xl,
  },
  iconePermissao: {
    width: 80,
    height: 80,
    borderRadius: bordas.pilula,
    backgroundColor: cores.primariaClara,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: espacamentos.md,
  },
  tituloPermissao: {
    fontSize: tipografia.subtitulo,
    fontWeight: '700',
    color: cores.texto,
    textAlign: 'center',
    marginBottom: espacamentos.sm,
  },
  textoCentral: {
    fontSize: tipografia.corpo,
    color: cores.textoSecundario,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: espacamentos.lg,
  },
  botaoPrimario: {
    minHeight: TAMANHO_MINIMO_TOQUE,
    paddingHorizontal: espacamentos.xl,
    borderRadius: bordas.media,
    backgroundColor: cores.primaria,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: espacamentos.xs,
  },
  textoBotaoPrimario: {
    color: cores.textoClaro,
    fontSize: tipografia.corpo,
    fontWeight: '700',
  },
  botaoSecundario: {
    marginTop: espacamentos.md,
    minHeight: TAMANHO_MINIMO_TOQUE,
    paddingHorizontal: espacamentos.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textoBotaoSecundario: {
    color: cores.primaria,
    fontSize: tipografia.pequeno,
    fontWeight: '700',
  },
  containerCamera: {
    flex: 1,
    backgroundColor: '#000000',
  },
  sobreposicao: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: espacamentos.xl,
  },
  cartaoInstrucao: {
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    paddingHorizontal: espacamentos.lg,
    paddingVertical: espacamentos.md,
    borderRadius: bordas.media,
  },
  textoInstrucao: {
    color: cores.textoClaro,
    fontSize: tipografia.pequeno,
    textAlign: 'center',
    fontWeight: '600',
  },
  molduraLeitura: {
    width: '86%',
    height: 150,
    borderWidth: 3,
    borderColor: cores.primaria,
    borderRadius: bordas.grande,
    backgroundColor: 'rgba(27, 127, 92, 0.12)',
  },
  botaoCancelar: {
    minHeight: TAMANHO_MINIMO_TOQUE,
    paddingHorizontal: espacamentos.xl,
    borderRadius: bordas.pilula,
    backgroundColor: 'rgba(0, 0, 0, 0.78)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  botaoPressionado: {
    opacity: 0.85,
  },
});
