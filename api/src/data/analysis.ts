import { config } from '../config.js';
import type { Db } from '../db/index.js';
import type { MealItem, Role } from './types.js';

/**
 * Controle de custo da análise por IA: quantas fotos cada conta já mandou
 * hoje. O limite vive em `config.analysis.dailyLimit`.
 */
export async function countAnalysesToday(db: Db, userId: number, date: string): Promise<number> {
  const row = await db.get<{ count: number }>(
    'SELECT count FROM analysis_usage WHERE user_id = @userId AND date = @date',
    { userId, date },
  );
  return row?.count ?? 0;
}

export async function registerAnalysis(db: Db, userId: number, date: string): Promise<number> {
  const row = await db.get<{ count: number }>(
    `INSERT INTO analysis_usage (user_id, date, count) VALUES (@userId, @date, 1)
     ON CONFLICT (user_id, date) DO UPDATE SET count = analysis_usage.count + 1
     RETURNING count`,
    { userId, date },
  );
  return row?.count ?? 0;
}

export async function hasQuotaLeft(db: Db, userId: number, date: string): Promise<boolean> {
  return (await countAnalysesToday(db, userId, date)) < config.analysis.dailyLimit;
}

/**
 * Guarda o que a IA estimou e o que a pessoa corrigiu, lado a lado.
 *
 * É assim que `npm run eval` consegue medir o erro da análise com dados
 * reais do consultório. A imagem NÃO entra aqui — só os números.
 */
export async function recordFeedback(
  db: Db,
  input: {
    patientId: number;
    mealLogId: number | null;
    estimated: MealItem[];
    corrected: MealItem[];
    correctedByRole: Role;
  },
): Promise<void> {
  await db.run(
    `INSERT INTO analysis_feedback
       (patient_id, meal_log_id, estimated_json, corrected_json, corrected_by_role)
     VALUES (@patientId, @mealLogId, @estimated, @corrected, @role)`,
    {
      patientId: input.patientId,
      mealLogId: input.mealLogId,
      estimated: JSON.stringify(input.estimated),
      corrected: JSON.stringify(input.corrected),
      role: input.correctedByRole,
    },
  );
}

export interface FeedbackRow {
  id: number;
  patient_id: number;
  meal_log_id: number | null;
  estimated_json: string;
  corrected_json: string;
  corrected_by_role: Role;
  created_at: string;
}

export async function listFeedback(db: Db, limit = 500): Promise<FeedbackRow[]> {
  return db.all<FeedbackRow>(
    'SELECT * FROM analysis_feedback ORDER BY created_at DESC LIMIT @limit',
    { limit },
  );
}

export async function countFeedback(db: Db, patientId?: number): Promise<number> {
  if (patientId === undefined) {
    const row = await db.get<{ total: number }>(
      'SELECT COUNT(*)::int AS total FROM analysis_feedback',
    );
    return row?.total ?? 0;
  }
  const row = await db.get<{ total: number }>(
    'SELECT COUNT(*)::int AS total FROM analysis_feedback WHERE patient_id = @patientId',
    { patientId },
  );
  return row?.total ?? 0;
}
