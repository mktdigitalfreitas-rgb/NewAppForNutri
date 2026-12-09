import type { Db } from '../db/index.js';
import type { DietMealRow, RoutineTaskRow } from './types.js';

export interface DietMealInput {
  name: string;
  time?: string | null;
  description?: string | null;
  kcal?: number | null;
  substitutions?: string | null;
  weekday?: number | null;
}

export interface RoutineTaskInput {
  kind?: 'water' | 'exercise' | 'sleep' | 'supplement' | 'other';
  label: string;
  target?: number | null;
  unit?: string | null;
}

export async function listDietMeals(db: Db, patientId: number): Promise<DietMealRow[]> {
  return db.all<DietMealRow>(
    'SELECT * FROM diet_meals WHERE patient_id = @patientId ORDER BY position, id',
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
 * Substitui o plano inteiro, em transação.
 *
 * Trocar tudo de uma vez, em vez de casar item por item, é o que o editor do
 * app faz de fato — e evita um estado intermediário onde o paciente abriria o
 * app e veria metade do plano antigo com metade do novo.
 *
 * As refeições antigas são apagadas, então os "Fiz ✓" ligados a elas vão
 * junto (cascata); os registros do diário sobrevivem com `diet_meal_id` NULL,
 * porque o que o paciente comeu não deixa de ter acontecido.
 */
export async function replaceDietPlan(
  db: Db,
  patientId: number,
  meals: DietMealInput[],
): Promise<DietMealRow[]> {
  return db.tx(async (tx) => {
    await tx.run('DELETE FROM diet_meals WHERE patient_id = @patientId', { patientId });
    for (const [index, meal] of meals.entries()) {
      await tx.run(
        `INSERT INTO diet_meals
           (patient_id, name, time, description, kcal, substitutions, weekday, position)
         VALUES (@patientId, @name, @time, @description, @kcal, @substitutions, @weekday, @position)`,
        {
          patientId,
          name: meal.name.trim(),
          time: meal.time ?? null,
          description: meal.description ?? null,
          kcal: meal.kcal ?? null,
          substitutions: meal.substitutions ?? null,
          weekday: meal.weekday ?? null,
          position: index,
        },
      );
    }
    return tx.all<DietMealRow>(
      'SELECT * FROM diet_meals WHERE patient_id = @patientId ORDER BY position, id',
      { patientId },
    );
  });
}

export async function findDietMeal(db: Db, id: number): Promise<DietMealRow | undefined> {
  return db.get<DietMealRow>('SELECT * FROM diet_meals WHERE id = @id', { id });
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
    'SELECT * FROM routine_tasks WHERE patient_id = @patientId ORDER BY position, id',
    { patientId },
  );
}

export async function replaceRoutine(
  db: Db,
  patientId: number,
  tasks: RoutineTaskInput[],
): Promise<RoutineTaskRow[]> {
  return db.tx(async (tx) => {
    await tx.run('DELETE FROM routine_tasks WHERE patient_id = @patientId', { patientId });
    for (const [index, task] of tasks.entries()) {
      await tx.run(
        `INSERT INTO routine_tasks (patient_id, kind, label, target, unit, position)
         VALUES (@patientId, @kind, @label, @target, @unit, @position)`,
        {
          patientId,
          kind: task.kind ?? 'other',
          label: task.label.trim(),
          target: task.target ?? null,
          unit: task.unit ?? null,
          position: index,
        },
      );
    }
    return tx.all<RoutineTaskRow>(
      'SELECT * FROM routine_tasks WHERE patient_id = @patientId ORDER BY position, id',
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
