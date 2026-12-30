import type { Db } from '../db/index.js';
import { fecharRecibosSubstituidos } from './remocoes.js';
import type {
  MealCommentRow,
  MealItem,
  MealLogRow,
  MealOrigin,
  MeasurementRow,
  Role,
  WeightLogRow,
} from './types.js';

export interface NewMealLog {
  patientId: number;
  date: string;
  time?: string | null;
  dietMealId?: number | null;
  mealSlot?: string | null;
  title: string;
  description?: string | null;
  items?: MealItem[];
  photoFile?: string | null;
  origin?: MealOrigin;
  confidence?: 'high' | 'medium' | 'low' | null;
  hungerBefore?: number | null;
  hungerAfter?: number | null;
  mood?: string | null;
  place?: string | null;
}

/**
 * Soma dos nutrientes dos itens.
 *
 * O total do registro é SEMPRE derivado dos itens, nunca informado solto.
 * Assim corrigir um item na tela de revisão corrige o total sem dois
 * caminhos de verdade.
 */
export function totalsOf(items: MealItem[]): {
  kcal: number;
  protein_g: number;
  carb_g: number;
  fat_g: number;
} {
  const round = (value: number): number => Math.round(value * 10) / 10;
  return {
    kcal: Math.round(items.reduce((sum, item) => sum + (item.kcal || 0), 0)),
    protein_g: round(items.reduce((sum, item) => sum + (item.protein_g || 0), 0)),
    carb_g: round(items.reduce((sum, item) => sum + (item.carb_g || 0), 0)),
    fat_g: round(items.reduce((sum, item) => sum + (item.fat_g || 0), 0)),
  };
}

export async function createMealLog(db: Db, input: NewMealLog): Promise<MealLogRow> {
  const items = input.items ?? [];
  const totals = totalsOf(items);
  const row = await db.get<MealLogRow>(
    `INSERT INTO meal_logs (
       patient_id, date, time, diet_meal_id, meal_slot, title, description,
       kcal, protein_g, carb_g, fat_g, items_json, photo_file, origin, confidence,
       hunger_before, hunger_after, mood, place
     ) VALUES (
       @patientId, @date, @time, @dietMealId, @mealSlot, @title, @description,
       @kcal, @protein, @carb, @fat, @itemsJson, @photoFile, @origin, @confidence,
       @hungerBefore, @hungerAfter, @mood, @place
     ) RETURNING *`,
    {
      patientId: input.patientId,
      date: input.date,
      time: input.time ?? null,
      dietMealId: input.dietMealId ?? null,
      mealSlot: input.mealSlot ?? null,
      title: input.title.trim(),
      description: input.description ?? null,
      kcal: totals.kcal,
      protein: totals.protein_g,
      carb: totals.carb_g,
      fat: totals.fat_g,
      itemsJson: JSON.stringify(items),
      photoFile: input.photoFile ?? null,
      origin: input.origin ?? 'manual',
      confidence: input.confidence ?? null,
      hungerBefore: input.hungerBefore ?? null,
      hungerAfter: input.hungerAfter ?? null,
      mood: input.mood ?? null,
      place: input.place ?? null,
    },
  );
  return row!;
}

/**
 * A refeição VIVA. O que foi removido não é encontrado por aqui — nem para
 * comentar, nem para editar, nem para remover de novo (migração 11).
 */
export async function findMealLog(db: Db, id: number): Promise<MealLogRow | undefined> {
  return db.get<MealLogRow>(
    'SELECT * FROM meal_logs WHERE id = @id AND deleted_at IS NULL',
    { id },
  );
}

export async function listMealLogs(
  db: Db,
  patientId: number,
  from: string,
  to: string,
): Promise<MealLogRow[]> {
  return db.all<MealLogRow>(
    `SELECT * FROM meal_logs
     WHERE patient_id = @patientId AND date BETWEEN @from AND @to
       AND deleted_at IS NULL
     ORDER BY date, COALESCE(time, '99:99'), id`,
    { patientId, from, to },
  );
}

export async function updateMealLog(
  db: Db,
  id: number,
  input: {
    title?: string;
    description?: string | null;
    items?: MealItem[];
    dietMealId?: number | null;
    time?: string | null;
    hungerBefore?: number | null;
    hungerAfter?: number | null;
    mood?: string | null;
    place?: string | null;
  },
): Promise<MealLogRow | undefined> {
  const sets: string[] = [];
  const params: Record<string, unknown> = { id };

  if (input.title !== undefined) {
    sets.push('title = @title');
    params.title = input.title.trim();
  }
  if (input.description !== undefined) {
    sets.push('description = @description');
    params.description = input.description;
  }
  if (input.dietMealId !== undefined) {
    sets.push('diet_meal_id = @dietMealId');
    params.dietMealId = input.dietMealId;
  }
  if (input.time !== undefined) {
    sets.push('time = @time');
    params.time = input.time;
  }
  for (const [key, column] of [
    ['hungerBefore', 'hunger_before'],
    ['hungerAfter', 'hunger_after'],
    ['mood', 'mood'],
    ['place', 'place'],
  ] as const) {
    if (input[key] !== undefined) {
      sets.push(`${column} = @${key}`);
      params[key] = input[key];
    }
  }
  if (input.items !== undefined) {
    const totals = totalsOf(input.items);
    sets.push(
      'items_json = @itemsJson',
      'kcal = @kcal',
      'protein_g = @protein',
      'carb_g = @carb',
      'fat_g = @fat',
    );
    params.itemsJson = JSON.stringify(input.items);
    params.kcal = totals.kcal;
    params.protein = totals.protein_g;
    params.carb = totals.carb_g;
    params.fat = totals.fat_g;
  }

  if (sets.length === 0) return findMealLog(db, id);
  return db.get<MealLogRow>(
    `UPDATE meal_logs SET ${sets.join(', ')} WHERE id = @id AND deleted_at IS NULL RETURNING *`,
    params,
  );
}

/** Total do dia, em uma consulta. Usado pela aderência e pela tela "Hoje". */
export async function dayTotals(
  db: Db,
  patientId: number,
  date: string,
): Promise<{ kcal: number; protein_g: number; carb_g: number; fat_g: number; meals: number }> {
  const row = await db.get<{
    kcal: number;
    protein_g: number;
    carb_g: number;
    fat_g: number;
    meals: number;
  }>(
    `SELECT COALESCE(SUM(kcal), 0)::float8      AS kcal,
            COALESCE(SUM(protein_g), 0)::float8 AS protein_g,
            COALESCE(SUM(carb_g), 0)::float8    AS carb_g,
            COALESCE(SUM(fat_g), 0)::float8     AS fat_g,
            COUNT(*)::int                       AS meals
     FROM meal_logs WHERE patient_id = @patientId AND date = @date
       AND deleted_at IS NULL`,
    { patientId, date },
  );
  return row ?? { kcal: 0, protein_g: 0, carb_g: 0, fat_g: 0, meals: 0 };
}

// ---------------------------------------------------------------------------
// Peso e medidas

/**
 * Grava o peso do dia (um por data, `UNIQUE (patient_id, date)`).
 *
 * `deleted_at = NULL` no conflito não é detalhe: sem isso, registrar o peso de
 * novo num dia cujo peso foi REMOVIDO atualizaria a linha removida e o número
 * novo nasceria invisível. Como a linha removida volta por cima, o recibo
 * daquela remoção deixa de poder ser desfeito e fecha como `substituido` — um
 * "desfazer" que restaurasse o valor antigo por cima do novo seria pior do que
 * não ter desfazer nenhum.
 */
export async function upsertWeight(
  db: Db,
  input: { patientId: number; date: string; weightKg: number },
): Promise<WeightLogRow> {
  const anterior = await db.get<{ id: number }>(
    `SELECT id FROM weight_logs
      WHERE patient_id = @patientId AND date = @date AND deleted_at IS NOT NULL`,
    { patientId: input.patientId, date: input.date },
  );
  const row = await db.get<WeightLogRow>(
    `INSERT INTO weight_logs (patient_id, date, weight_kg)
     VALUES (@patientId, @date, @weightKg)
     ON CONFLICT (patient_id, date) DO UPDATE SET weight_kg = excluded.weight_kg,
                                                 deleted_at = NULL
     RETURNING *`,
    input,
  );
  if (anterior) await fecharRecibosSubstituidos(db, 'weight_log', anterior.id);
  return row!;
}

export async function listWeights(
  db: Db,
  patientId: number,
  from?: string,
  to?: string,
): Promise<WeightLogRow[]> {
  if (from && to) {
    return db.all<WeightLogRow>(
      `SELECT * FROM weight_logs
       WHERE patient_id = @patientId AND date BETWEEN @from AND @to
         AND deleted_at IS NULL
       ORDER BY date`,
      { patientId, from, to },
    );
  }
  return db.all<WeightLogRow>(
    `SELECT * FROM weight_logs WHERE patient_id = @patientId AND deleted_at IS NULL
     ORDER BY date`,
    { patientId },
  );
}

export async function lastWeight(db: Db, patientId: number): Promise<WeightLogRow | undefined> {
  return db.get<WeightLogRow>(
    `SELECT * FROM weight_logs WHERE patient_id = @patientId AND deleted_at IS NULL
     ORDER BY date DESC LIMIT 1`,
    { patientId },
  );
}

/**
 * O último peso de VÁRIOS pacientes, numa consulta só.
 *
 * `DISTINCT ON` é do Postgres e resolve "a linha mais recente de cada grupo"
 * sem subconsulta por paciente — os dois motores deste projeto são Postgres
 * (Supabase e PGlite), então vale nos dois.
 */
export async function lastWeightMany(
  db: Db,
  patientIds: number[],
): Promise<Map<number, WeightLogRow>> {
  const ids = [...new Set(patientIds)];
  const resultado = new Map<number, WeightLogRow>();
  if (ids.length === 0) return resultado;

  const rows = await db.all<WeightLogRow>(
    `SELECT DISTINCT ON (patient_id) * FROM weight_logs
     WHERE patient_id = ANY(@ids) AND deleted_at IS NULL
     ORDER BY patient_id, date DESC`,
    { ids },
  );
  for (const row of rows) resultado.set(Number(row.patient_id), row);
  return resultado;
}

export async function upsertMeasurement(
  db: Db,
  input: {
    patientId: number;
    date: string;
    waistCm?: number | null;
    hipCm?: number | null;
    armCm?: number | null;
    thighCm?: number | null;
    chestCm?: number | null;
    bodyFatPct?: number | null;
    notes?: string | null;
  },
): Promise<MeasurementRow> {
  const row = await db.get<MeasurementRow>(
    `INSERT INTO measurements
       (patient_id, date, waist_cm, hip_cm, arm_cm, thigh_cm, chest_cm, body_fat_pct, notes)
     VALUES (@patientId, @date, @waistCm, @hipCm, @armCm, @thighCm, @chestCm, @bodyFatPct, @notes)
     ON CONFLICT (patient_id, date) DO UPDATE SET
       waist_cm = excluded.waist_cm, hip_cm = excluded.hip_cm, arm_cm = excluded.arm_cm,
       thigh_cm = excluded.thigh_cm, chest_cm = excluded.chest_cm,
       body_fat_pct = excluded.body_fat_pct, notes = excluded.notes
     RETURNING *`,
    {
      patientId: input.patientId,
      date: input.date,
      waistCm: input.waistCm ?? null,
      hipCm: input.hipCm ?? null,
      armCm: input.armCm ?? null,
      thighCm: input.thighCm ?? null,
      chestCm: input.chestCm ?? null,
      bodyFatPct: input.bodyFatPct ?? null,
      notes: input.notes ?? null,
    },
  );
  return row!;
}

export async function listMeasurements(db: Db, patientId: number): Promise<MeasurementRow[]> {
  return db.all<MeasurementRow>(
    'SELECT * FROM measurements WHERE patient_id = @patientId ORDER BY date',
    { patientId },
  );
}

// ---------------------------------------------------------------------------
// Comentários na refeição

export async function createMealComment(
  db: Db,
  input: {
    mealLogId: number;
    authorUserId: number | null;
    authorRole: Role;
    body?: string | null;
    emoji?: string | null;
  },
): Promise<MealCommentRow> {
  const row = await db.get<MealCommentRow>(
    `INSERT INTO meal_comments (meal_log_id, author_user_id, author_role, body, emoji)
     VALUES (@mealLogId, @authorUserId, @authorRole, @body, @emoji)
     RETURNING *`,
    {
      mealLogId: input.mealLogId,
      authorUserId: input.authorUserId,
      authorRole: input.authorRole,
      body: input.body ?? null,
      emoji: input.emoji ?? null,
    },
  );
  return row!;
}

export async function findMealComment(db: Db, id: number): Promise<MealCommentRow | null> {
  return (
    (await db.get<MealCommentRow>('SELECT * FROM meal_comments WHERE id = @id', { id })) ?? null
  );
}

/**
 * Apaga um comentário. É o "desfazer" da reação em um toque (spec 07).
 *
 * Quem pode apagar NÃO se decide aqui: a rota confere dono da ficha, dono da
 * refeição, autoria do comentário e a janela de tempo antes de chamar. Esta
 * função recebe um id já autorizado.
 */
export async function deleteMealComment(db: Db, id: number): Promise<void> {
  await db.run('DELETE FROM meal_comments WHERE id = @id', { id });
}

export async function listMealComments(db: Db, mealLogId: number): Promise<MealCommentRow[]> {
  return db.all<MealCommentRow>(
    'SELECT * FROM meal_comments WHERE meal_log_id = @mealLogId ORDER BY created_at, id',
    { mealLogId },
  );
}

/**
 * Comentários de várias refeições de uma vez.
 *
 * O diário mostra os comentários junto de cada refeição; buscar um por um
 * seria N+1 numa tela que já lista 30 dias.
 */
export async function commentsForMeals(
  db: Db,
  mealLogIds: number[],
): Promise<Map<number, MealCommentRow[]>> {
  const out = new Map<number, MealCommentRow[]>();
  if (mealLogIds.length === 0) return out;
  const rows = await db.all<MealCommentRow>(
    `SELECT * FROM meal_comments WHERE meal_log_id = ANY(@ids) ORDER BY created_at, id`,
    { ids: mealLogIds },
  );
  for (const row of rows) {
    const list = out.get(row.meal_log_id) ?? [];
    list.push(row);
    out.set(row.meal_log_id, list);
  }
  return out;
}
