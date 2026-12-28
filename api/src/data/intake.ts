import type { Db } from '../db/index.js';

/**
 * Camada de dados da triagem do primeiro acesso (spec 10).
 *
 * Guarda e lê a RESPOSTA, e nada além dela. Não existe função que calcule
 * escore, faixa ou nível aqui — nem deve existir: o critério de aceite 6 da
 * spec é que o banco não tenha nenhuma coluna de risco, e este arquivo é o
 * único caminho até a tabela.
 */

export interface IntakeAnswerRow {
  id: number;
  patient_id: number;
  question_code: string;
  answer_code: string;
  created_at: string;
}

export async function listIntakeAnswers(db: Db, patientId: number): Promise<IntakeAnswerRow[]> {
  return db.all<IntakeAnswerRow>(
    'SELECT * FROM intake_answers WHERE patient_id = @patientId ORDER BY id',
    { patientId },
  );
}

/**
 * Grava as respostas. Responder de novo a mesma pergunta substitui — a
 * triagem é feita uma vez, e uma correção não pode criar duas verdades.
 */
export async function saveIntakeAnswers(
  db: Db,
  patientId: number,
  respostas: { questionCode: string; answerCode: string }[],
): Promise<void> {
  for (const resposta of respostas) {
    await db.run(
      `INSERT INTO intake_answers (patient_id, question_code, answer_code)
       VALUES (@patientId, @questionCode, @answerCode)
       ON CONFLICT (patient_id, question_code)
       DO UPDATE SET answer_code = EXCLUDED.answer_code, created_at = now()`,
      { patientId, questionCode: resposta.questionCode, answerCode: resposta.answerCode },
    );
  }
}

/**
 * O paciente apaga as próprias respostas (direito da spec e da LGPD).
 *
 * Apagar NÃO reverte as chaves que o nutricionista já configurou: a decisão
 * clínica dele não é consequência automática de um dado que o titular
 * retirou, e desfazê-la por conta própria seria mexer na conduta de outra
 * pessoa.
 */
export async function deleteIntakeAnswers(db: Db, patientId: number): Promise<number> {
  return db.run('DELETE FROM intake_answers WHERE patient_id = @patientId', { patientId });
}
