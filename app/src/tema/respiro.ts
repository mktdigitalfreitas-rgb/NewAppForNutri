/**
 * O respiro de `Screen` — a conta que decide onde o conteúdo de toda tela
 * termina. Sem React e sem React Native, para ter teste (`respiro.test.ts`).
 *
 * **Por que isto virou função.** O valor estava escrito como
 * `espaco.xxl * 2 + insets.bottom` dentro de `src/ui/tela.tsx`. Funciona, mas
 * 64 é um número que não diz de onde veio: ele existe porque a barra de abas
 * flutua POR CIMA do conteúdo (`position: 'absolute'`), e se ninguém reservar
 * esse espaço o último cartão de toda lista fica debaixo da barra. Como o
 * número não referenciava a altura da barra, bastava alguém mexer na barra —
 * um rótulo a mais, um ícone maior — para o conteúdo sumir por baixo dela sem
 * que nada acusasse. Agora a relação está escrita, e o teste a trava.
 */

/**
 * Altura da barra de abas, sem a área segura.
 *
 * 28 do ícone + 13 do rótulo + 10 de respiro, com folga para fonte ampliada
 * (o rótulo tem teto de 1.3 — ver `tetoDeMoldura.aba`). `src/ui/barra-de-abas`
 * reexporta este valor como `ALTURA_DA_BARRA`: a altura da barra e o respiro
 * que a tela reserva para ela têm de ser o mesmo número, ou não adianta.
 */
export const ALTURA_DA_BARRA_DE_ABAS = 58;

/**
 * Folga entre o fim do conteúdo e o topo da barra.
 *
 * Não é estética: a barra é de vidro e o conteúdo passa por baixo dela. Sem
 * folga, o último elemento encosta na borda luminosa e parece cortado em vez de
 * parecer "há mais coisa aí".
 */
export const FOLGA_ACIMA_DA_BARRA = 12;

export type Respiro = {
  /** Espaçamento interno nas quatro bordas, antes do ajuste de baixo. */
  padding: number;
  /** Espaço entre os filhos diretos da tela. */
  gap: number;
  /** O respiro de baixo, já com barra de abas e área segura somadas. */
  paddingBottom: number;
};

/**
 * O respiro de uma tela.
 *
 * `areaSeguraEmbaixo` é o inset do aparelho (a barra de gestos do iPhone, por
 * exemplo). Ele entra uma vez só: a barra de abas já o inclui na própria
 * altura, então somá-lo duas vezes abriria um buraco visível no fim de toda
 * lista.
 */
export function respiroDaTela({
  areaSeguraEmbaixo,
  base,
  comBarraDeAbas = true,
}: {
  areaSeguraEmbaixo: number;
  /** O espaçamento padrão da tela (`espaco.lg`). */
  base: number;
  /** Telas fora das abas (entrada, modal) não precisam reservar o espaço. */
  comBarraDeAbas?: boolean;
}): Respiro {
  const reserva = comBarraDeAbas
    ? ALTURA_DA_BARRA_DE_ABAS + FOLGA_ACIMA_DA_BARRA + Math.max(0, areaSeguraEmbaixo)
    : Math.max(0, areaSeguraEmbaixo);

  return { padding: base, gap: base, paddingBottom: Math.max(base, reserva) };
}
