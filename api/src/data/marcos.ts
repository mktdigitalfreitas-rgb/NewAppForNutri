/**
 * Marcos de hábito: o que o banco sabe (spec 04).
 *
 * A contagem é derivada do histórico que já existe (`meal_logs`,
 * `meal_checks`, `routine_checks`, `weight_logs`). A ÚNICA coisa armazenada é
 * o dia em que cada marco foi alcançado e se o cartão já foi mostrado — o
 * resto se recalcula, como o PRD §3 pede.
 */
import type { Db } from '../db/index.js';
import { daysBetween, todayUtc } from '../lib/dates.js';
import {
  marcosAlcancados,
  proximoMarco,
  semanaDe,
  type CodigoDeMarco,
  type ContagemParaMarcos,
} from '../lib/marcos.js';

export interface MarcoRow {
  id: number;
  patient_id: number;
  code: string;
  achieved_on: string;
  seen_at: string | null;
}

export interface MarcosDoPaciente {
  /** Os marcos já conquistados, do mais antigo ao mais novo. */
  conquistados: { code: string; achievedOn: string; seen: boolean }[];
  /** O único próximo marco, quando faz sentido oferecer um. */
  proximo: CodigoDeMarco | null;
  /** O marco novo que ainda não foi mostrado ao paciente, se houver. */
  novo: { code: string; achievedOn: string } | null;
}

/**
 * Conta o acumulado do paciente. Nenhuma destas contagens olha para dias
 * seguidos: é tudo total.
 */
export async function contagemParaMarcos(
  db: Db,
  patientId: number,
  mostraPeso: boolean,
  hoje = todayUtc(),
): Promise<ContagemParaMarcos> {
  const [refeicoes, datas, pesagens, ficha] = await Promise.all([
    db.get<{ total: string | number }>(
      `SELECT (SELECT COUNT(*) FROM meal_logs   WHERE patient_id = @id AND deleted_at IS NULL)
            + (SELECT COUNT(*) FROM meal_checks WHERE patient_id = @id) AS total`,
      { id: patientId },
    ),
    db.all<{ date: string }>(
      `SELECT date FROM meal_logs      WHERE patient_id = @id AND deleted_at IS NULL
       UNION SELECT date FROM meal_checks   WHERE patient_id = @id
       UNION SELECT date FROM routine_checks WHERE patient_id = @id
       UNION SELECT date FROM weight_logs   WHERE patient_id = @id AND deleted_at IS NULL`,
      { id: patientId },
    ),
    db.get<{ total: string | number }>(
      'SELECT COUNT(*) AS total FROM weight_logs WHERE patient_id = @id AND deleted_at IS NULL',
      { id: patientId },
    ),
    db.get<{ created_at: string }>('SELECT created_at FROM patients WHERE id = @id', {
      id: patientId,
    }),
  ]);

  const semanas = new Set(datas.map((linha) => semanaDe(linha.date)));
  const comeco = ficha?.created_at ? String(ficha.created_at).slice(0, 10) : hoje;

  return {
    refeicoesRegistradas: Number(refeicoes?.total ?? 0),
    semanasComRegistro: semanas.size,
    diasDesdeOComeco: Math.max(0, daysBetween(comeco, hoje)),
    pesagens: Number(pesagens?.total ?? 0),
    mostraPeso,
  };
}

export async function listarMarcos(db: Db, patientId: number): Promise<MarcoRow[]> {
  return db.all<MarcoRow>(
    'SELECT * FROM milestones WHERE patient_id = @id ORDER BY achieved_on, id',
    { id: patientId },
  );
}

/**
 * Concede os marcos que a contagem já alcançou.
 *
 * `ON CONFLICT DO NOTHING` é o que garante a regra central: um marco já
 * concedido NUNCA é reescrito nem retirado — nem quando o paciente some por
 * um mês, nem quando o nutricionista muda o plano.
 */
export async function concederMarcos(
  db: Db,
  patientId: number,
  contagem: ContagemParaMarcos,
  hoje = todayUtc(),
): Promise<void> {
  for (const codigo of marcosAlcancados(contagem)) {
    await db.run(
      `INSERT INTO milestones (patient_id, code, achieved_on)
       VALUES (@id, @code, @hoje) ON CONFLICT (patient_id, code) DO NOTHING`,
      { id: patientId, code: codigo, hoje },
    );
  }
}

/**
 * O estado completo dos marcos daquele paciente, já com o marco novo
 * separado — é ele, e só ele, que vira cartão na tela Hoje.
 */
export async function marcosDoPaciente(
  db: Db,
  patientId: number,
  mostraPeso: boolean,
  hoje = todayUtc(),
): Promise<MarcosDoPaciente> {
  const contagem = await contagemParaMarcos(db, patientId, mostraPeso, hoje);
  await concederMarcos(db, patientId, contagem, hoje);
  const linhas = await listarMarcos(db, patientId);

  /**
   * Um marco de peso concedido antes de a chave ser desligada continua no
   * banco — não apagamos história —, mas não sai para o paciente que não vê
   * peso.
   */
  const visiveis = linhas.filter((linha) => mostraPeso || linha.code !== 'primeiro_peso');
  const naoVisto = visiveis.find((linha) => linha.seen_at === null);

  return {
    conquistados: visiveis.map((linha) => ({
      code: linha.code,
      achievedOn: linha.achieved_on,
      seen: linha.seen_at !== null,
    })),
    proximo: proximoMarco(
      contagem,
      visiveis.map((linha) => linha.code),
    ),
    novo: naoVisto ? { code: naoVisto.code, achievedOn: naoVisto.achieved_on } : null,
  };
}

/** O paciente dispensou o cartão: ele não volta mais, nem depois de reinstalar. */
export async function marcarMarcoVisto(
  db: Db,
  patientId: number,
  code: string,
): Promise<boolean> {
  const linha = await db.get<MarcoRow>(
    `UPDATE milestones SET seen_at = now()
      WHERE patient_id = @id AND code = @code AND seen_at IS NULL
      RETURNING *`,
    { id: patientId, code },
  );
  return linha !== undefined && linha !== null;
}
