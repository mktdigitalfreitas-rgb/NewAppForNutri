/**
 * Resumo semanal da carteira (spec 08) — a parte que é só regra.
 *
 * O resumo responde a UMA pergunta: "quem precisa de você esta semana, e por
 * quê". É ordem de **urgência de cuidado**, e a distinção não é retórica:
 *
 *  - não existe nota, pontuação, posição nem percentual POR PACIENTE na
 *    resposta — nada que permita montar um placar na tela;
 *  - não há "melhor" nem "pior" paciente, e o bloco "indo bem" é só nomes,
 *    sem detalhe, para gerar contato positivo;
 *  - todo item de atenção carrega MOTIVO e AÇÃO, nunca só o nome: a diferença
 *    entre um dado e um próximo passo;
 *  - um dos motivos olha para o próprio profissional ("você ainda não
 *    respondeu"), e outro para o risco da spec 07 ("só recebeu emoji").
 *
 * A ordenação interna usa um peso por motivo, que NÃO sai na resposta. Ele
 * serve para decidir o que vem primeiro na lista de cuidado, e some depois.
 */

export type MotivoDeAtencao =
  | 'sem_registro'
  | 'sem_retorno_seu'
  | 'so_emoji'
  | 'aderencia_caiu'
  | 'nunca_registrou';

export type AcaoSugerida = 'abrir_conversa' | 'abrir_diario' | 'abrir_ficha';

/** Os fatos de um paciente na semana, já lidos do banco. */
export interface FatosDoPaciente {
  patientId: number;
  name: string;
  /** Dias desde o último registro. `null` = nunca registrou nada. */
  diasSemRegistro: number | null;
  /** Dias desde o último retorno DO PROFISSIONAL. `null` = nunca houve. */
  diasSemRetornoSeu: number | null;
  /** Registros do paciente na semana. */
  registrosNaSemana: number;
  /** Comentários e mensagens do profissional na semana. */
  retornosNaSemana: number;
  /** Nas últimas semanas, só recebeu emoji — nenhum comentário com texto. */
  soEmoji: boolean;
  /** Aderência da semana anterior e da semana que fechou. */
  aderenciaAnterior: string | null;
  aderenciaDaSemana: string | null;
}

export interface ItemDeAtencao {
  patientId: number;
  name: string;
  reason: MotivoDeAtencao;
  /** O número que o motivo cita (dias, por exemplo). Nunca um "escore". */
  reasonDays?: number;
  action: AcaoSugerida;
}

export interface ResumoDaCarteira {
  weekStart: string;
  weekEnd: string;
  needsAttention: ItemDeAtencao[];
  doingWell: { patientId: number; name: string }[];
  numbers: {
    activePatients: number;
    /** Pacientes com pelo menos um registro na semana. */
    patientsWithRecords: number;
    recordsReceived: number;
    responsesGiven: number;
    photoAnalyses: number;
  };
  /** Primeira semana da carteira: a tela mostra só os números. */
  firstWeek: boolean;
}

/** Dias sem registro a partir dos quais o paciente entra em "precisa de atenção". */
export const DIAS_SEM_REGISTRO_PARA_ATENCAO = 3;

/**
 * Peso de cada motivo na ordem de cuidado. Interno: nunca sai na resposta e
 * nunca vira número na tela.
 */
const URGENCIA: Record<MotivoDeAtencao, number> = {
  nunca_registrou: 5,
  sem_registro: 4,
  sem_retorno_seu: 3,
  aderencia_caiu: 2,
  so_emoji: 1,
};

const ACAO_DO_MOTIVO: Record<MotivoDeAtencao, AcaoSugerida> = {
  nunca_registrou: 'abrir_conversa',
  sem_registro: 'abrir_conversa',
  sem_retorno_seu: 'abrir_diario',
  aderencia_caiu: 'abrir_diario',
  so_emoji: 'abrir_diario',
};

/**
 * O motivo de atenção de um paciente, ou `null` quando não há nenhum.
 *
 * Um motivo por paciente, o mais urgente: uma lista com três linhas sobre a
 * mesma pessoa não ajuda ninguém a agir.
 */
export function motivoDeAtencao(fatos: FatosDoPaciente): ItemDeAtencao | null {
  const candidatos: ItemDeAtencao[] = [];
  const com = (reason: MotivoDeAtencao, reasonDays?: number): ItemDeAtencao => ({
    patientId: fatos.patientId,
    name: fatos.name,
    reason,
    ...(reasonDays === undefined ? {} : { reasonDays }),
    action: ACAO_DO_MOTIVO[reason],
  });

  if (fatos.diasSemRegistro === null) {
    candidatos.push(com('nunca_registrou'));
  } else if (fatos.diasSemRegistro >= DIAS_SEM_REGISTRO_PARA_ATENCAO) {
    candidatos.push(com('sem_registro', fatos.diasSemRegistro));
  }

  // O motivo que olha para o profissional: o paciente registrou e ninguém
  // respondeu. É metade do laço que esta spec existe para quebrar.
  if (fatos.registrosNaSemana > 0 && fatos.retornosNaSemana === 0) {
    candidatos.push(
      com('sem_retorno_seu', fatos.diasSemRetornoSeu ?? undefined),
    );
  }

  if (
    fatos.aderenciaAnterior === 'full' &&
    (fatos.aderenciaDaSemana === 'partial' || fatos.aderenciaDaSemana === 'missed')
  ) {
    candidatos.push(com('aderencia_caiu'));
  }

  if (fatos.soEmoji) candidatos.push(com('so_emoji'));

  candidatos.sort((a, b) => URGENCIA[b.reason] - URGENCIA[a.reason]);
  return candidatos[0] ?? null;
}

export interface EntradaDoResumo {
  weekStart: string;
  weekEnd: string;
  pacientes: FatosDoPaciente[];
  photoAnalyses: number;
  firstWeek: boolean;
}

/**
 * Monta o resumo. Função pura: os mesmos fatos dão sempre o mesmo resumo, e
 * é ela que os testes cobram.
 */
export function montarResumoDaCarteira(entrada: EntradaDoResumo): ResumoDaCarteira {
  const comMotivo = entrada.pacientes
    .map((fatos) => ({ fatos, item: motivoDeAtencao(fatos) }))
    .filter((par): par is { fatos: FatosDoPaciente; item: ItemDeAtencao } => par.item !== null);

  const needsAttention = [...comMotivo]
    .sort((a, b) => {
      const peso = URGENCIA[b.item.reason] - URGENCIA[a.item.reason];
      if (peso !== 0) return peso;
      // Empate: ordem alfabética. Qualquer outro desempate seria inventar
      // um critério de mérito onde não há nenhum.
      return a.fatos.name.localeCompare(b.fatos.name, 'pt-BR');
    })
    .map((par) => par.item);

  const idsEmAtencao = new Set(needsAttention.map((item) => item.patientId));
  const doingWell = entrada.pacientes
    .filter((fatos) => !idsEmAtencao.has(fatos.patientId) && fatos.registrosNaSemana > 0)
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    .map((fatos) => ({ patientId: fatos.patientId, name: fatos.name }));

  return {
    weekStart: entrada.weekStart,
    weekEnd: entrada.weekEnd,
    needsAttention,
    doingWell,
    numbers: {
      activePatients: entrada.pacientes.length,
      patientsWithRecords: entrada.pacientes.filter((f) => f.registrosNaSemana > 0).length,
      recordsReceived: entrada.pacientes.reduce((soma, f) => soma + f.registrosNaSemana, 0),
      responsesGiven: entrada.pacientes.reduce((soma, f) => soma + f.retornosNaSemana, 0),
      photoAnalyses: entrada.photoAnalyses,
    },
    firstWeek: entrada.firstWeek,
  };
}
