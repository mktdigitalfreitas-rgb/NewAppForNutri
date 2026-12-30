/**
 * Remover um registro de saúde, com prazo para desfazer e um recibo.
 *
 * ---------------------------------------------------------------------------
 * A REGRA, que importa mais do que o código
 * ---------------------------------------------------------------------------
 *
 * **Quem pode remover.** Só o paciente, e só o que ele mesmo registrou
 * (refeição do diário e pesagem). O nutricionista **não** remove registro de
 * paciente: ele corrige itens e gramas (que é outra rota, e fica guardado em
 * `analysis_feedback`) e comenta. Não há no PRD nenhuma regra que lhe dê o
 * poder de apagar o que a pessoa escreveu sobre a própria alimentação, e
 * inventá-lo transformaria o diário num documento que o paciente não controla.
 *
 * **Quem pode desfazer.** Quem removeu, e ninguém mais. O recibo guarda o
 * `actor_user_id` e a rota confere. Como só o paciente remove, hoje isso
 * significa: o próprio paciente, dentro do prazo.
 *
 * **Por quanto tempo.** `JANELA_DE_DESFAZER_HORAS` = 72 h. O aviso na tela
 * dura segundos, mas o erro só costuma aparecer quando a pessoa volta ao
 * diário — tipicamente no dia seguinte. Três dias cobrem o caso de remover
 * numa sexta à noite e perceber na segunda de manhã, que é o buraco de um
 * prazo de 24 h.
 *
 * **O que acontece depois do prazo.** O expurgo apaga a linha e a foto de
 * verdade (`expurgarRemocoesVencidas`), e o recibo fica fechado como
 * `vencido`. É o que faz de "remover" uma remoção, e não um arquivo eterno de
 * dado de saúde que a pessoa pediu para tirar.
 *
 * **O que o recibo diz, e o que ele não diz.** Diz o quê (uma linha: "Almoço"),
 * de que dia, quando saiu e até quando dá para voltar. **Não** diz caloria nem
 * peso: o recibo é lido por quem pode ter os números desligados pelo
 * profissional, e um "removido: 820 kcal" furaria a chave `show_calories`.
 *
 * **O nutricionista é avisado?** Não. Um aviso de "a paciente apagou um
 * registro" vira vigilância, e vigilância é o oposto do que este app faz (PRD
 * §4, bem-estar do paciente). O que ele vê é o diário sem aquele registro —
 * igual a um dia em que a pessoa não registrou.
 */
import type { Db } from '../db/index.js';
import type {
  EntidadeRemovivel,
  MealLogRow,
  RemovalReceiptRow,
  Role,
  WeightLogRow,
} from './types.js';

/**
 * A janela para desfazer. Num lugar só, para o teste poder afirmá-la e para o
 * nutricionista poder pedir outro prazo sem caçar número no meio do código.
 */
export const JANELA_DE_DESFAZER_HORAS = 72;

export interface Recibo {
  id: number;
  /** `refeicao` ou `peso` — o nome que a tela mostra. */
  tipo: 'refeicao' | 'peso';
  /** Uma linha dizendo o que saiu. Sem caloria e sem peso. */
  descricao: string;
  /** O dia DO REGISTRO removido. */
  data: string;
  removidoEm: string;
  podeDesfazerAte: string;
  estado: 'pode_desfazer' | 'desfeito' | 'vencido' | 'substituido';
}

const TIPO_POR_ENTIDADE: Record<EntidadeRemovivel, Recibo['tipo']> = {
  meal_log: 'refeicao',
  weight_log: 'peso',
};

/**
 * O estado do recibo, calculado na leitura.
 *
 * O prazo é conferido pelo RELÓGIO, não por um campo gravado: um recibo
 * aberto cujo prazo passou é "vencido" mesmo que o expurgo ainda não tenha
 * rodado. Sem isso, um agendador atrasado reabriria a janela sozinho.
 */
export function estadoDoRecibo(linha: RemovalReceiptRow, agora = new Date()): Recibo['estado'] {
  if (linha.closed_reason !== null) return linha.closed_reason === 'desfeito' ? 'desfeito' : linha.closed_reason;
  return new Date(linha.undo_until).getTime() > agora.getTime() ? 'pode_desfazer' : 'vencido';
}

export function reciboPublico(linha: RemovalReceiptRow, agora = new Date()): Recibo {
  return {
    id: linha.id,
    tipo: TIPO_POR_ENTIDADE[linha.entity],
    descricao: linha.summary,
    data: linha.entity_date,
    removidoEm: linha.removed_at,
    podeDesfazerAte: linha.undo_until,
    estado: estadoDoRecibo(linha, agora),
  };
}

function prazo(agora: Date): string {
  return new Date(agora.getTime() + JANELA_DE_DESFAZER_HORAS * 3_600_000).toISOString();
}

async function abrirRecibo(
  db: Db,
  entrada: {
    patientId: number;
    actorUserId: number;
    actorRole: Role;
    entity: EntidadeRemovivel;
    entityId: number;
    entityDate: string;
    summary: string;
    agora: Date;
  },
): Promise<RemovalReceiptRow> {
  const linha = await db.get<RemovalReceiptRow>(
    `INSERT INTO removal_receipts
       (patient_id, actor_user_id, actor_role, entity, entity_id, entity_date, summary,
        removed_at, undo_until)
     VALUES (@patientId, @actorUserId, @actorRole, @entity, @entityId, @entityDate, @summary,
             @removedAt, @undoUntil)
     RETURNING *`,
    {
      patientId: entrada.patientId,
      actorUserId: entrada.actorUserId,
      actorRole: entrada.actorRole,
      entity: entrada.entity,
      entityId: entrada.entityId,
      entityDate: entrada.entityDate,
      summary: entrada.summary,
      removedAt: entrada.agora.toISOString(),
      undoUntil: prazo(entrada.agora),
    },
  );
  return linha!;
}

/**
 * Remove uma refeição do diário.
 *
 * A foto NÃO é apagada aqui, de propósito: desfazer precisa dela de volta.
 * Ela sai no expurgo, junto com a linha.
 */
export async function removerRefeicao(
  db: Db,
  entrada: { refeicao: MealLogRow; actorUserId: number; actorRole: Role; agora?: Date },
): Promise<Recibo> {
  const agora = entrada.agora ?? new Date();
  const afetadas = await db.run(
    'UPDATE meal_logs SET deleted_at = @agora WHERE id = @id AND deleted_at IS NULL',
    { id: entrada.refeicao.id, agora: agora.toISOString() },
  );
  // Zero linhas = já estava removida. Dois toques no mesmo botão não geram
  // dois recibos, e o segundo não reabre prazo nenhum.
  if (afetadas === 0) {
    const existente = await reciboAbertoDe(db, 'meal_log', entrada.refeicao.id);
    if (existente) return reciboPublico(existente, agora);
  }

  const linha = await abrirRecibo(db, {
    patientId: entrada.refeicao.patient_id,
    actorUserId: entrada.actorUserId,
    actorRole: entrada.actorRole,
    entity: 'meal_log',
    entityId: entrada.refeicao.id,
    entityDate: entrada.refeicao.date,
    summary: entrada.refeicao.title,
    agora,
  });
  return reciboPublico(linha, agora);
}

export async function removerPeso(
  db: Db,
  entrada: { pesagem: WeightLogRow; actorUserId: number; actorRole: Role; agora?: Date },
): Promise<Recibo> {
  const agora = entrada.agora ?? new Date();
  const afetadas = await db.run(
    'UPDATE weight_logs SET deleted_at = @agora WHERE id = @id AND deleted_at IS NULL',
    { id: entrada.pesagem.id, agora: agora.toISOString() },
  );
  if (afetadas === 0) {
    const existente = await reciboAbertoDe(db, 'weight_log', entrada.pesagem.id);
    if (existente) return reciboPublico(existente, agora);
  }

  const linha = await abrirRecibo(db, {
    patientId: entrada.pesagem.patient_id,
    actorUserId: entrada.actorUserId,
    actorRole: entrada.actorRole,
    entity: 'weight_log',
    entityId: entrada.pesagem.id,
    entityDate: entrada.pesagem.date,
    // Sem o número: o recibo é lido por quem pode ter o peso desligado.
    summary: 'Pesagem',
    agora,
  });
  return reciboPublico(linha, agora);
}

export async function reciboAbertoDe(
  db: Db,
  entity: EntidadeRemovivel,
  entityId: number,
): Promise<RemovalReceiptRow | undefined> {
  return db.get<RemovalReceiptRow>(
    `SELECT * FROM removal_receipts
      WHERE entity = @entity AND entity_id = @entityId AND closed_at IS NULL
      ORDER BY removed_at DESC LIMIT 1`,
    { entity, entityId },
  );
}

export async function acharRecibo(
  db: Db,
  id: number,
): Promise<RemovalReceiptRow | undefined> {
  return db.get<RemovalReceiptRow>('SELECT * FROM removal_receipts WHERE id = @id', { id });
}

/**
 * Os recibos do paciente, do mais novo ao mais velho.
 *
 * Inclui os já fechados: o recibo serve para dizer **o que foi desfeito e
 * quando**, e isso não é informação que deva sumir no instante em que a
 * pessoa toca "desfazer".
 */
export async function listarRecibos(
  db: Db,
  patientId: number,
  limite = 30,
): Promise<RemovalReceiptRow[]> {
  return db.all<RemovalReceiptRow>(
    `SELECT * FROM removal_receipts WHERE patient_id = @patientId
      ORDER BY removed_at DESC, id DESC LIMIT @limite`,
    { patientId, limite },
  );
}

export type ResultadoDoDesfazer =
  | { ok: true; recibo: Recibo }
  | { ok: false; motivo: 'vencido' | 'ja_desfeito' | 'substituido' };

/**
 * Desfaz uma remoção dentro do prazo.
 *
 * A autorização (é o dono? foi ele quem removeu?) é conferida na ROTA, antes
 * de chegar aqui — esta função recebe um recibo já autorizado e cuida do
 * prazo e da idempotência.
 */
export async function desfazerRemocao(
  db: Db,
  linha: RemovalReceiptRow,
  agora = new Date(),
): Promise<ResultadoDoDesfazer> {
  const estado = estadoDoRecibo(linha, agora);
  if (estado === 'desfeito') return { ok: false, motivo: 'ja_desfeito' };
  if (estado === 'substituido') return { ok: false, motivo: 'substituido' };
  if (estado === 'vencido') return { ok: false, motivo: 'vencido' };

  const tabela = linha.entity === 'meal_log' ? 'meal_logs' : 'weight_logs';
  return db.tx(async (tx) => {
    /**
     * O fechamento do recibo vem PRIMEIRO, e condicionado a ele ainda estar
     * aberto: dois toques simultâneos em "desfazer" e só um fecha. O outro
     * recebe `ja_desfeito` em vez de ressuscitar a linha duas vezes.
     */
    const fechou = await tx.run(
      `UPDATE removal_receipts SET closed_at = @agora, closed_reason = 'desfeito'
        WHERE id = @id AND closed_at IS NULL`,
      { id: linha.id, agora: agora.toISOString() },
    );
    if (fechou === 0) return { ok: false, motivo: 'ja_desfeito' };

    const voltou = await tx.run(
      `UPDATE ${tabela} SET deleted_at = NULL WHERE id = @id AND deleted_at IS NOT NULL`,
      { id: linha.entity_id },
    );
    // A linha não existe mais (expurgada): o recibo não pode ficar dizendo
    // "desfeito" quando nada voltou.
    if (voltou === 0) {
      await tx.run(
        `UPDATE removal_receipts SET closed_reason = 'vencido' WHERE id = @id`,
        { id: linha.id },
      );
      return { ok: false, motivo: 'vencido' };
    }

    return {
      ok: true,
      recibo: reciboPublico(
        { ...linha, closed_at: agora.toISOString(), closed_reason: 'desfeito' },
        agora,
      ),
    };
  });
}

/**
 * O registro foi regravado por cima (é o caso do peso do mesmo dia, que tem
 * `UNIQUE (patient_id, date)` e entra por `upsert`).
 *
 * O recibo fecha como `substituido` em vez de ficar aberto: desfazer passaria
 * a "restaurar" uma linha que já não é a que foi removida.
 */
export async function fecharRecibosSubstituidos(
  db: Db,
  entity: EntidadeRemovivel,
  entityId: number,
  agora = new Date(),
): Promise<void> {
  await db.run(
    `UPDATE removal_receipts SET closed_at = @agora, closed_reason = 'substituido'
      WHERE entity = @entity AND entity_id = @entityId AND closed_at IS NULL`,
    { entity, entityId, agora: agora.toISOString() },
  );
}

export interface ResultadoDoExpurgo {
  refeicoes: number;
  pesagens: number;
  /** Fotos que saíram junto com as refeições expurgadas. */
  fotos: string[];
}

/**
 * Apaga de verdade o que passou do prazo.
 *
 * Chamado pelo agendador (`POST /automations/run`). Não é obrigatório para a
 * regra funcionar — o prazo é conferido pelo relógio na leitura —, mas é ele
 * que cumpre a promessa de que remover remove: sem expurgo, dado de saúde que
 * a pessoa pediu para tirar ficaria guardado para sempre.
 *
 * Devolve os nomes das fotos para quem chama apagá-las no armazenamento; esta
 * camada não conhece o destino das fotos.
 */
export async function expurgarRemocoesVencidas(
  db: Db,
  opcoes: { nutritionistId?: number; agora?: Date } = {},
): Promise<ResultadoDoExpurgo> {
  const agora = opcoes.agora ?? new Date();
  /**
   * O recorte por profissional não é zelo de arquitetura: quem dispara o
   * expurgo é `POST /automations/run`, que é de UM consultório. Sem o
   * recorte, o agendador de um apagaria o dado dos pacientes do outro no dia
   * em que houver mais de um consultório — e isso é coisa que não dá para
   * desfazer.
   */
  const vencidos = await db.all<RemovalReceiptRow>(
    `SELECT r.* FROM removal_receipts r
       JOIN patients p ON p.id = r.patient_id
      WHERE r.closed_at IS NULL AND r.undo_until <= @agora
        AND (@nutritionistId::bigint IS NULL OR p.nutritionist_id = @nutritionistId)`,
    { agora: agora.toISOString(), nutritionistId: opcoes.nutritionistId ?? null },
  );

  const fotos: string[] = [];
  let refeicoes = 0;
  let pesagens = 0;

  for (const recibo of vencidos) {
    if (recibo.entity === 'meal_log') {
      const linha = await db.get<{ photo_file: string | null }>(
        'SELECT photo_file FROM meal_logs WHERE id = @id AND deleted_at IS NOT NULL',
        { id: recibo.entity_id },
      );
      if (linha?.photo_file) {
        fotos.push(linha.photo_file);
        /**
         * A foto entra na FILA antes de a linha sair.
         *
         * Apagar a linha e apagar o arquivo são dois sistemas diferentes: o
         * armazenamento pode falhar, e o processo pode ser congelado no meio
         * (é serverless). Sem a fila, o arquivo — uma foto de comida de uma
         * pessoa identificada — ficaria no armazenamento para sempre, sem
         * nenhuma linha apontando para ele, ou seja, sem ninguém que soubesse
         * que ele existe. Enfileirado, o pior caso é apagar com atraso.
         */
        await enfileirarFotoParaApagar(db, linha.photo_file);
      }
      refeicoes += await db.run(
        'DELETE FROM meal_logs WHERE id = @id AND deleted_at IS NOT NULL',
        { id: recibo.entity_id },
      );
    } else {
      pesagens += await db.run(
        'DELETE FROM weight_logs WHERE id = @id AND deleted_at IS NOT NULL',
        { id: recibo.entity_id },
      );
    }
    await db.run(
      `UPDATE removal_receipts SET closed_at = @agora, closed_reason = 'vencido'
        WHERE id = @id AND closed_at IS NULL`,
      { id: recibo.id, agora: agora.toISOString() },
    );
  }

  return { refeicoes, pesagens, fotos };
}

/**
 * Põe o arquivo na fila de exclusão do armazenamento.
 *
 * Idempotente: a mesma foto enfileirada duas vezes é uma linha só.
 */
export async function enfileirarFotoParaApagar(db: Db, file: string): Promise<void> {
  await db.run(
    `INSERT INTO photo_deletions (file) VALUES (@file) ON CONFLICT (file) DO NOTHING`,
    { file },
  );
}

/** As próximas fotos a apagar, da mais antiga para a mais nova. */
export async function fotosNaFilaDeExclusao(db: Db, limite = 20): Promise<string[]> {
  const linhas = await db.all<{ file: string }>(
    'SELECT file FROM photo_deletions ORDER BY attempts ASC, queued_at ASC LIMIT @limite',
    { limite },
  );
  return linhas.map((linha) => linha.file);
}

/** O armazenamento confirmou: a entrada sai da fila. */
export async function fotoApagadaDaFila(db: Db, file: string): Promise<void> {
  await db.run('DELETE FROM photo_deletions WHERE file = @file', { file });
}

/**
 * A tentativa falhou: conta a tentativa e guarda o motivo.
 *
 * A entrada CONTINUA na fila, de propósito — uma foto que não some é um
 * problema que precisa insistir, não desistir. `attempts` ordena a fila para
 * o fim, para que uma foto problemática não impeça as outras de saírem.
 */
export async function falhaAoApagarFoto(db: Db, file: string, erro: string): Promise<void> {
  await db.run(
    `UPDATE photo_deletions SET attempts = attempts + 1, last_error = @erro WHERE file = @file`,
    { file, erro: erro.slice(0, 300) },
  );
}

/** Quantas fotos ainda esperam o armazenamento. */
export async function tamanhoDaFilaDeFotos(db: Db): Promise<number> {
  const linha = await db.get<{ total: number }>('SELECT COUNT(*)::int AS total FROM photo_deletions');
  return Number(linha?.total ?? 0);
}

/**
 * A foto pertence a uma refeição que foi REMOVIDA (e a nenhuma viva)?
 *
 * `GET /photos/:file` usa isto para fechar a porta do profissional assim que
 * a paciente remove o registro: ele viu a foto no feed, mas depois da remoção
 * ela deixa de fazer parte do diário dele. A paciente continua enxergando —
 * é dela, e ela ainda pode desfazer.
 */
export async function fotoDeRefeicaoRemovida(db: Db, file: string): Promise<boolean> {
  const viva = await db.get<{ id: number }>(
    'SELECT id FROM meal_logs WHERE photo_file = @file AND deleted_at IS NULL LIMIT 1',
    { file },
  );
  if (viva) return false;
  const removida = await db.get<{ id: number }>(
    'SELECT id FROM meal_logs WHERE photo_file = @file AND deleted_at IS NOT NULL LIMIT 1',
    { file },
  );
  return removida !== undefined;
}
