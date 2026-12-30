import type { Db } from '../db/index.js';
import { addDays, todayUtc } from '../lib/dates.js';
import type { DietMealRow, RoutineTaskRow } from './types.js';

export interface DietMealInput {
  /** Id da linha que esta refeição já ocupa. Ausente = refeição nova. */
  id?: number | null;
  name: string;
  time?: string | null;
  description?: string | null;
  kcal?: number | null;
  substitutions?: string | null;
  weekday?: number | null;
}

export interface RoutineTaskInput {
  /** Id da linha que esta tarefa já ocupa. Ausente = tarefa nova. */
  id?: number | null;
  kind?: 'water' | 'exercise' | 'sleep' | 'supplement' | 'other';
  label: string;
  target?: number | null;
  unit?: string | null;
}

export async function listDietMeals(db: Db, patientId: number): Promise<DietMealRow[]> {
  return db.all<DietMealRow>(
    `SELECT * FROM diet_meals
     WHERE patient_id = @patientId AND archived_at IS NULL
     ORDER BY position, id`,
    { patientId },
  );
}

/**
 * As refeições do plano que valem num dia: as de todos os dias (weekday NULL)
 * mais as daquele dia da semana.
 */
export function mealsForWeekday(meals: DietMealRow[], weekday: number): DietMealRow[] {
  return meals.filter((meal) => meal.weekday === null || meal.weekday === weekday);
}

/**
 * Uma refeição fazia parte do plano NAQUELE dia? (achado N2)
 *
 * Sem esta pergunta o plano de hoje era o plano de todos os dias passados, e
 * acrescentar uma "Ceia" rebaixava dias que o paciente tinha cumprido
 * inteiros — a adesão dele caía sozinha enquanto o nutricionista trabalhava.
 *
 *   `effective_from` NULL = fez parte desde sempre (dado anterior à migração 8)
 *   `effective_to`   NULL = ainda faz parte
 */
export function mealWasInPlanOn(meal: DietMealRow, date: string): boolean {
  const desde = meal.effective_from ?? null;
  const ate = meal.effective_to ?? null;
  if (desde !== null && date < desde) return false;
  if (ate !== null && date > ate) return false;
  return true;
}

/** O plano COMO ELE ERA num dia: validade por refeição e dia da semana. */
export function mealsOnDate(meals: DietMealRow[], date: string, weekday: number): DietMealRow[] {
  return mealsForWeekday(meals, weekday).filter((meal) => mealWasInPlanOn(meal, date));
}

/**
 * As refeições que valiam num dia — inclusive as já arquivadas, se naquele
 * dia ainda faziam parte do plano. É o que a tela "Hoje" de um dia passado e
 * a aderência precisam ler; a lista do plano ATUAL continua em
 * `listDietMeals`.
 */
export async function listDietMealsOn(
  db: Db,
  patientId: number,
  date: string,
): Promise<DietMealRow[]> {
  const todas = await db.all<DietMealRow>(
    `SELECT * FROM diet_meals
     WHERE patient_id = @patientId
       AND (effective_from IS NULL OR effective_from <= @date)
       AND (effective_to   IS NULL OR effective_to   >= @date)
     ORDER BY position, id`,
    { patientId, date },
  );
  return todas;
}

/**
 * Salva o plano inteiro de uma vez, CASANDO com o que já existe.
 *
 * Esta função já apagava tudo e reinseria, e isso destruía dado clínico em
 * silêncio: cada `diet_meals` nova nascia com id novo, e todo "Fiz ✓" ligado
 * ao id antigo ia junto na cascata. Salvar o plano com o mesmo conteúdo
 * zerava a aderência de todos os dias passados do paciente (achado B3 do
 * testador) — e mexer no plano é justamente o trabalho do nutricionista.
 *
 * Agora cada refeição enviada é casada com uma linha existente:
 *
 *   1. pelo `id`, quando o editor o devolve (é o caminho normal do app);
 *   2. pelo nome + dia da semana, para quem salva sem id (editor antigo,
 *      integração, `curl`) — mesmo nome é a mesma refeição.
 *
 * A linha casada é ATUALIZADA no lugar, então o id não muda e nenhuma marca
 * de cumprida fica órfã. Só o que sobra, isto é, o que o nutricionista tirou
 * do plano de verdade, sai da lista — e sai por ARQUIVAMENTO (`archived_at`),
 * não por DELETE: o histórico de quem cumpriu aquela refeição no mês passado
 * continua no banco, e o diário continua apontando para o nome certo.
 */
export async function replaceDietPlan(
  db: Db,
  patientId: number,
  meals: DietMealInput[],
  opcoes: {
    /** O dia em que esta edição acontece. Só os testes e o seed informam. */
    hoje?: string;
    /** Refeição nova vale desde sempre, não a partir de hoje (seed de demonstração). */
    novasDesdeSempre?: boolean;
  } = {},
): Promise<DietMealRow[]> {
  const hoje = opcoes.hoje ?? todayUtc();
  // Uma refeição nova vale a partir de HOJE, e a que saiu valeu até ONTEM:
  // assim mexer no plano nunca reescreve um dia que já passou (achado N2).
  const desde = opcoes.novasDesdeSempre ? null : hoje;
  const ate = addDays(hoje, -1);
  return db.tx(async (tx) => {
    const existentes = await tx.all<DietMealRow>(
      `SELECT * FROM diet_meals
       WHERE patient_id = @patientId AND archived_at IS NULL
       ORDER BY position, id`,
      { patientId },
    );
    const casadas = casarRefeicoes(existentes, meals);

    for (const [index, meal] of meals.entries()) {
      const campos = {
        patientId,
        name: meal.name.trim(),
        time: meal.time ?? null,
        description: meal.description ?? null,
        kcal: meal.kcal ?? null,
        substitutions: meal.substitutions ?? null,
        weekday: meal.weekday ?? null,
        position: index,
        desde,
      };
      const existente = casadas.get(index);
      if (existente === undefined) {
        await tx.run(
          `INSERT INTO diet_meals
             (patient_id, name, time, description, kcal, substitutions, weekday, position,
              effective_from)
           VALUES (@patientId, @name, @time, @description, @kcal, @substitutions, @weekday,
                   @position, @desde)`,
          campos,
        );
      } else {
        await tx.run(
          `UPDATE diet_meals
              SET name = @name, time = @time, description = @description, kcal = @kcal,
                  substitutions = @substitutions, weekday = @weekday, position = @position
            WHERE id = @id`,
          { ...campos, id: existente },
        );
      }
    }

    const mantidas = new Set(casadas.values());
    for (const existente of existentes) {
      if (mantidas.has(existente.id)) continue;
      await tx.run(
        // Valeu até ONTEM: a partir de hoje não é mais cobrada, e nenhum dia
        // passado perde a refeição que naquele dia estava mesmo no plano.
        // Criada e tirada no mesmo dia vira validade vazia (de hoje até
        // ontem), que é o certo: nunca chegou a valer um dia.
        `UPDATE diet_meals SET archived_at = now(), effective_to = @ate WHERE id = @id`,
        { id: existente.id, ate },
      );
    }

    return tx.all<DietMealRow>(
      `SELECT * FROM diet_meals
       WHERE patient_id = @patientId AND archived_at IS NULL
       ORDER BY position, id`,
      { patientId },
    );
  });
}

/**
 * Qual linha existente cada refeição enviada ocupa. Devolve índice do envio →
 * id da linha; o que não aparece no mapa é refeição nova.
 *
 * Em duas passadas, e nessa ordem de propósito: o `id` explícito tem sempre
 * precedência sobre o nome, senão renomear uma refeição e criar outra com o
 * nome antigo trocaria as duas de lugar.
 */
export function casarRefeicoes(
  existentes: Pick<DietMealRow, 'id' | 'name' | 'weekday'>[],
  enviadas: DietMealInput[],
): Map<number, number> {
  const casadas = new Map<number, number>();
  const usadas = new Set<number>();

  enviadas.forEach((meal, index) => {
    if (meal.id === undefined || meal.id === null) return;
    const existente = existentes.find((linha) => linha.id === meal.id && !usadas.has(linha.id));
    if (!existente) return;
    casadas.set(index, existente.id);
    usadas.add(existente.id);
  });

  enviadas.forEach((meal, index) => {
    if (casadas.has(index)) return;
    const nome = meal.name.trim().toLocaleLowerCase('pt-BR');
    const dia = meal.weekday ?? null;
    const existente = existentes.find(
      (linha) =>
        !usadas.has(linha.id) &&
        linha.name.trim().toLocaleLowerCase('pt-BR') === nome &&
        (linha.weekday ?? null) === dia,
    );
    if (!existente) return;
    casadas.set(index, existente.id);
    usadas.add(existente.id);
  });

  return casadas;
}

export async function findDietMeal(db: Db, id: number): Promise<DietMealRow | undefined> {
  return db.get<DietMealRow>(
    'SELECT * FROM diet_meals WHERE id = @id AND archived_at IS NULL',
    { id },
  );
}

// ---------------------------------------------------------------------------
// "Fiz ✓"

/**
 * Marca (ou desmarca) uma refeição do plano como cumprida num dia.
 *
 * É o caminho mais curto do app: sem foto, sem caloria, um toque. A unicidade
 * (diet_meal_id, date) deixa a operação idempotente — tocar duas vezes não
 * cria dois registros.
 */
export async function setMealCheck(
  db: Db,
  input: { patientId: number; dietMealId: number; date: string; done: boolean },
): Promise<void> {
  if (input.done) {
    await db.run(
      `INSERT INTO meal_checks (patient_id, diet_meal_id, date)
       VALUES (@patientId, @dietMealId, @date)
       ON CONFLICT (diet_meal_id, date) DO NOTHING`,
      input,
    );
  } else {
    await db.run(
      'DELETE FROM meal_checks WHERE diet_meal_id = @dietMealId AND date = @date',
      { dietMealId: input.dietMealId, date: input.date },
    );
  }
}

export async function listMealChecks(
  db: Db,
  patientId: number,
  date: string,
): Promise<number[]> {
  const rows = await db.all<{ diet_meal_id: number }>(
    'SELECT diet_meal_id FROM meal_checks WHERE patient_id = @patientId AND date = @date',
    { patientId, date },
  );
  return rows.map((row) => row.diet_meal_id);
}

// ---------------------------------------------------------------------------
// Rotina

export async function listRoutineTasks(db: Db, patientId: number): Promise<RoutineTaskRow[]> {
  return db.all<RoutineTaskRow>(
    `SELECT * FROM routine_tasks
     WHERE patient_id = @patientId AND archived_at IS NULL
     ORDER BY position, id`,
    { patientId },
  );
}

/**
 * A rotina do dia, pelas mesmas regras do plano alimentar: casa com o que já
 * existe (por id, depois por rótulo), atualiza no lugar e arquiva o que saiu.
 * Era o mesmo defeito do B3 — apagar e reinserir levava junto, na cascata,
 * todo `routine_checks` ("bebeu os 2 litros", "dormiu 8 horas").
 */
export async function replaceRoutine(
  db: Db,
  patientId: number,
  tasks: RoutineTaskInput[],
): Promise<RoutineTaskRow[]> {
  return db.tx(async (tx) => {
    const existentes = await tx.all<RoutineTaskRow>(
      `SELECT * FROM routine_tasks
       WHERE patient_id = @patientId AND archived_at IS NULL
       ORDER BY position, id`,
      { patientId },
    );
    const casadas = casarRefeicoes(
      existentes.map((linha) => ({ id: linha.id, name: linha.label, weekday: null })),
      tasks.map((task) => ({ id: task.id, name: task.label })),
    );

    for (const [index, task] of tasks.entries()) {
      const campos = {
        patientId,
        kind: task.kind ?? 'other',
        label: task.label.trim(),
        target: task.target ?? null,
        unit: task.unit ?? null,
        position: index,
      };
      const existente = casadas.get(index);
      if (existente === undefined) {
        await tx.run(
          `INSERT INTO routine_tasks (patient_id, kind, label, target, unit, position)
           VALUES (@patientId, @kind, @label, @target, @unit, @position)`,
          campos,
        );
      } else {
        await tx.run(
          `UPDATE routine_tasks
              SET kind = @kind, label = @label, target = @target, unit = @unit,
                  position = @position
            WHERE id = @id`,
          { ...campos, id: existente },
        );
      }
    }

    const mantidas = new Set(casadas.values());
    for (const existente of existentes) {
      if (mantidas.has(existente.id)) continue;
      await tx.run('UPDATE routine_tasks SET archived_at = now() WHERE id = @id', {
        id: existente.id,
      });
    }

    return tx.all<RoutineTaskRow>(
      `SELECT * FROM routine_tasks
       WHERE patient_id = @patientId AND archived_at IS NULL
       ORDER BY position, id`,
      { patientId },
    );
  });
}

export interface RoutineCheckRow {
  id: number;
  patient_id: number;
  task_id: number;
  date: string;
  value: number | null;
  done: number;
  created_at: string;
}

export async function upsertRoutineCheck(
  db: Db,
  input: { patientId: number; taskId: number; date: string; done: boolean; value?: number | null },
): Promise<void> {
  await db.run(
    `INSERT INTO routine_checks (patient_id, task_id, date, done, value)
     VALUES (@patientId, @taskId, @date, @done, @value)
     ON CONFLICT (task_id, date) DO UPDATE SET done = excluded.done, value = excluded.value`,
    {
      patientId: input.patientId,
      taskId: input.taskId,
      date: input.date,
      done: input.done ? 1 : 0,
      value: input.value ?? null,
    },
  );
}

export async function listRoutineChecks(
  db: Db,
  patientId: number,
  date: string,
): Promise<RoutineCheckRow[]> {
  return db.all<RoutineCheckRow>(
    'SELECT * FROM routine_checks WHERE patient_id = @patientId AND date = @date',
    { patientId, date },
  );
}
