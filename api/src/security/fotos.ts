/**
 * De quem é esta foto?
 *
 * A regra de autorização das fotos mora aqui, numa função só, pelo mesmo
 * motivo que `canAccessPatient()` mora numa função só: para ser impossível
 * uma rota implementá-la "quase igual".
 *
 * Antes desta rodada a dona de um arquivo era descoberta por uma consulta
 * solta em `routes/photos.ts` — `SELECT patient_id FROM meal_logs WHERE
 * photo_file = @file LIMIT 1`, sem `ORDER BY` e sem resposta nenhuma para o
 * caso de o arquivo ainda não ter refeição salva. Os dois buracos eram os
 * achados A2 e B2 de `docs/SEGURANCA.md`.
 *
 * Agora a dona é registrada no momento do upload (`photo_uploads`), a
 * consulta é determinística, e **sem dona conhecida ninguém lê**.
 */
import type { Db } from '../db/index.js';
import { isValidPhotoName } from '../lib/photos.js';

/**
 * A paciente dona do arquivo, ou `null` se não houver dona conhecida.
 *
 * `photo_uploads` é a fonte da verdade (quem enviou). `meal_logs` é a rede
 * de segurança para fotos anteriores à migração 2; é lida com `ORDER BY id`
 * para o resultado não depender do plano do Postgres.
 */
export async function donaDaFoto(db: Db, file: string): Promise<number | null> {
  if (!isValidPhotoName(file)) return null;

  const upload = await db.get<{ patient_id: number }>(
    'SELECT patient_id FROM photo_uploads WHERE file = @file',
    { file },
  );
  if (upload) return upload.patient_id;

  const antiga = await db.get<{ patient_id: number }>(
    'SELECT patient_id FROM meal_logs WHERE photo_file = @file ORDER BY id ASC LIMIT 1',
    { file },
  );
  return antiga?.patient_id ?? null;
}

/** Registra o autor do upload. Chamado assim que o arquivo é gravado. */
export async function registrarUploadDeFoto(
  db: Db,
  file: string,
  patientId: number,
): Promise<void> {
  if (!isValidPhotoName(file)) return;
  await db.run(
    `INSERT INTO photo_uploads (file, patient_id) VALUES (@file, @patientId)
     ON CONFLICT (file) DO NOTHING`,
    { file, patientId },
  );
}

/**
 * Este paciente pode usar este arquivo?
 *
 * Vale para ler, para reanalisar e para gravar uma refeição que o
 * referencia. Nome fora do formato é "não" — a validação de formato e a de
 * dona andam juntas de propósito: separadas, uma delas acaba esquecida.
 */
export async function pacientePodeUsarFoto(
  db: Db,
  file: string,
  patientId: number,
): Promise<boolean> {
  if (!isValidPhotoName(file)) return false;
  return (await donaDaFoto(db, file)) === patientId;
}

/**
 * A foto ainda é rascunho? (enviada, mas sem refeição salva que a referencie)
 *
 * Enquanto é rascunho, a foto é só da paciente — nem a nutricionista dela a
 * vê. A relação clínica dá acesso ao diário, não à gaveta de quem ainda não
 * decidiu registrar aquela refeição. Era assim antes desta rodada (a matriz
 * de `docs/SEGURANCA.md` §2.1 registra 404 para a profissional nesse caso) e
 * continua assim: a correção de A2 não podia afrouxar nada de caminho.
 */
export async function fotoEhRascunho(db: Db, file: string): Promise<boolean> {
  const uso = await db.get<{ id: number }>(
    'SELECT id FROM meal_logs WHERE photo_file = @file LIMIT 1',
    { file },
  );
  return uso === undefined;
}

/** O arquivo deixa de ter dona registrada (exclusão da foto ou da refeição). */
export async function esquecerFoto(db: Db, file: string | null): Promise<void> {
  if (!file || !isValidPhotoName(file)) return;
  await db.run('DELETE FROM photo_uploads WHERE file = @file', { file });
}

/**
 * Este arquivo já está preso a uma refeição?
 *
 * Existe por causa do `UNIQUE` em `meal_logs.photo_file` que eu mesmo criei
 * na Rodada 2 (é o que torna o sequestro de foto impossível no banco, e não
 * só na rota). O efeito colateral apareceu no ataque local da Rodada 3:
 * gravar duas refeições com a MESMA foto — o que a própria dona faz sem
 * querer, tocando "salvar" duas vezes — estourava a restrição, e o erro do
 * Postgres caía no tradutor genérico. Resultado: **500** para a paciente, e
 * a linha `Key (photo_file)=(<arquivo>.png)` escrita no log do servidor.
 *
 * O nome do arquivo é o que dá acesso à imagem (§4/A2): ele não pode cair
 * no log. Perguntar antes resolve as duas coisas de uma vez.
 */
export async function fotoJaEmRefeicao(db: Db, file: string): Promise<boolean> {
  return !(await fotoEhRascunho(db, file));
}
