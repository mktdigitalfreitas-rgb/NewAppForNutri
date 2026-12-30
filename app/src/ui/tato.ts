import { Platform } from 'react-native';
import {
  AndroidHaptics,
  ImpactFeedbackStyle,
  NotificationFeedbackType,
  impactAsync,
  notificationAsync,
  performAndroidHapticsAsync,
} from 'expo-haptics';

/**
 * Feedback tátil — agora sobre `expo-haptics@58.0.8` (instalado na Rodada 5).
 *
 * Vocabulário curto de propósito — três sinais, sem dialeto:
 *   leve     → ação primária confirmada
 *   medio    → erro de validação
 *   sucesso  → meta atingida, dia fechado
 *
 * Onde NÃO vibra: rolagem, troca de aba, cada dígito de um número contando.
 *
 * **Por que o caminho do Android é outro.** A própria documentação da versão
 * instalada (`build/Haptics.d.ts`, nota em `impactAsync`) diz que no Android a
 * API `Vibrator` "não é recomendada para implementar feedback tátil" e manda
 * usar `performAndroidHapticsAsync`, que é o equivalente do iOS **e não exige a
 * permissão `VIBRATE`**. Pedir permissão de vibração num app de saúde para
 * fazer um botão responder seria um péssimo negócio na instalação.
 *
 * Na web a própria biblioteca resolve: `navigator.vibrate` onde existe, e no
 * Safari do iPhone o truque do interruptor oculto. Por isso aqui não há mais
 * nenhum `navigator.vibrate` escrito à mão.
 *
 * Tudo é disparado e esquecido (`void` + `catch`): tato é enfeite, e uma
 * promessa recusada por aparelho sem motor não pode derrubar uma interação.
 */

function disparar(promessa: Promise<void>): void {
  promessa.catch(() => undefined);
}

export const tato = {
  leve: () => {
    if (Platform.OS === 'android') {
      // `Virtual_Key` é o toque de tecla do próprio sistema: o mais discreto
      // que existe para "recebi o seu toque".
      disparar(performAndroidHapticsAsync(AndroidHaptics.Virtual_Key));
      return;
    }
    disparar(impactAsync(ImpactFeedbackStyle.Light));
  },

  medio: () => {
    if (Platform.OS === 'android') {
      disparar(performAndroidHapticsAsync(AndroidHaptics.Reject));
      return;
    }
    disparar(notificationAsync(NotificationFeedbackType.Warning));
  },

  sucesso: () => {
    if (Platform.OS === 'android') {
      disparar(performAndroidHapticsAsync(AndroidHaptics.Confirm));
      return;
    }
    disparar(notificationAsync(NotificationFeedbackType.Success));
  },
};
