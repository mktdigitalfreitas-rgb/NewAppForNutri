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
 * Os papéis cujas mensagens contam como "não lidas" para quem está lendo.
 *
 * A paciente conta o que a nutricionista mandou **e** o que o sistema mandou:
 * o aviso de plano novo e o resumo da semana são para ela ler.
 *
 * A nutricionista conta só o que a paciente mandou. Mensagem automática
 * disparada pelo consultório dela não é recado para ela — fazer o sistema
 * cobrar a atenção dela pelo que ele mesmo escreveu encheria a lista de
 * pacientes de pendência falsa, e em pouco tempo ela pararia de olhar o
 * contador que importa.
 */
function papeisQueContam(readerRole: 'nutritionist' | 'patient'): string[] {
  return readerRole === 'nutritionist' ? ['patient'] : ['nutritionist', 'system'];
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
  const papeis = papeisQueContam(readerRole);
  return db.run(
    `UPDATE messages SET read_at = now()
     WHERE patient_id = @patientId AND read_at IS NULL
       AND sender_role = ANY(@papeis)`,
    { patientId, papeis },
  );
}

export async function countUnread(
  db: Db,
  patientId: number,
  readerRole: 'nutritionist' | 'patient',
): Promise<number> {
  const papeis = papeisQueContam(readerRole);
  const row = await db.get<{ total: number }>(
    `SELECT COUNT(*)::int AS total FROM messages
     WHERE patient_id = @patientId AND read_at IS NULL
       AND sender_role = ANY(@papeis)`,
    { patientId, papeis },
  );
  return row?.total ?? 0;
}

/** Não lidas de VÁRIOS pacientes, numa consulta só (lista do profissional). */
export async function countUnreadMany(
  db: Db,
  patientIds: number[],
  readerRole: 'nutritionist' | 'patient',
): Promise<Map<number, number>> {
  const ids = [...new Set(patientIds)];
  const resultado = new Map<number, number>(ids.map((id) => [id, 0]));
  if (ids.length === 0) return resultado;

  const papeis = papeisQueContam(readerRole);
  const rows = await db.all<{ patient_id: number; total: number }>(
    `SELECT patient_id, COUNT(*)::int AS total FROM messages
     WHERE patient_id = ANY(@ids) AND read_at IS NULL
       AND sender_role = ANY(@papeis)
     GROUP BY patient_id`,
    { ids, papeis },
  );
  for (const row of rows) resultado.set(Number(row.patient_id), Number(row.total));
  return resultado;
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
