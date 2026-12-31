/**
 * O aniversário na tela: quando a faixa aparece, e quando ela cala.
 *
 * **Aniversário não é conquista.** Não é prêmio por aderência, não compete
 * com marco e não passa pelo teto de comemoração do dia. É um "feliz
 * aniversário" — e é por isso que `decidirComemoracao` o trata à parte, e que
 * esta regra não olha para aderência nenhuma.
 *
 * **O que ela recusa:** 29 de fevereiro em ano comum (sem isso, quem nasceu
 * nesse dia nunca recebe nada), data que não existe, e o dia em que a pessoa
 * já fechou a faixa. O resto é da régua de `comemoracao.ts`, que manda.
 *
 * Sem React: é a parte que dá para testar.
 */
import { decidirComemoracao, type DecisaoDeComemoracao } from '@/ui/comemoracao';

/** O dia e o mês de uma data ISO. `null` quando a data não serve. */
export function diaEMes(iso: string | null | undefined): { dia: number; mes: number } | null {
  if (!iso) return null;
  const casa = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!casa) return null;
  const mes = Number(casa[2]);
  const dia = Number(casa[3]);
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;
  return { dia, mes };
}

/** `true` quando `hoje` (ISO) é o aniversário de `nascimento` (ISO). */
export function ehAniversario(nascimento: string | null | undefined, hoje: string): boolean {
  const nasceu = diaEMes(nascimento);
  const agora = diaEMes(hoje);
  if (!nasceu || !agora) return false;
  if (nasceu.dia === agora.dia && nasceu.mes === agora.mes) return true;
  /**
   * 29 de fevereiro: em ano comum, comemora no dia 28.
   *
   * A alternativa — não comemorar — faz a pessoa não receber nada em três de
   * cada quatro anos, e nenhuma mensagem é pior do que uma um dia antes.
   */
  if (nasceu.mes === 2 && nasceu.dia === 29 && agora.mes === 2 && agora.dia === 28) {
    return !ehBissexto(Number(hoje.slice(0, 4)));
  }
  return false;
}

export function ehBissexto(ano: number): boolean {
  return (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0;
}

/**
 * A decisão completa: é aniversário E a régua deixa comemorar?
 *
 * `comoNotificacao: false` porque isto é a FAIXA na tela, não uma
 * notificação: a janela de silêncio e o teto do dia valem para o celular que
 * acende sozinho, não para o que a pessoa abriu na mão.
 */
export function decidirFaixaDeAniversario(entrada: {
  nascimento: string | null | undefined;
  hoje: string;
  /** O dia em que a pessoa fechou a faixa pela última vez (ISO). */
  fechadaEm?: string | null;
  emTriagemDeRisco: boolean;
  incentivoLigado: boolean;
}): DecisaoDeComemoracao | { comemorar: false; motivo: 'nao_e_hoje' | 'ja_fechou' } {
  if (!ehAniversario(entrada.nascimento, entrada.hoje)) {
    return { comemorar: false, motivo: 'nao_e_hoje' };
  }
  if (entrada.fechadaEm === entrada.hoje) return { comemorar: false, motivo: 'ja_fechou' };
  return decidirComemoracao({
    tipo: 'aniversario',
    incentivoLigado: entrada.incentivoLigado,
    emTriagemDeRisco: entrada.emTriagemDeRisco,
    comemoracoesHoje: 0,
    notificacoesHoje: 0,
    hora: 12,
    comoNotificacao: false,
  });
}
