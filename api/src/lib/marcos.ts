/**
 * Marcos de hábito que nunca zeram (spec 04).
 *
 * Este arquivo é o OPOSTO da corrente do Duolingo, e isso não é figura de
 * linguagem — é a regra que o código obedece:
 *
 *  - nada aqui é consecutivo: toda contagem é acumulada;
 *  - nada zera, nada expira, nada se perde, nada se "conserta";
 *  - não há pontuação, nível, moeda, nem comparação com outro paciente;
 *  - nenhum marco é sobre peso perdido ou caloria atingida: marco é sobre
 *    COMPORTAMENTO DE CUIDADO (registrar, voltar), nunca sobre resultado
 *    corporal.
 *
 * A consequência prática: ficar dez dias sem abrir o app não muda nada do que
 * já foi conquistado, e voltar no dia 11 não começa do zero. É exatamente o
 * contrário do mecanismo que faz a pessoa registrar refeição falsa para "não
 * perder" — num app de nutrição isso é dado clínico errado no prontuário.
 *
 * Os TEXTOS não moram aqui: moram no catálogo de i18n do app, revisados pelo
 * nutricionista. A API fala em códigos.
 */

export type CodigoDeMarco =
  | 'primeira_refeicao'
  | 'refeicoes_10'
  | 'refeicoes_30'
  | 'refeicoes_60'
  | 'refeicoes_100'
  | 'primeira_semana'
  | 'semanas_4'
  | 'primeiro_peso';

export interface ContagemParaMarcos {
  /** Refeições registradas no total: registros do diário + "Fiz ✓". */
  refeicoesRegistradas: number;
  /** Semanas distintas com pelo menos um registro. Podem não ser seguidas. */
  semanasComRegistro: number;
  /** Dias desde o primeiro acesso do paciente. */
  diasDesdeOComeco: number;
  /** Pesagens registradas. */
  pesagens: number;
  /**
   * `show_weight` daquele paciente. Desligada, o marco de peso simplesmente
   * não existe — nem é concedido nem é oferecido como próximo.
   */
  mostraPeso: boolean;
}

export interface DefinicaoDeMarco {
  codigo: CodigoDeMarco;
  /** Verdadeiro quando o marco já foi alcançado. */
  alcancado: (c: ContagemParaMarcos) => boolean;
  /** Falso para marcos que não existem para aquele paciente. */
  cabe?: (c: ContagemParaMarcos) => boolean;
}

/**
 * O catálogo, em ordem de aparecimento. A ordem serve a UMA coisa: escolher
 * o único "próximo marco" que a tela pode mostrar. Não é um ranking, não é
 * uma lista de tarefas, e a tela nunca mostra mais de um à frente.
 */
export const CATALOGO_DE_MARCOS: DefinicaoDeMarco[] = [
  { codigo: 'primeira_refeicao', alcancado: (c) => c.refeicoesRegistradas >= 1 },
  {
    codigo: 'primeiro_peso',
    alcancado: (c) => c.pesagens >= 1,
    cabe: (c) => c.mostraPeso,
  },
  {
    codigo: 'primeira_semana',
    alcancado: (c) => c.diasDesdeOComeco >= 7 && c.refeicoesRegistradas >= 1,
  },
  { codigo: 'refeicoes_10', alcancado: (c) => c.refeicoesRegistradas >= 10 },
  { codigo: 'semanas_4', alcancado: (c) => c.semanasComRegistro >= 4 },
  { codigo: 'refeicoes_30', alcancado: (c) => c.refeicoesRegistradas >= 30 },
  { codigo: 'refeicoes_60', alcancado: (c) => c.refeicoesRegistradas >= 60 },
  { codigo: 'refeicoes_100', alcancado: (c) => c.refeicoesRegistradas >= 100 },
];

/** Os marcos que a contagem de hoje já alcançou, na ordem do catálogo. */
export function marcosAlcancados(contagem: ContagemParaMarcos): CodigoDeMarco[] {
  return CATALOGO_DE_MARCOS.filter(
    (marco) => (marco.cabe?.(contagem) ?? true) && marco.alcancado(contagem),
  ).map((marco) => marco.codigo);
}

/**
 * O ÚNICO próximo marco, ou `null`.
 *
 * Nunca uma lista de coisas a conquistar: uma lista de pendências é uma lista
 * de dívidas, e dívida com o app é o que esta spec existe para não criar.
 */
export function proximoMarco(
  contagem: ContagemParaMarcos,
  jaConquistados: readonly string[] = [],
): CodigoDeMarco | null {
  const conquistados = new Set(jaConquistados);
  const pendente = CATALOGO_DE_MARCOS.find(
    (marco) =>
      (marco.cabe?.(contagem) ?? true) &&
      !conquistados.has(marco.codigo) &&
      !marco.alcancado(contagem),
  );
  return pendente?.codigo ?? null;
}

/** Semana ISO de uma data `AAAA-MM-DD`, no formato `2026-W52`. */
export function semanaDe(data: string): string {
  const [ano = 0, mes = 1, dia = 1] = data.split('-').map(Number);
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  // Quinta-feira da mesma semana define o ano ISO.
  const diaDaSemana = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - diaDaSemana + 3);
  const anoIso = d.getUTCFullYear();
  const primeiraQuinta = new Date(Date.UTC(anoIso, 0, 4));
  const deslocamento = (primeiraQuinta.getUTCDay() + 6) % 7;
  primeiraQuinta.setUTCDate(primeiraQuinta.getUTCDate() - deslocamento + 3);
  const semana =
    1 + Math.round((d.getTime() - primeiraQuinta.getTime()) / (7 * 86_400_000));
  return `${anoIso}-W${String(semana).padStart(2, '0')}`;
}
