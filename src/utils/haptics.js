/**
 * Arquivo: src/utils/haptics.js
 * Papel na arquitetura: Encapsula chamadas sutis de feedback tátil via expo-haptics,
 * garantindo que plataformas sem suporte (ex.: Web ou aparelhos sem motor háptico)
 * nunca disparem exceções.
 * Conceitos demonstrados: Degradação graciosa (graceful degradation), wrapper utilitário
 * e experiência tátil mobile com expo-haptics.
 */

import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

// CONCEITO: Feedback tátil sutil — usado apenas em ações principais (escanear, salvar,
// compartilhar, trocar filtro relevante) sem sobrecarregar o usuário.
export async function toqueLeve() {
  if (Platform.OS === 'web') {
    return;
  }
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // Ignora silenciosamente em dispositivos/emuladores sem suporte háptico.
  }
}

export async function toqueDestaque() {
  if (Platform.OS === 'web') {
    return;
  }
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  } catch {
    // Ignora silenciosamente em dispositivos/emuladores sem suporte háptico.
  }
}

export async function feedbackSucesso() {
  if (Platform.OS === 'web') {
    return;
  }
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    // Ignora silenciosamente em dispositivos/emuladores sem suporte háptico.
  }
}

export async function feedbackAlerta() {
  if (Platform.OS === 'web') {
    return;
  }
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  } catch {
    // Ignora silenciosamente em dispositivos/emuladores sem suporte háptico.
  }
}
