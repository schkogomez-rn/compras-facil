/**
 * Arquivo: src/components/CampoTexto.js
 * Papel na arquitetura: Componente reutilizável de entrada de texto com rótulo,
 * dica opcional, mensagem de erro de validação e suporte a acessibilidade.
 * Conceitos demonstrados: Componentização, passagem de props, estilização condicional
 * e acessibilidade (área mínima de toque de 44 px).
 */

import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { bordas, cores, espacamentos, TAMANHO_MINIMO_TOQUE, tipografia } from '../theme';

// CONCEITO: Props — este componente recebe rótulo, valor, callback de alteração e erro
// para ser reutilizado em vários campos sem duplicar layout nem estilo.
export function CampoTexto({
  rotulo,
  valor,
  aoMudarTexto,
  placeholder,
  erro,
  dica,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
  returnKeyType = 'next',
  maxLength,
  editable = true,
  secureTextEntry = false,
  autoComplete,
  accessibilityLabel,
}) {
  return (
    <View style={styles.container}>
      {rotulo ? <Text style={styles.rotulo}>{rotulo}</Text> : null}

      <TextInput
        value={valor}
        onChangeText={aoMudarTexto}
        placeholder={placeholder}
        placeholderTextColor={cores.inativo}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        returnKeyType={returnKeyType}
        maxLength={maxLength}
        editable={editable}
        secureTextEntry={secureTextEntry}
        autoComplete={autoComplete}
        accessibilityLabel={accessibilityLabel || rotulo}
        style={[
          styles.input,
          erro ? styles.inputErro : null,
          !editable ? styles.inputDesabilitado : null,
        ]}
      />

      {erro ? <Text style={styles.textoErro}>{erro}</Text> : null}
      {!erro && dica ? <Text style={styles.textoDica}>{dica}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: espacamentos.md,
  },
  rotulo: {
    fontSize: tipografia.pequeno,
    fontWeight: '600',
    color: cores.texto,
    marginBottom: espacamentos.xs,
  },
  input: {
    minHeight: TAMANHO_MINIMO_TOQUE,
    backgroundColor: cores.superficie,
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: bordas.media,
    paddingHorizontal: espacamentos.md,
    paddingVertical: espacamentos.sm,
    fontSize: tipografia.corpo,
    color: cores.texto,
  },
  inputErro: {
    borderColor: cores.erro,
    backgroundColor: cores.erroClaro,
  },
  inputDesabilitado: {
    opacity: 0.65,
  },
  textoErro: {
    marginTop: espacamentos.xs,
    fontSize: tipografia.micro,
    color: cores.erro,
    fontWeight: '500',
  },
  textoDica: {
    marginTop: espacamentos.xs,
    fontSize: tipografia.micro,
    color: cores.textoSecundario,
  },
});
