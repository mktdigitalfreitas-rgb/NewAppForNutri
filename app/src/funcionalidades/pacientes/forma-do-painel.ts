import type { Forma } from '@/tema';

/**
 * Largura da ficha quando ela entra SOBRE a lista (1024–1199 px).
 * 620 px é o teto de um bloco de texto corrido, e a ficha tem texto corrido.
 */
export const LARGURA_DA_FICHA_SOBREPOSTA = 620;

/**
 * A ficha entra SOBRE a lista, ou ao lado dela?
 *
 * Sem React de propósito: é a regra que decide o leiaute do painel, e regra de
 * leiaute que ninguém testa é regra que quebra ao redimensionar a janela
 * (`forma-do-painel.test.ts`).
 *
 * Duas colunas precisam de 360 (lista) + 620 (ficha) + respiros, e isso não
 * cabe em 1024 com o trilho junto. Então, na faixa estreita do computador —
 * onde o trilho é só de ícone, de 1024 a 1199 px — a ficha desliza POR CIMA da
 * lista, que continua visível atrás (quadro `nutri1024` do desenho). A partir
 * de 1200 a mesma peça para de sobrepor e vira coluna fixa.
 *
 * E só com ficha aberta: sobrepor o convite a escolher um paciente seria
 * cobrir a lista com um cartaz.
 */
export function devePorSobreposta(forma: Forma, comFichaAberta: boolean): boolean {
  return forma.computador && forma.trilho === 'icone' && comFichaAberta;
}
