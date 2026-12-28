/**
 * Os emojis de reação do feed — ARQUIVO ÚNICO, para o nutricionista trocar.
 *
 * Regra da spec 07, e ela não é estética: os emojis são de **acolhimento e
 * reconhecimento**. Nenhum de julgamento ou punição — sem 👎, sem 😬, sem ❌.
 * Um polegar para baixo numa foto de prato é uma avaliação sobre o corpo de
 * alguém, enviada sem contexto e lida sozinha, do outro lado.
 *
 * Trocar a lista é editar este arquivo e nada mais. O critério de aceite 6 da
 * spec cobra que ela esteja num lugar só.
 */
export interface EmojiDeReacao {
  emoji: string;
  /** Lido por leitor de tela e usado como rótulo de acessibilidade. */
  rotulo: string;
}

export const EMOJIS_DE_REACAO: EmojiDeReacao[] = [
  { emoji: '👏', rotulo: 'Parabéns' },
  { emoji: '💚', rotulo: 'Gostei' },
  { emoji: '🙌', rotulo: 'Muito bem' },
  { emoji: '😊', rotulo: 'Que bom' },
];
