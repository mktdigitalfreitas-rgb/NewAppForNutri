import type { Db } from '../db/index.js';

export type FeedKind = 'meal' | 'weight' | 'message' | 'routine' | 'meal_check';

export interface FeedItem {
  kind: FeedKind;
  createdAt: string;
  patientId: number;
  patientName: string;
  /** id do objeto de origem (meal_log, weight_log, message...). */
  refId: number;
  title: string;
  detail: string | null;
  photoFile: string | null;
  kcal: number | null;
  /** Já comentado pelo nutricionista? Destaca o que ainda falta responder. */
  hasComment: number;
  /**
   * O último comentário do PRÓPRIO nutricionista nesta refeição, quando
   * existe. É o que permite ao feed mostrar o emoji já enviado e oferecer o
   * desfazer sem uma segunda chamada por item (spec 07).
   */
  commentId: number | null;
  commentEmoji: string | null;
}

/**
 * Feed de atividade do nutricionista: linha do tempo com o que acabou de
 * acontecer em TODOS os seus pacientes (PRD 2.2).
 *
 * Uma consulta só, com UNION ALL, para não fazer N+1 por paciente.
 *
 * Os apelidos em camelCase vão entre aspas de propósito: sem elas o Postgres
 * rebaixa o nome para minúsculas e o campo chegaria como `createdat`.
 */
export async function activityFeed(
  db: Db,
  nutritionistId: number,
  limit = 60,
): Promise<FeedItem[]> {
  return db.all<FeedItem>(
    `SELECT * FROM (
       SELECT 'meal' AS kind,
              m.created_at  AS "createdAt",
              p.id          AS "patientId",
              u.name        AS "patientName",
              m.id          AS "refId",
              m.title       AS title,
              m.description AS detail,
              m.photo_file  AS "photoFile",
              m.kcal        AS kcal,
              (SELECT COUNT(*)::int FROM meal_comments c
                WHERE c.meal_log_id = m.id AND c.author_role = 'nutritionist') AS "hasComment",
              (SELECT c.id FROM meal_comments c
                WHERE c.meal_log_id = m.id AND c.author_user_id = @nutritionistId
                ORDER BY c.created_at DESC, c.id DESC LIMIT 1) AS "commentId",
              (SELECT c.emoji FROM meal_comments c
                WHERE c.meal_log_id = m.id AND c.author_user_id = @nutritionistId
                ORDER BY c.created_at DESC, c.id DESC LIMIT 1) AS "commentEmoji"
       FROM meal_logs m
       JOIN patients p ON p.id = m.patient_id
       JOIN users u ON u.id = p.user_id
       WHERE p.nutritionist_id = @nutritionistId AND m.deleted_at IS NULL

       UNION ALL
       SELECT 'weight', w.created_at, p.id, u.name, w.id,
              'Novo peso registrado', CAST(w.weight_kg AS text) || ' kg',
              NULL::text, NULL::float8, 0, NULL::int, NULL::text
       FROM weight_logs w
       JOIN patients p ON p.id = w.patient_id
       JOIN users u ON u.id = p.user_id
       WHERE p.nutritionist_id = @nutritionistId AND w.deleted_at IS NULL

       UNION ALL
       SELECT 'message', msg.created_at, p.id, u.name, msg.id,
              'Nova mensagem', msg.body,
              NULL::text, NULL::float8, 0, NULL::int, NULL::text
       FROM messages msg
       JOIN patients p ON p.id = msg.patient_id
       JOIN users u ON u.id = p.user_id
       WHERE p.nutritionist_id = @nutritionistId AND msg.sender_role = 'patient'

       UNION ALL
       SELECT 'meal_check', mc.created_at, p.id, u.name, mc.id,
              'Marcou refeição como feita', dm.name,
              NULL::text, NULL::float8, 0, NULL::int, NULL::text
       FROM meal_checks mc
       JOIN patients p ON p.id = mc.patient_id
       JOIN users u ON u.id = p.user_id
       JOIN diet_meals dm ON dm.id = mc.diet_meal_id
       WHERE p.nutritionist_id = @nutritionistId

       UNION ALL
       SELECT 'routine', rc.created_at, p.id, u.name, rc.id,
              'Cumpriu tarefa da rotina', rt.label,
              NULL::text, NULL::float8, 0, NULL::int, NULL::text
       FROM routine_checks rc
       JOIN patients p ON p.id = rc.patient_id
       JOIN users u ON u.id = p.user_id
       JOIN routine_tasks rt ON rt.id = rc.task_id
       WHERE p.nutritionist_id = @nutritionistId AND rc.done = 1
     ) AS feed
     ORDER BY "createdAt" DESC, "refId" DESC
     LIMIT @limit`,
    { nutritionistId, limit },
  );
}
