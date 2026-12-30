/**
 * A RÉGUA DA COMEMORAÇÃO — e, principalmente, a de quando NÃO comemorar.
 *
 * O dono pediu: "comemorar rotina cumprida e metas pequenas, para gerar
 * incentivo". É um pedido legítimo e é também o padrão escuro mais fácil de
 * cometer sem perceber neste app inteiro. Incentivo e cobrança são o mesmo
 * mecanismo visto de dois ângulos: a mesma tela que diz "você registrou o
 * almoço!" diz, no dia seguinte, "você não registrou o almoço" — e ninguém
 * precisou escrever a segunda frase para a pessoa ouvi-la. Num app de saúde,
 * com gente que pode ter histórico de transtorno alimentar (o app tem triagem
 * de risco justamente por isso), essa é a diferença entre ajudar e machucar.
 *
 * Por isso esta régua existe como CÓDIGO PURO e testado, e não como
 * recomendação no DESIGN.md: uma frase num documento não impede ninguém de
 * acrescentar um confete na sexta-feira. Uma função que devolve
 * `'em_triagem_de_risco'` impede.
 *
 * ## O que a régua obedece
 *
 *  - **PRD §bem-estar**: sem linguagem de culpa, sem emoji de punição, sem
 *    contagem regressiva agressiva; kcal e peso escondidos quando a
 *    nutricionista os escondeu; aderência nunca usada para humilhar.
 *  - **Teto de 2 notificações por dia**, somando lembrete e comemoração. A
 *    comemoração é a que cede: lembrete de refeição é serviço combinado, e
 *    parabéns não é.
 *  - **Spec 04, marcos sem corrente**: nada de sequência, nada de "não deixe
 *    acabar". Corrente é a forma mais pura de transformar hábito em dívida.
 *  - **Tela de bloqueio neutra**: sem caloria e sem peso em notificação,
 *    porque a notificação aparece para quem estiver olhando o celular.
 *
 * ## A régua, em uma frase
 *
 * > Comemora-se **o que a pessoa fez**, uma vez, no dia em que ela fez, sem
 * > número, sem comparação e sem continuação. Tudo o mais é silêncio — e o
 * > silêncio é o padrão, não a falha.
 *
 * Sem React: é decisão, não pixel.
 */

/** O que se pode comemorar. A lista é curta de propósito. */
export type TipoDeComemoracao =
  /** Fechou o dia: registrou o que combinou registrar. Uma vez por dia. */
  | 'dia_fechado'
  /** Um marco do catálogo (`funcionalidades/marcos`). Uma vez na vida. */
  | 'marco'
  /** Aniversário. Não é conquista: é afeto, e tem precedência sobre tudo. */
  | 'aniversario';

/**
 * Os motivos de NÃO comemorar.
 *
 * São o conteúdo real deste módulo. Cada um já foi, em algum app, uma
 * notificação que alguém recebeu num dia ruim.
 */
export type MotivoDeSilencio =
  /** A pessoa desligou o incentivo nos Ajustes. Fim da conversa. */
  | 'desligado_pela_pessoa'
  /**
   * A triagem de risco alimentar acendeu para este paciente.
   *
   * O motivo mais importante da lista. Para quem a triagem apontou, "parabéns
   * por cumprir o plano" vira reforço de controle alimentar, que é exatamente
   * o que a triagem existe para detectar. Nesse estado o app não comemora
   * nada — nem marco, nem dia fechado. O aniversário continua, porque
   * aniversário não é sobre comida.
   */
  | 'em_triagem_de_risco'
  /** Já houve uma comemoração hoje. Duas num dia já é insistência. */
  | 'ja_comemorou_hoje'
  /** O teto de 2 notificações do dia foi gasto pelos lembretes combinados. */
  | 'teto_de_notificacoes'
  /** Hora de dormir. Parabéns às 23h40 é um celular acendendo à toa. */
  | 'fora_da_janela_de_silencio'
  /** Este marco já foi comemorado. Marco não se repete. */
  | 'ja_comemorado'
  /**
   * A comemoração chegou atrasada.
   *
   * Comemorar hoje o que a pessoa fez há três dias não é alegria, é cobrança
   * disfarçada de retrospectiva — e quase sempre chega junto com "faz tempo
   * que você não aparece".
   */
  | 'fora_do_dia';

/** A hora em que o app para de falar sozinho, e a hora em que volta. */
export const JANELA_DE_SILENCIO = { inicio: 21, fim: 8 } as const;

/** Teto diário de notificações do app, somando lembrete e comemoração (PRD). */
export const TETO_DE_NOTIFICACOES_POR_DIA = 2;

export type ContextoDaComemoracao = {
  tipo: TipoDeComemoracao;
  /** A pessoa quer ser incentivada? Padrão do app: sim, e desligável. */
  incentivoLigado: boolean;
  /** A triagem de risco alimentar acendeu para este paciente. */
  emTriagemDeRisco: boolean;
  /** Quantas comemorações já apareceram hoje. */
  comemoracoesHoje: number;
  /** Quantas notificações o app já mandou hoje, de qualquer tipo. */
  notificacoesHoje: number;
  /** Hora local, 0–23. Só pesa quando a comemoração vira notificação. */
  hora: number;
  /** `true` quando isto vai virar notificação; `false` quando é só tela. */
  comoNotificacao: boolean;
  /** Para marcos: já comemorado antes? */
  jaComemorado?: boolean;
  /** Dias entre o que aconteceu e agora. 0 = hoje. */
  diasDeAtraso?: number;
};

export type DecisaoDeComemoracao =
  | { comemorar: true }
  | { comemorar: false; motivo: MotivoDeSilencio };

/**
 * Comemora ou cala.
 *
 * A ordem das guardas importa e é deliberada: o que protege a pessoa vem
 * antes do que protege a atenção dela. Assim, quando dois motivos valem ao
 * mesmo tempo, o que aparece no diagnóstico é o mais grave.
 */
export function decidirComemoracao(ctx: ContextoDaComemoracao): DecisaoDeComemoracao {
  // Aniversário não é conquista. Não passa pelo teto de comemoração, não
  // compete com marco e não é desligado pela chave de incentivo — é um "feliz
  // aniversário", não um prêmio por comportamento. Só respeita a noite e a
  // vontade de não receber notificação nenhuma.
  if (ctx.tipo === 'aniversario') {
    if (ctx.comoNotificacao && foraDaJanela(ctx.hora)) {
      return { comemorar: false, motivo: 'fora_da_janela_de_silencio' };
    }
    if (ctx.comoNotificacao && ctx.notificacoesHoje >= TETO_DE_NOTIFICACOES_POR_DIA) {
      return { comemorar: false, motivo: 'teto_de_notificacoes' };
    }
    return { comemorar: true };
  }

  if (ctx.emTriagemDeRisco) return { comemorar: false, motivo: 'em_triagem_de_risco' };
  if (!ctx.incentivoLigado) return { comemorar: false, motivo: 'desligado_pela_pessoa' };
  if (ctx.tipo === 'marco' && ctx.jaComemorado) {
    return { comemorar: false, motivo: 'ja_comemorado' };
  }
  if ((ctx.diasDeAtraso ?? 0) > 0) return { comemorar: false, motivo: 'fora_do_dia' };
  if (ctx.comemoracoesHoje >= 1) return { comemorar: false, motivo: 'ja_comemorou_hoje' };

  if (ctx.comoNotificacao) {
    if (foraDaJanela(ctx.hora)) {
      return { comemorar: false, motivo: 'fora_da_janela_de_silencio' };
    }
    if (ctx.notificacoesHoje >= TETO_DE_NOTIFICACOES_POR_DIA) {
      return { comemorar: false, motivo: 'teto_de_notificacoes' };
    }
  }

  return { comemorar: true };
}

/** `true` entre o início e o fim da janela de silêncio (atravessa a meia-noite). */
export function foraDaJanela(hora: number): boolean {
  const h = Number.isFinite(hora) ? Math.floor(hora) : 0;
  return h >= JANELA_DE_SILENCIO.inicio || h < JANELA_DE_SILENCIO.fim;
}

/**
 * O que um texto de comemoração NÃO pode conter.
 *
 * Isto não é um filtro em tempo de execução: é a lista que o teste ao lado
 * roda contra o catálogo de i18n, para que ninguém acrescente "você perdeu" ou
 * "não deixe a sequência acabar" num texto de parabéns sem o `check` cair.
 */
export const PALAVRAS_PROIBIDAS_NA_COMEMORACAO: readonly string[] = [
  // Culpa e dívida
  'falhou',
  'perdeu',
  'estourou',
  'atrasado',
  'pendente',
  'você não',
  // Corrente e urgência
  'sequência',
  'sequencia',
  'não deixe',
  'nao deixe',
  'últim',
  'ultim',
  'ainda dá tempo',
  'corra',
  // Comparação
  'melhor que',
  'recorde',
  'ranking',
];
