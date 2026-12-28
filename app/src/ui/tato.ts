import { Platform } from 'react-native';

/**
 * Feedback tátil — fachada.
 *
 * `expo-haptics` NÃO está instalado e o designer não instala dependências
 * (pedido aberto no BOARD §6). Os componentes já chamam `tato.*` nos pontos
 * certos; instalar a dependência depois é trocar o corpo DESTE arquivo, sem
 * tocar em componente nenhum.
 *
 * Vocabulário curto de propósito — três sinais, sem dialeto:
 *   leve     → ação primária confirmada
 *   medio    → erro de validação
 *   sucesso  → meta atingida, dia fechado
 *
 * Onde NÃO vibra: rolagem, troca de aba, cada dígito de um número contando.
 */

function vibrar(padrao: number | number[]): void {
  if (Platform.OS !== 'web') return;
  // `navigator.vibrate` não existe no Safari nem no iOS; o `typeof` evita
  // quebrar o build web, que é o site publicado.
  const nav: unknown = typeof navigator === 'undefined' ? undefined : navigator;
  if (
    nav &&
    typeof (nav as { vibrate?: unknown }).vibrate === 'function'
  ) {
    try {
      (nav as { vibrate: (p: number | number[]) => boolean }).vibrate(padrao);
    } catch {
      // Vibração é enfeite: falhar aqui nunca pode derrubar a interação.
    }
  }
}

export const tato = {
  leve: () => vibrar(8),
  medio: () => vibrar(18),
  sucesso: () => vibrar([10, 40, 16]),
};
