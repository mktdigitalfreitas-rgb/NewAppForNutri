import { config } from '../config.js';
import type { Db } from '../db/index.js';
import { addDays, datesBetween, weekdayOf } from '../lib/dates.js';
import { mealsOnDate } from './plan.js';
import type { DietMealRow } from './types.js';

export type AdherenceState = 'full' | 'partial' | 'missed' | 'no_data';

export interface DayAdherence {
  date: string;
  state: AdherenceState;
  plannedMeals: number;
  /** Refeições do plano cumpridas: por "Fiz ✓" ou por registro no diário. */
  doneMeals: number;
  kcal: number;
  kcalGoal: number | null;
  /** O dia teve ALGUM sinal de vida: refeição, peso, medida ou tarefa. */
  hasAnyRecord: boolean;
}

/**
 * Aderência em 4 estados (PRD 1.1, decisão 3).
 *
 * As duas regras que a experiência de uso obrigou a escrever assim:
 *
 *  1. O critério de CALORIAS só se aplica quando o dia foi registrado com
 *     calorias. Quem cumpriu o plano inteiro só com "Fiz ✓" não informou
 *     total nenhum — reprová-lo por um número que ninguém digitou seria
 *     punir o caminho mais curto que o próprio app oferece.
 *
 *  2. Um único registro parcial também não autoriza o julgamento por
 *     calorias: três refeições marcadas e uma registrada com 300 kcal não
 *     dizem que o dia teve 300 kcal. O total só vale quando TODAS as
 *     refeições cumpridas vieram com valor.
 *
 * `no_data` é diferente de `missed`: "não sei" não é "não fez". Registrar só
 * o peso já tira o dia de `no_data`.
 */
export async function adherenceForRange(
  db: Db,
  patientId: number,
  from: string,
  to: string,
  kcalGoal: number | null,
): Promise<DayAdherence[]> {
  const porPaciente = await adherenceForRangeMany(db, [patientId], from, to, () => kcalGoal);
  return porPaciente.get(patientId) ?? [];
}

/**
 * A mesma conta, para VÁRIOS pacientes, em 6 consultas no total.
 *
 * Existe por causa da lista do profissional: ela chamava `adherenceForRange`
 * uma vez por paciente, e cada chamada são 6 consultas — 63 pacientes viravam
 * ~380 idas ao banco (item 7 da medição de desempenho). No SQLite local isso
 * custava 139 ms; num Postgres remoto cada ida paga a latência da rede.
 *
 * A regra de cada dia NÃO muda aqui: é a mesma função pura (`diasDoPaciente`)
 * que o caminho de um paciente só usa, inclusive a leitura do plano com
 * `effective_from`/`effective_to` feita por `mealsOnDate`.
 */
export async function adherenceForRangeMany(
  db: Db,
  patientIds: number[],
  from: string,
  to: string,
  kcalGoalOf: (patientId: number) => number | null,
): Promise<Map<number, DayAdherence[]>> {
  const dates = datesBetween(from, to);
  const ids = [...new Set(patientIds)];
  const resultado = new Map<number, DayAdherence[]>(ids.map((id) => [id, []]));
  if (dates.length === 0 || ids.length === 0) return resultado;

  // O plano é lido UMA vez e filtrado por dia da semana em memória. Fazer uma
  // consulta por dia transformava o calendário de 30 dias em 30 idas ao banco.
  const [plan, checks, logs, weights, measurements, routine] = await Promise.all([
    db.all<DietMealRow>(
      // TODAS as refeições, inclusive as arquivadas: cada dia é julgado pelo
      // plano COMO ELE ERA naquele dia (`effective_from`/`effective_to`).
      // Ler só o plano de hoje fazia o passado ser reescrito a cada edição —
      // acrescentar uma "Ceia" derrubava dias já cumpridos (achado N2) e
      // arquivar encolhia o dia. `mealsOnDate` cuida dos dois lados da conta,
      // e como o cumprido é filtrado pelo planejado, nunca há "5 de 4".
      'SELECT * FROM diet_meals WHERE patient_id = ANY(@ids)',
      { ids },
    ),
    db.all<{ patient_id: number; date: string; diet_meal_id: number }>(
      `SELECT patient_id, date, diet_meal_id FROM meal_checks
       WHERE patient_id = ANY(@ids) AND date BETWEEN @from AND @to`,
      { ids, from, to },
    ),
    db.all<{
      patient_id: number;
      date: string;
      diet_meal_id: number | null;
      kcal: number;
      total: number;
    }>(
      `SELECT patient_id, date, diet_meal_id,
              COALESCE(SUM(kcal), 0)::float8 AS kcal,
              COUNT(*)::int                  AS total
       FROM meal_logs
       WHERE patient_id = ANY(@ids) AND date BETWEEN @from AND @to
         AND deleted_at IS NULL
       GROUP BY patient_id, date, diet_meal_id`,
      { ids, from, to },
    ),
    db.all<{ patient_id: number; date: string }>(
      `SELECT patient_id, date FROM weight_logs
       WHERE patient_id = ANY(@ids) AND date BETWEEN @from AND @to
         AND deleted_at IS NULL`,
      { ids, from, to },
    ),
    db.all<{ patient_id: number; date: string }>(
      `SELECT patient_id, date FROM measurements
       WHERE patient_id = ANY(@ids) AND date BETWEEN @from AND @to`,
      { ids, from, to },
    ),
    db.all<{ patient_id: number; date: string }>(
      `SELECT patient_id, date FROM routine_checks
       WHERE patient_id = ANY(@ids) AND date BETWEEN @from AND @to AND done = 1`,
      { ids, from, to },
    ),
  ]);

  const porPaciente = <T extends { patient_id: number }>(linhas: T[]): Map<number, T[]> => {
    const mapa = new Map<number, T[]>();
    for (const linha of linhas) {
      const id = Number(linha.patient_id);
      const lista = mapa.get(id);
      if (lista) lista.push(linha);
      else mapa.set(id, [linha]);
    }
    return mapa;
  };

  const planos = porPaciente(plan);
  const checksDe = porPaciente(checks);
  const logsDe = porPaciente(logs);
  const pesosDe = porPaciente(weights);
  const medidasDe = porPaciente(measurements);
  const rotinaDe = porPaciente(routine);

  for (const id of ids) {
    resultado.set(
      id,
      diasDoPaciente(dates, kcalGoalOf(id), {
        plan: planos.get(id) ?? [],
        checks: checksDe.get(id) ?? [],
        logs: logsDe.get(id) ?? [],
        weights: pesosDe.get(id) ?? [],
        measurements: medidasDe.get(id) ?? [],
        routine: rotinaDe.get(id) ?? [],
      }),
    );
  }
  return resultado;
}

/** As linhas do banco de UM paciente, já separadas por tabela. */
export interface LinhasDeAderencia {
  plan: DietMealRow[];
  checks: { date: string; diet_meal_id: number }[];
  logs: { date: string; diet_meal_id: number | null; kcal: number; total: number }[];
  weights: { date: string }[];
  measurements: { date: string }[];
  routine: { date: string }[];
}

/**
 * A regra, sem banco: dadas as linhas de um paciente, o estado de cada dia.
 *
 * Função pura de propósito — é o coração da aderência, e o que o teste
 * `aderencia-em-lote.test.ts` compara entre o caminho de um paciente e o de
 * vários.
 */
export function diasDoPaciente(
  dates: string[],
  kcalGoal: number | null,
  linhas: LinhasDeAderencia,
): DayAdherence[] {
  const { plan, checks, logs, weights, measurements, routine } = linhas;

  const checksByDate = new Map<string, Set<number>>();
  for (const row of checks) {
    const set = checksByDate.get(row.date) ?? new Set<number>();
    set.add(Number(row.diet_meal_id));
    checksByDate.set(row.date, set);
  }

  interface DayLogs {
    kcal: number;
    meals: number;
    /** Refeições do plano cobertas por um registro do diário. */
    coveredPlanMeals: Set<number>;
    /** Registros SEM calorias: quem marcou "Fiz" pelo diário, sem valor. */
    mealsWithoutKcal: number;
  }
  const logsByDate = new Map<string, DayLogs>();
  for (const row of logs) {
    const day = logsByDate.get(row.date) ?? {
      kcal: 0,
      meals: 0,
      coveredPlanMeals: new Set<number>(),
      mealsWithoutKcal: 0,
    };
    day.kcal += Number(row.kcal);
    day.meals += Number(row.total);
    if (Number(row.kcal) <= 0) day.mealsWithoutKcal += Number(row.total);
    if (row.diet_meal_id !== null) day.coveredPlanMeals.add(Number(row.diet_meal_id));
    logsByDate.set(row.date, day);
  }

  const otherSignals = new Set<string>([
    ...weights.map((row) => row.date),
    ...measurements.map((row) => row.date),
    ...routine.map((row) => row.date),
  ]);

  return dates.map((date) => {
    const planned = mealsOnDate(plan, date, weekdayOf(date));
    const noPlano = new Set(planned.map((meal) => meal.id));
    const checked = checksByDate.get(date) ?? new Set<number>();
    const day = logsByDate.get(date);

    // Uma refeição do plano conta como cumprida de qualquer um dos dois jeitos.
    const done = new Set<number>(
      [...checked, ...(day?.coveredPlanMeals ?? [])].filter((id) => noPlano.has(id)),
    );
    const doneMeals = done.size;
    const kcal = Math.round(day?.kcal ?? 0);
    // A marca de uma refeição fora do plano naquele dia não conta para a nota, mas
    // continua sendo sinal de vida: o dia foi registrado, não é `no_data`.
    const marcouAlgo = checked.size > 0 || (day?.coveredPlanMeals.size ?? 0) > 0;
    const hasAnyRecord = (day?.meals ?? 0) > 0 || marcouAlgo || otherSignals.has(date);

    const base: Omit<DayAdherence, 'state'> = {
      date,
      plannedMeals: planned.length,
      doneMeals,
      kcal,
      kcalGoal,
      hasAnyRecord,
    };

    if (!hasAnyRecord) return { ...base, state: 'no_data' };

    // Sem plano definido, julgamos pelo que foi registrado: houve refeição?
    if (planned.length === 0) {
      const loggedMeals = day?.meals ?? 0;
      if (loggedMeals === 0) return { ...base, state: 'missed' };
      return { ...base, state: kcalVerdict(kcal, kcalGoal) ?? 'full' };
    }

    const ratio = doneMeals / planned.length;
    if (ratio < config.adherence.partialMealRatio) return { ...base, state: 'missed' };
    if (ratio < config.adherence.fullMealRatio) return { ...base, state: 'partial' };

    // Cumpriu o plano. O total de calorias só pode reprovar o dia se TODAS as
    // refeições cumpridas vierem com valor — ver a regra 2 no topo.
    const loggedWithKcal = (day?.meals ?? 0) - (day?.mealsWithoutKcal ?? 0);
    const kcalRepresentsTheDay = loggedWithKcal > 0 && loggedWithKcal >= doneMeals;
    if (!kcalRepresentsTheDay) return { ...base, state: 'full' };

    return { ...base, state: kcalVerdict(kcal, kcalGoal) ?? 'full' };
  });
}

/**
 * O que o total de calorias diz sobre o dia. `null` quando não há meta — sem
 * meta, calorias não reprovam ninguém.
 */
function kcalVerdict(kcal: number, kcalGoal: number | null): AdherenceState | null {
  if (!kcalGoal || kcalGoal <= 0) return null;
  const tolerance = config.adherence.kcalTolerance;
  const off = Math.abs(kcal - kcalGoal) / kcalGoal;
  if (off <= tolerance) return 'full';
  if (off <= tolerance * 2.5) return 'partial';
  return 'missed';
}

export interface WeekSummary {
  state: AdherenceState;
  /** Percentual de dias cumpridos na semana, ou null se não houve dado. */
  rate: number | null;
  days: DayAdherence[];
}

/** Os 7 dias que terminam em `to`, com o estado da semana como um todo. */
export async function weekSummary(
  db: Db,
  patientId: number,
  to: string,
  kcalGoal: number | null,
): Promise<WeekSummary> {
  const days = await adherenceForRange(db, patientId, addDays(to, -6), to, kcalGoal);
  return { ...summarize(days), days };
}

/**
 * A semana de VÁRIOS pacientes, em 6 consultas no total (ver
 * `adherenceForRangeMany`). É o que a lista do profissional usa.
 */
export async function weekSummaryMany(
  db: Db,
  pacientes: { id: number; kcalGoal: number | null }[],
  to: string,
): Promise<Map<number, WeekSummary>> {
  const metas = new Map(pacientes.map((p) => [p.id, p.kcalGoal]));
  const porPaciente = await adherenceForRangeMany(
    db,
    pacientes.map((p) => p.id),
    addDays(to, -6),
    to,
    (id) => metas.get(id) ?? null,
  );
  const resultado = new Map<number, WeekSummary>();
  for (const [id, days] of porPaciente) resultado.set(id, { ...summarize(days), days });
  return resultado;
}

/** Resume uma lista de dias num estado e num percentual. */
export function summarize(days: DayAdherence[]): { state: AdherenceState; rate: number | null } {
  const withData = days.filter((day) => day.state !== 'no_data');
  if (withData.length === 0) return { state: 'no_data', rate: null };

  const score = (state: AdherenceState): number =>
    state === 'full' ? 1 : state === 'partial' ? 0.5 : 0;
  const rate = Math.round(
    (withData.reduce((sum, day) => sum + score(day.state), 0) / withData.length) * 100,
  );

  const state: AdherenceState =
    rate >= config.adherence.fullMealRatio * 100
      ? 'full'
      : rate >= config.adherence.partialMealRatio * 100
        ? 'partial'
        : 'missed';
  return { state, rate };
}

/**
 * Dias seguidos com registro, contando de trás para frente a partir de hoje.
 * É o "você está há N dias seguindo" da tela inicial.
 */
export async function currentStreak(db: Db, patientId: number, today: string): Promise<number> {
  const days = await adherenceForRange(db, patientId, addDays(today, -60), today, null);
  let streak = 0;
  for (let i = days.length - 1; i >= 0; i -= 1) {
    if (!days[i]!.hasAnyRecord) break;
    streak += 1;
  }
  return streak;
}

/** Em quantos dos últimos N dias houve algum registro. */
export async function daysWithLog(
  db: Db,
  patientId: number,
  today: string,
  windowDays = 7,
): Promise<number> {
  const days = await adherenceForRange(
    db,
    patientId,
    addDays(today, -(windowDays - 1)),
    today,
    null,
  );
  return days.filter((day) => day.hasAnyRecord).length;
}

/**
 * O último dia com registro de VÁRIOS pacientes, numa consulta só.
 *
 * Mesma união da versão de um paciente, agrupada por `patient_id`: 63
 * pacientes custam uma ida ao banco, não 63.
 */
export async function lastActivityDateMany(
  db: Db,
  patientIds: number[],
): Promise<Map<number, string | null>> {
  const ids = [...new Set(patientIds)];
  const resultado = new Map<number, string | null>(ids.map((id) => [id, null]));
  if (ids.length === 0) return resultado;

  const rows = await db.all<{ patient_id: number; date: string | null }>(
    `SELECT patient_id, MAX(date) AS date FROM (
       SELECT patient_id, date FROM meal_logs      WHERE patient_id = ANY(@ids) AND deleted_at IS NULL
       UNION ALL SELECT patient_id, date FROM meal_checks    WHERE patient_id = ANY(@ids)
       UNION ALL SELECT patient_id, date FROM weight_logs    WHERE patient_id = ANY(@ids) AND deleted_at IS NULL
       UNION ALL SELECT patient_id, date FROM measurements   WHERE patient_id = ANY(@ids)
       UNION ALL SELECT patient_id, date FROM routine_checks WHERE patient_id = ANY(@ids) AND done = 1
     ) AS tudo
     GROUP BY patient_id`,
    { ids },
  );
  for (const row of rows) resultado.set(Number(row.patient_id), row.date ?? null);
  return resultado;
}

/** Último dia com registro, para o alerta de paciente sumido. */
export async function lastActivityDate(
  db: Db,
  patientId: number,
): Promise<string | null> {
  const row = await db.get<{ date: string }>(
    `SELECT MAX(date) AS date FROM (
       SELECT date FROM meal_logs      WHERE patient_id = @patientId AND deleted_at IS NULL
       UNION ALL SELECT date FROM meal_checks    WHERE patient_id = @patientId
       UNION ALL SELECT date FROM weight_logs    WHERE patient_id = @patientId AND deleted_at IS NULL
       UNION ALL SELECT date FROM measurements   WHERE patient_id = @patientId
       UNION ALL SELECT date FROM routine_checks WHERE patient_id = @patientId AND done = 1
     ) AS tudo`,
    { patientId },
  );
  return row?.date ?? null;
}
