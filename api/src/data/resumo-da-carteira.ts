/**
 * Resumo semanal da carteira: o que o banco sabe (spec 08).
 *
 * Nada aqui é do paciente: o resumo é do profissional, nenhuma rota de
 * paciente o expõe, e o paciente não aparece em lista nenhuma com nota ou
 * posição. O que se guarda é o resumo pronto (`payload_json`), para a segunda
 * de daqui a quatro semanas ainda poder ser aberta.
 */
import {
  montarResumoDaCarteira,
  type FatosDoPaciente,
  type ResumoDaCarteira,
} from '../automations/resumo-da-carteira.js';
import type { Db } from '../db/index.js';
import { addDays, daysBetween, todayUtc } from '../lib/dates.js';
import { lastActivityDateMany, weekSummaryMany } from './adherence.js';
import { listPatientsOf } from './patients.js';

export interface DigestRow {
  id: number;
  nutritionist_id: number;
  week_start: string;
  payload_json: string;
  created_at: string;
}

/** A segunda-feira da semana que contém `data`. */
export function segundaDaSemana(data: string): string {
  const [ano = 0, mes = 1, dia = 1] = data.split('-').map(Number);
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  const deslocamento = (d.getUTCDay() + 6) % 7;
  return addDays(data, -deslocamento);
}

/**
 * Junta os fatos da semana e monta o resumo. Leitura pura do banco: não
 * grava nada.
 */
export async function calcularResumoDaCarteira(
  db: Db,
  nutritionistId: number,
  semanaComecaEm: string,
): Promise<ResumoDaCarteira> {
  const fim = addDays(semanaComecaEm, 6);
  /**
   * A data de referência para "há quantos dias" é o fim da semana — exceto
   * quando a semana ainda não fechou: aí é hoje. Sem esse cuidado, abrir o
   * resumo na quarta-feira dizia que todo mundo estava "4 dias sem registro",
   * contando dias que ainda não aconteceram.
   */
  const hoje = todayUtc();
  const referencia = fim > hoje ? hoje : fim;
  const pacientes = (await listPatientsOf(db, nutritionistId)).filter(
    (p) => p.status === 'active',
  );

  if (pacientes.length === 0) {
    return montarResumoDaCarteira({
      weekStart: semanaComecaEm,
      weekEnd: fim,
      pacientes: [],
      photoAnalyses: 0,
      firstWeek: true,
    });
  }

  const ids = pacientes.map((p) => p.id);
  const [registros, retornos, ultimoRetorno, soEmoji, analises, ultimaAtividade, semanaAtual, semanaAnterior] =
    await Promise.all([
      registrosPorPaciente(db, ids, semanaComecaEm, fim),
      retornosPorPaciente(db, ids, semanaComecaEm, fim),
      ultimoRetornoPorPaciente(db, ids),
      soEmojiPorPaciente(db, ids, addDays(semanaComecaEm, -14), fim),
      analisesDeFoto(db, pacientes.map((p) => p.user_id), semanaComecaEm, fim),
      lastActivityDateMany(db, ids),
      weekSummaryMany(db, pacientes.map((p) => ({ id: p.id, kcalGoal: p.kcal_goal })), fim),
      weekSummaryMany(db, pacientes.map((p) => ({ id: p.id, kcalGoal: p.kcal_goal })), addDays(fim, -7)),
    ]);

  const fatos: FatosDoPaciente[] = pacientes.map((paciente) => {
    const ultima = ultimaAtividade.get(paciente.id) ?? null;
    const retorno = ultimoRetorno.get(paciente.id) ?? null;
    return {
      patientId: paciente.id,
      name: paciente.name,
      diasSemRegistro: ultima === null ? null : Math.max(0, daysBetween(ultima, referencia)),
      diasSemRetornoSeu:
        retorno === null ? null : Math.max(0, daysBetween(retorno, referencia)),
      registrosNaSemana: registros.get(paciente.id) ?? 0,
      retornosNaSemana: retornos.get(paciente.id) ?? 0,
      soEmoji: soEmoji.get(paciente.id) ?? false,
      aderenciaDaSemana: semanaAtual.get(paciente.id)?.state ?? null,
      aderenciaAnterior: semanaAnterior.get(paciente.id)?.state ?? null,
    };
  });

  // "Primeira semana" é a carteira sem nenhum registro anterior ao período:
  // aí a tela mostra só os números, sem inventar problema nenhum.
  const antes = await db.get<{ total: string | number }>(
    `SELECT COUNT(*) AS total FROM meal_logs
      WHERE patient_id = ANY(@ids) AND date < @inicio AND deleted_at IS NULL`,
    { ids, inicio: semanaComecaEm },
  );

  return montarResumoDaCarteira({
    weekStart: semanaComecaEm,
    weekEnd: fim,
    pacientes: fatos,
    photoAnalyses: analises,
    firstWeek: Number(antes?.total ?? 0) === 0,
  });
}

async function registrosPorPaciente(
  db: Db,
  ids: number[],
  de: string,
  ate: string,
): Promise<Map<number, number>> {
  const linhas = await db.all<{ patient_id: number; total: string | number }>(
    `SELECT patient_id, COUNT(*) AS total FROM (
       SELECT patient_id, date FROM meal_logs      WHERE patient_id = ANY(@ids) AND date BETWEEN @de AND @ate AND deleted_at IS NULL
       UNION ALL SELECT patient_id, date FROM meal_checks    WHERE patient_id = ANY(@ids) AND date BETWEEN @de AND @ate
       UNION ALL SELECT patient_id, date FROM weight_logs    WHERE patient_id = ANY(@ids) AND date BETWEEN @de AND @ate AND deleted_at IS NULL
       UNION ALL SELECT patient_id, date FROM routine_checks WHERE patient_id = ANY(@ids) AND date BETWEEN @de AND @ate AND done = 1
     ) AS tudo GROUP BY patient_id`,
    { ids, de, ate },
  );
  return new Map(linhas.map((l) => [Number(l.patient_id), Number(l.total)]));
}

/** Retornos DO PROFISSIONAL na semana: comentários e mensagens dele. */
async function retornosPorPaciente(
  db: Db,
  ids: number[],
  de: string,
  ate: string,
): Promise<Map<number, number>> {
  const linhas = await db.all<{ patient_id: number; total: string | number }>(
    `SELECT patient_id, COUNT(*) AS total FROM (
       SELECT m.patient_id AS patient_id
         FROM meal_comments c JOIN meal_logs m ON m.id = c.meal_log_id AND m.deleted_at IS NULL
        WHERE m.patient_id = ANY(@ids) AND c.author_role = 'nutritionist'
          AND c.created_at >= @de::date AND c.created_at < (@ate::date + 1)
       UNION ALL
       SELECT patient_id FROM messages
        WHERE patient_id = ANY(@ids) AND sender_role = 'nutritionist' AND automatic = 0
          AND created_at >= @de::date AND created_at < (@ate::date + 1)
     ) AS tudo GROUP BY patient_id`,
    { ids, de, ate },
  );
  return new Map(linhas.map((l) => [Number(l.patient_id), Number(l.total)]));
}

async function ultimoRetornoPorPaciente(
  db: Db,
  ids: number[],
): Promise<Map<number, string | null>> {
  const linhas = await db.all<{ patient_id: number; dia: string | null }>(
    `SELECT patient_id, MAX(dia) AS dia FROM (
       SELECT m.patient_id AS patient_id, to_char(c.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS dia
         FROM meal_comments c JOIN meal_logs m ON m.id = c.meal_log_id AND m.deleted_at IS NULL
        WHERE m.patient_id = ANY(@ids) AND c.author_role = 'nutritionist'
       UNION ALL
       SELECT patient_id, to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') FROM messages
        WHERE patient_id = ANY(@ids) AND sender_role = 'nutritionist' AND automatic = 0
     ) AS tudo GROUP BY patient_id`,
    { ids },
  );
  return new Map(linhas.map((l) => [Number(l.patient_id), l.dia ?? null]));
}

/**
 * Quem, nas últimas semanas, SÓ recebeu emoji.
 *
 * É o risco que a spec 07 criou ao tornar a reação barata: reagir virar o
 * substituto do retorno de verdade. O resumo o traz à tona sem culpar
 * ninguém — é um lembrete, não uma acusação.
 */
async function soEmojiPorPaciente(
  db: Db,
  ids: number[],
  de: string,
  ate: string,
): Promise<Map<number, boolean>> {
  const linhas = await db.all<{
    patient_id: number;
    com_texto: string | number;
    com_emoji: string | number;
  }>(
    `SELECT m.patient_id AS patient_id,
            COUNT(*) FILTER (WHERE c.body IS NOT NULL AND length(trim(c.body)) > 0) AS com_texto,
            COUNT(*) FILTER (WHERE c.emoji IS NOT NULL) AS com_emoji
       FROM meal_comments c JOIN meal_logs m ON m.id = c.meal_log_id AND m.deleted_at IS NULL
      WHERE m.patient_id = ANY(@ids) AND c.author_role = 'nutritionist'
        AND c.created_at >= @de::date AND c.created_at < (@ate::date + 1)
      GROUP BY m.patient_id`,
    { ids, de, ate },
  );
  const mapa = new Map<number, boolean>();
  for (const linha of linhas) {
    mapa.set(
      Number(linha.patient_id),
      Number(linha.com_emoji) > 0 && Number(linha.com_texto) === 0,
    );
  }
  return mapa;
}

async function analisesDeFoto(
  db: Db,
  userIds: number[],
  de: string,
  ate: string,
): Promise<number> {
  if (userIds.length === 0) return 0;
  const linha = await db.get<{ total: string | number }>(
    `SELECT COALESCE(SUM(count), 0) AS total FROM analysis_usage
      WHERE user_id = ANY(@ids) AND date BETWEEN @de AND @ate`,
    { ids: userIds, de, ate },
  );
  return Number(linha?.total ?? 0);
}

/**
 * Grava o resumo da semana. Um por semana: a segunda corrida da mesma segunda
 * não cria outro (`UNIQUE (nutritionist_id, week_start)`).
 *
 * Devolve `true` só quando o resumo é NOVO — é o que a automação conta.
 */
export async function guardarResumo(
  db: Db,
  nutritionistId: number,
  resumo: ResumoDaCarteira,
): Promise<boolean> {
  const linha = await db.get<DigestRow>(
    `INSERT INTO nutritionist_weekly_digests (nutritionist_id, week_start, payload_json)
     VALUES (@id, @semana, @payload)
     ON CONFLICT (nutritionist_id, week_start) DO NOTHING
     RETURNING *`,
    {
      id: nutritionistId,
      semana: resumo.weekStart,
      payload: JSON.stringify(resumo),
    },
  );
  return Boolean(linha);
}

export async function listarResumos(
  db: Db,
  nutritionistId: number,
  limite = 12,
): Promise<{ weekStart: string; createdAt: string }[]> {
  const linhas = await db.all<DigestRow>(
    `SELECT * FROM nutritionist_weekly_digests
      WHERE nutritionist_id = @id ORDER BY week_start DESC LIMIT @limite`,
    { id: nutritionistId, limite },
  );
  return linhas.map((linha) => ({
    weekStart: linha.week_start,
    createdAt: String(linha.created_at),
  }));
}

/**
 * O resumo de uma semana. Sem `semana`, o mais recente.
 *
 * Quando não existe resumo guardado para a semana pedida, calcula na hora —
 * assim o profissional que abre a tela antes de o agendador rodar vê a
 * carteira dele, e não uma tela vazia.
 */
export async function lerResumo(
  db: Db,
  nutritionistId: number,
  semana?: string,
): Promise<ResumoDaCarteira> {
  const alvo = semana ?? segundaDaSemana(addDays(todayUtc(), -7));
  const linha = await db.get<DigestRow>(
    `SELECT * FROM nutritionist_weekly_digests
      WHERE nutritionist_id = @id AND week_start = @semana`,
    { id: nutritionistId, semana: alvo },
  );
  if (linha) return JSON.parse(linha.payload_json) as ResumoDaCarteira;
  return calcularResumoDaCarteira(db, nutritionistId, alvo);
}
