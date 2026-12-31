/**
 * O recibo de uma remoção: as contas de "ainda dá para trazer de volta?".
 *
 * **Por que remover gera recibo.** Apagar na hora é a decisão mais barata de
 * programar e a mais cara para quem usa: o toque errado no diário leva embora
 * o almoço de ontem, com foto, e a pessoa não tem o que fazer. O servidor
 * guarda a linha por 72 horas e devolve um recibo; o app só precisa saber
 * ler o prazo e oferecer o botão enquanto ele vale.
 *
 * **O recibo não diz número.** `descricao` vem do servidor sem caloria e sem
 * peso, de propósito: "Pesagem de 12/12" é o que a pessoa precisa para saber
 * o que está trazendo de volta, e o valor em si é justamente o que pode estar
 * escondido pela chave de exibição. Nada aqui recalcula nem completa isso.
 *
 * Sem React: é a parte que dá para testar.
 */
import type { Recibo } from '@/api/tipos';

/** O botão "Trazer de volta" aparece só neste estado. */
export function podeDesfazer(recibo: Recibo): boolean {
  return recibo.estado === 'pode_desfazer';
}

/**
 * Quantas horas INTEIRAS ainda restam do prazo.
 *
 * Arredonda para baixo e nunca passa de zero por baixo: "faltam 0 horas" é
 * mentira quando o prazo acabou, e o estado `vencido` já conta essa verdade.
 */
export function horasRestantes(recibo: Recibo, agora: Date = new Date()): number {
  const fim = new Date(recibo.podeDesfazerAte).getTime();
  if (!Number.isFinite(fim)) return 0;
  return Math.max(0, Math.floor((fim - agora.getTime()) / 3_600_000));
}

/**
 * O recibo mais recente que ainda dá para desfazer.
 *
 * É o que o toast de "Desfazer" usa: logo depois de remover, o servidor
 * devolve o recibo daquela remoção, mas a tela de "Removidos recentemente"
 * precisa escolher sozinha — e a escolha é sempre o último, porque é o que a
 * pessoa acabou de fazer.
 */
export function maisRecenteDesfazivel(recibos: readonly Recibo[]): Recibo | null {
  let melhor: Recibo | null = null;
  for (const recibo of recibos) {
    if (!podeDesfazer(recibo)) continue;
    if (!melhor || recibo.removidoEm > melhor.removidoEm) melhor = recibo;
  }
  return melhor;
}

/**
 * Os recibos na ordem em que a tela os mostra: o mais recente primeiro, e os
 * que ainda dão para desfazer antes dos que já venceram.
 *
 * A separação importa porque a lista é de AÇÃO: um recibo vencido no topo faz
 * a pessoa tocar num botão que não existe mais.
 */
export function ordenarRecibos(recibos: readonly Recibo[]): Recibo[] {
  return [...recibos].sort((a, b) => {
    const aDesfazivel = podeDesfazer(a) ? 0 : 1;
    const bDesfazivel = podeDesfazer(b) ? 0 : 1;
    if (aDesfazivel !== bDesfazivel) return aDesfazivel - bDesfazivel;
    return b.removidoEm.localeCompare(a.removidoEm);
  });
}

/** A chave de texto que explica o estado de um recibo. `null` = sem recado. */
export function recadoDoEstado(
  recibo: Recibo,
): 'removidos.desfeito' | 'removidos.vencido' | 'removidos.substituido' | null {
  switch (recibo.estado) {
    case 'desfeito':
      return 'removidos.desfeito';
    case 'vencido':
      return 'removidos.vencido';
    case 'substituido':
      return 'removidos.substituido';
    default:
      return null;
  }
}
