import type { Db } from '../db/index.js';
import type { MessageRow } from './types.js';

/**
 * Respostas prontas que todo nutricionista ganha ao criar a conta. São um
 * ponto de partida editável, não um padrão imposto — o PRD pede que o
 * profissional possa trocar as dele.
 */
export const DEFAULT_QUICK_REPLIES = [
  'Muito bem! Continue assim.',
  'Esse prato ficou equilibrado.',
  'Tente incluir uma fonte de proteína aqui.',
  'Aumente um pouco a porção de salada.',
  'Vamos conversar sobre isso na próxima consulta.',
  'Lembre-se de beber água ao longo do dia.',
] as const;

export async function createMessage(
  db: Db,
  input: {
    patientId: number;
    senderRole: 'nutritionist' | 'patient';
    senderUserId: number;
    body: string;
  },
): Promise<MessageRow> {
  const row = await db.get<MessageRow>(
    `INSERT INTO messages (patient_id, sender_role, sender_user_id, body)
     VALUES (@patientId, @senderRole, @senderUserId, @body)
     RETURNING *`,
    { ...input, body: input.body.trim() },
  );
  return row!;
}

/**
 * Mensagem do sistema. Marcada com `automatic = 1` para a tela não dar a
 * entender que o profissional escreveu aquilo.
 */
export async function createSystemMessage(
  db: Db,
  patientId: number,
  body: string,
): Promise<MessageRow> {
  const row = await db.get<MessageRow>(
    `INSERT INTO messages (patient_id, sender_role, sender_user_id, body, automatic)
     VALUES (@patientId, 'system', NULL, @body, 1)
     RETURNING *`,
    { patientId, body },
  );
  return row!;
}

export async function listMessages(
  db: Db,
  patientId: number,
  limit = 200,
): Promise<MessageRow[]> {
  return db.all<MessageRow>(
    `SELECT * FROM messages WHERE patient_id = @patientId
     ORDER BY created_at DESC, id DESC LIMIT @limit`,
    { patientId, limit },
  );
}

/**
 * Marca como lidas as mensagens que o OUTRO lado mandou.
 *
 * Quem lê não marca as próprias mensagens: o contador de não lidas do
 * nutricionista conta o que o paciente mandou, e vice-versa.
 */
export async function markMessagesRead(
  db: Db,
  patientId: number,
  readerRole: 'nutritionist' | 'patient',
): Promise<number> {
  const otherRole = readerRole === 'nutritionist' ? 'patient' : 'nutritionist';
  return db.run(
    `UPDATE messages SET read_at = now()
     WHERE patient_id = @patientId AND read_at IS NULL
       AND sender_role IN (@otherRole, 'system')`,
    { patientId, otherRole },
  );
}

export async function countUnread(
  db: Db,
  patientId: number,
  readerRole: 'nutritionist' | 'patient',
): Promise<number> {
  const otherRole = readerRole === 'nutritionist' ? 'patient' : 'nutritionist';
  const row = await db.get<{ total: number }>(
    `SELECT COUNT(*)::int AS total FROM messages
     WHERE patient_id = @patientId AND read_at IS NULL
       AND sender_role IN (@otherRole, 'system')`,
    { patientId, otherRole },
  );
  return row?.total ?? 0;
}

// ---------------------------------------------------------------------------
// Respostas prontas

export interface QuickReplyRow {
  id: number;
  nutritionist_id: number;
  body: string;
  position: number;
}

export async function ensureQuickReplies(
  db: Db,
  nutritionistId: number,
): Promise<QuickReplyRow[]> {
  const existing = await db.all<QuickReplyRow>(
    'SELECT * FROM quick_replies WHERE nutritionist_id = @nutritionistId ORDER BY position, id',
    { nutritionistId },
  );
  if (existing.length > 0) return existing;

  for (const [index, body] of DEFAULT_QUICK_REPLIES.entries()) {
    await db.run(
      `INSERT INTO quick_replies (nutritionist_id, body, position)
       VALUES (@nutritionistId, @body, @position)`,
      { nutritionistId, body, position: index },
    );
  }
  return db.all<QuickReplyRow>(
    'SELECT * FROM quick_replies WHERE nutritionist_id = @nutritionistId ORDER BY position, id',
    { nutritionistId },
  );
}

export async function replaceQuickReplies(
  db: Db,
  nutritionistId: number,
  bodies: string[],
): Promise<QuickReplyRow[]> {
  return db.tx(async (tx) => {
    await tx.run('DELETE FROM quick_replies WHERE nutritionist_id = @nutritionistId', {
      nutritionistId,
    });
    for (const [index, body] of bodies.entries()) {
      await tx.run(
        `INSERT INTO quick_replies (nutritionist_id, body, position)
         VALUES (@nutritionistId, @body, @position)`,
        { nutritionistId, body: body.trim(), position: index },
      );
    }
    return tx.all<QuickReplyRow>(
      'SELECT * FROM quick_replies WHERE nutritionist_id = @nutritionistId ORDER BY position, id',
      { nutritionistId },
    );
  });
}
