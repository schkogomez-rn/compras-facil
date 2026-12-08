/**
 * Arquivo: src/components/CampoTexto.js
 * Papel na arquitetura: Componente reutilizável de entrada de texto com rótulo,
 * realce visual de foco, dica opcional, mensagem de erro de validação e acessibilidade.
 * Conceitos demonstrados: Componentização, estado local de foco, estilização condicional
 * e acessibilidade (área mínima de toque de 44 px).
 */

import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { bordas, cores, espacamentos, TAMANHO_MINIMO_TOQUE, tipografia } from '../theme';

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
  const [focado, setFocado] = useState(false);

  return (
    <View style={styles.container}>
      {rotulo ? <Text style={styles.rotulo}>{rotulo}</Text> : null}

      <TextInput
        value={valor}
        onChangeText={aoMudarTexto}
        onFocus={() => setFocado(true)}
        onBlur={() => setFocado(false)}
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
          focado && !erro ? styles.inputFocado : null,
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
    fontWeight: '700',
    color: cores.texto,
    marginBottom: 6,
  },
  input: {
    minHeight: TAMANHO_MINIMO_TOQUE + 2,
    backgroundColor: cores.fundo,
    borderWidth: 1.5,
    borderColor: cores.borda,
    borderRadius: bordas.media,
    paddingHorizontal: espacamentos.md,
    paddingVertical: espacamentos.sm,
    fontSize: tipografia.corpo,
    color: cores.texto,
    fontWeight: '500',
  },
  inputFocado: {
    borderColor: cores.primaria,
    backgroundColor: cores.superficie,
  },
  inputErro: {
    borderColor: cores.erro,
    backgroundColor: cores.erroClaro,
  },
  inputDesabilitado: {
    opacity: 0.6,
  },
  textoErro: {
    marginTop: espacamentos.xs,
    fontSize: tipografia.micro,
    color: cores.erro,
    fontWeight: '600',
  },
  textoDica: {
    marginTop: espacamentos.xs,
    fontSize: tipografia.micro,
    color: cores.textoSecundario,
  },
});
