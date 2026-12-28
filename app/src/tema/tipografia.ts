/**
 * Tipografia.
 *
 * Pilha do sistema: San Francisco (iOS), Roboto (Android), `system-ui` (web).
 * `@expo-google-fonts` não está instalado e o designer não instala dependências
 * (pedido no BOARD §6). Trocar a fonte depois mexe só neste arquivo.
 *
 * Nenhum token tem `height`: fonte ampliada do sistema precisa crescer.
 */

/** Alinha os dígitos: sem isso um número que muda de valor "dança" na tela. */
const tabular = { fontVariant: ['tabular-nums' as const] };

export const fonte = {
  /** Número herói da tela (calorias do dia, peso). */
  heroi: { fontSize: 56, fontWeight: '700' as const, letterSpacing: -1.6, ...tabular },
  /** Número de cartão. */
  numeroGrande: { fontSize: 40, fontWeight: '700' as const, letterSpacing: -1.0, ...tabular },
  /** Número em linha. Mantido do tema anterior. */
  numero: { fontSize: 30, fontWeight: '700' as const, letterSpacing: -0.4, ...tabular },
  titulo: { fontSize: 28, fontWeight: '700' as const, letterSpacing: -0.6 },
  secao: { fontSize: 19, fontWeight: '700' as const, letterSpacing: -0.2 },
  corpo: { fontSize: 16, fontWeight: '400' as const },
  corpoForte: { fontSize: 16, fontWeight: '600' as const },
  legenda: { fontSize: 13, fontWeight: '400' as const },
  /**
   * Sobretítulo curto, em caixa alta. Até 3 palavras: além disso a
   * legibilidade cai e o texto vira grito.
   */
  micro: { fontSize: 11, fontWeight: '600' as const, letterSpacing: 0.6 },
};

export type NomeDeFonte = keyof typeof fonte;
