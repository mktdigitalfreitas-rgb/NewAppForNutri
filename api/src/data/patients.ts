import { randomInt } from 'node:crypto';
import type { Db } from '../db/index.js';
import type {
  ActivityLevel,
  PatientRow,
  PatientSettingsRow,
  PatientStatus,
  PatientWithUser,
  Sex,
} from './types.js';

export interface NewPatient {
  userId: number;
  nutritionistId: number;
  status?: PatientStatus;
  birthDate?: string | null;
  heightCm?: number | null;
  startWeightKg?: number | null;
  targetWeightKg?: number | null;
  goal?: string | null;
  kcalGoal?: number | null;
  proteinGoalG?: number | null;
  carbGoalG?: number | null;
  fatGoalG?: number | null;
  sex?: Sex | null;
  activityLevel?: ActivityLevel | null;
  energyFormula?: string | null;
}

/** Colunas da ficha que o nutricionista pode alterar, e seus nomes no banco. */
const EDITABLE: Record<string, string> = {
  status: 'status',
  birthDate: 'birth_date',
  heightCm: 'height_cm',
  startWeightKg: 'start_weight_kg',
  targetWeightKg: 'target_weight_kg',
  goal: 'goal',
  kcalGoal: 'kcal_goal',
  proteinGoalG: 'protein_goal_g',
  carbGoalG: 'carb_goal_g',
  fatGoalG: 'fat_goal_g',
  privateNotes: 'private_notes',
  sex: 'sex',
  activityLevel: 'activity_level',
  energyFormula: 'energy_formula',
};

export async function createPatient(db: Db, input: NewPatient): Promise<PatientRow> {
  const row = await db.get<PatientRow>(
    `INSERT INTO patients (
       user_id, nutritionist_id, status, birth_date, height_cm, start_weight_kg,
       target_weight_kg, goal, kcal_goal, protein_goal_g, carb_goal_g, fat_goal_g,
       sex, activity_level, energy_formula
     ) VALUES (
       @userId, @nutritionistId, @status, @birthDate, @heightCm, @startWeightKg,
       @targetWeightKg, @goal, @kcalGoal, @proteinGoalG, @carbGoalG, @fatGoalG,
       @sex, @activityLevel, @energyFormula
     ) RETURNING *`,
    {
      userId: input.userId,
      nutritionistId: input.nutritionistId,
      status: input.status ?? 'active',
      birthDate: input.birthDate ?? null,
      heightCm: input.heightCm ?? null,
      startWeightKg: input.startWeightKg ?? null,
      targetWeightKg: input.targetWeightKg ?? null,
      goal: input.goal ?? null,
      kcalGoal: input.kcalGoal ?? null,
      proteinGoalG: input.proteinGoalG ?? null,
      carbGoalG: input.carbGoalG ?? null,
      fatGoalG: input.fatGoalG ?? null,
      sex: input.sex ?? null,
      activityLevel: input.activityLevel ?? null,
      energyFormula: input.energyFormula ?? null,
    },
  );
  // Toda ficha nasce com as chaves no padrão, para nenhuma tela encontrar
  // "sem configuração" e ter de adivinhar.
  await db.run('INSERT INTO patient_settings (patient_id) VALUES (@id) ON CONFLICT DO NOTHING', {
    id: row!.id,
  });
  return row!;
}

export async function findPatientById(db: Db, id: number): Promise<PatientWithUser | undefined> {
  return db.get<PatientWithUser>(
    `SELECT p.*, u.name, u.email, u.must_change_password
     FROM patients p JOIN users u ON u.id = p.user_id
     WHERE p.id = @id`,
    { id },
  );
}

export async function findPatientByUserId(
  db: Db,
  userId: number,
): Promise<PatientWithUser | undefined> {
  return db.get<PatientWithUser>(
    `SELECT p.*, u.name, u.email, u.must_change_password
     FROM patients p JOIN users u ON u.id = p.user_id
     WHERE p.user_id = @userId`,
    { userId },
  );
}

export async function listPatientsOf(
  db: Db,
  nutritionistId: number,
  options: { includeArchived?: boolean } = {},
): Promise<PatientWithUser[]> {
  return db.all<PatientWithUser>(
    `SELECT p.*, u.name, u.email, u.must_change_password
     FROM patients p JOIN users u ON u.id = p.user_id
     WHERE p.nutritionist_id = @nutritionistId
       ${options.includeArchived ? '' : "AND p.status <> 'archived'"}
     ORDER BY u.name`,
    { nutritionistId },
  );
}

export async function updatePatient(
  db: Db,
  patientId: number,
  input: Record<string, unknown>,
): Promise<void> {
  const sets: string[] = [];
  const params: Record<string, unknown> = { patientId };
  for (const [key, column] of Object.entries(EDITABLE)) {
    // `key in input` seria verdadeiro para um campo enviado como undefined,
    // e gravaria NULL em cima de um valor que ninguém pediu para apagar.
    if (input[key] !== undefined) {
      sets.push(`${column} = @${key}`);
      params[key] = input[key];
    }
  }
  if (sets.length === 0) return;
  await db.run(`UPDATE patients SET ${sets.join(', ')} WHERE id = @patientId`, params);
}

export async function deletePatient(db: Db, patientId: number): Promise<void> {
  // Apagar o USUÁRIO, não a ficha: a cascata leva a ficha e todo o histórico.
  await db.run(
    'DELETE FROM users WHERE id = (SELECT user_id FROM patients WHERE id = @patientId)',
    { patientId },
  );
}

// ---------------------------------------------------------------------------
// Chaves por paciente

export async function getSettings(db: Db, patientId: number): Promise<PatientSettingsRow> {
  const row = await db.get<PatientSettingsRow>(
    'SELECT * FROM patient_settings WHERE patient_id = @patientId',
    { patientId },
  );
  if (row) return row;
  const created = await db.get<PatientSettingsRow>(
    'INSERT INTO patient_settings (patient_id) VALUES (@patientId) RETURNING *',
    { patientId },
  );
  return created!;
}

const SETTING_COLUMNS: Record<string, string> = {
  showCalories: 'show_calories',
  showWeight: 'show_weight',
  diaryEnabled: 'diary_enabled',
  messagesEnabled: 'messages_enabled',
  measurementsEnabled: 'measurements_enabled',
  hungerMoodEnabled: 'hunger_mood_enabled',
  shoppingListEnabled: 'shopping_list_enabled',
};

/**
 * Altera só as chaves informadas.
 *
 * O filtro por `!== undefined` é o que impede um bug real: enviar
 * `{ showCalories: false }` com os outros campos ausentes zerava todas as
 * chaves, porque `key in input` é verdadeiro para valor `undefined`.
 */
export async function updateSettings(
  db: Db,
  patientId: number,
  input: Record<string, boolean | undefined>,
): Promise<PatientSettingsRow> {
  const sets: string[] = [];
  const params: Record<string, unknown> = { patientId };
  for (const [key, column] of Object.entries(SETTING_COLUMNS)) {
    if (input[key] !== undefined) {
      sets.push(`${column} = @${key}`);
      params[key] = input[key] ? 1 : 0;
    }
  }
  if (sets.length > 0) {
    await db.run(`UPDATE patient_settings SET ${sets.join(', ')} WHERE patient_id = @patientId`, params);
  }
  return getSettings(db, patientId);
}

// ---------------------------------------------------------------------------
// Código do Profissional

/**
 * Gerador do Código do Profissional e do PIN.
 *
 * `randomInt` de `node:crypto`, não `Math.random()`: o PIN é a única coisa
 * entre um estranho e a inscrição como paciente de um profissional
 * qualquer, e o Código é feito para ser divulgado (achado M1 de
 * docs/SEGURANCA.md).
 */
function randomCode(length: number, alphabet: string): string {
  let out = '';
  for (let i = 0; i < length; i += 1) {
    out += alphabet[randomInt(alphabet.length)];
  }
  return out;
}

export interface InviteCode {
  code: string;
  nutritionist_id: number;
  pin: string;
  active: number;
  created_at: string;
}

/**
 * Cria (ou reaproveita) o código do nutricionista. Sem letras e números
 * ambíguos: o código é ditado por telefone ou mandado por mensagem, e
 * "0" contra "O" geraria chamado de suporte todo dia.
 */
export async function ensureInviteCode(db: Db, nutritionistId: number): Promise<InviteCode> {
  const existing = await db.get<InviteCode>(
    'SELECT * FROM invite_codes WHERE nutritionist_id = @nutritionistId AND active = 1 LIMIT 1',
    { nutritionistId },
  );
  if (existing) return existing;

  for (let attempt = 0; attempt < 12; attempt += 1) {
    const code = randomCode(6, 'ABCDEFGHJKMNPQRSTUVWXYZ23456789');
    const pin = randomCode(4, '0123456789');
    const row = await db.get<InviteCode>(
      `INSERT INTO invite_codes (code, nutritionist_id, pin) VALUES (@code, @nutritionistId, @pin)
       ON CONFLICT (code) DO NOTHING
       RETURNING *`,
      { code, nutritionistId, pin },
    );
    if (row) return row;
  }
  throw new Error('Não foi possível gerar um Código do Profissional. Tente novamente.');
}

export async function findInviteCode(db: Db, code: string): Promise<InviteCode | undefined> {
  return db.get<InviteCode>(
    'SELECT * FROM invite_codes WHERE code = @code AND active = 1',
    { code: code.trim().toUpperCase() },
  );
}

export async function rotateInviteCode(db: Db, nutritionistId: number): Promise<InviteCode> {
  await db.run(
    'UPDATE invite_codes SET active = 0 WHERE nutritionist_id = @nutritionistId',
    { nutritionistId },
  );
  return ensureInviteCode(db, nutritionistId);
}
