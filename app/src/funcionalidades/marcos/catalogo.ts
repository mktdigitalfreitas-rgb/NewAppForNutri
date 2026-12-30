/**
 * Os textos dos marcos, num arquivo só (spec 04).
 *
 * Cada marco tem duas linhas: a CONSTATAÇÃO do que a pessoa fez e, abaixo,
 * "No seu ritmo." — e é isso. A regra dos textos, que o teste ao lado cobra:
 *
 *  - nenhum superlativo, nenhum "melhor", nenhum "recorde";
 *  - nenhuma comparação com outro paciente nem com o próprio passado;
 *  - nenhum número de caloria e nenhum valor de peso;
 *  - nada que fale em perder, manter, não deixar acabar, ou qualquer urgência.
 *
 * O marco de peso é sobre o ATO de registrar, nunca sobre o valor: "Primeiro
 * peso registrado", e não "um quilo a menos".
 *
 * Trocar um texto é editar o catálogo de i18n; trocar o conjunto de marcos é
 * editar `api/src/lib/marcos.ts`. O nutricionista revisa os dois.
 */
import type { Chave } from '@/i18n';

export interface TextoDeMarco {
  titulo: Chave;
  /** O próximo marco é anunciado como convite, nunca como pendência. */
  proximo: Chave;
}

export const TEXTOS_DE_MARCO: Record<string, TextoDeMarco> = {
  primeira_refeicao: {
    titulo: 'marcos.primeiraRefeicao',
    proximo: 'marcos.proximoPrimeiraRefeicao',
  },
  primeiro_peso: {
    titulo: 'marcos.primeiroPeso',
    proximo: 'marcos.proximoPrimeiroPeso',
  },
  primeira_semana: {
    titulo: 'marcos.primeiraSemana',
    proximo: 'marcos.proximoPrimeiraSemana',
  },
  refeicoes_10: { titulo: 'marcos.refeicoes10', proximo: 'marcos.proximoRefeicoes10' },
  refeicoes_30: { titulo: 'marcos.refeicoes30', proximo: 'marcos.proximoRefeicoes30' },
  refeicoes_60: { titulo: 'marcos.refeicoes60', proximo: 'marcos.proximoRefeicoes60' },
  refeicoes_100: { titulo: 'marcos.refeicoes100', proximo: 'marcos.proximoRefeicoes100' },
  semanas_4: { titulo: 'marcos.semanas4', proximo: 'marcos.proximoSemanas4' },
};

/** O texto de um marco, ou `null` para um código que o app não conhece. */
export function textoDoMarco(code: string): TextoDeMarco | null {
  return TEXTOS_DE_MARCO[code] ?? null;
}
