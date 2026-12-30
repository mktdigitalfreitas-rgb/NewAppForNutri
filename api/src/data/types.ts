/**
 * As linhas do banco, como elas chegam. Os nomes são os das colunas
 * (snake_case) de propósito: o que sai pela API é montado pelos
 * apresentadores em `routes/presenters.ts`, e manter os dois separados evita
 * que uma coluna nova vaze para o app sem ninguém decidir.
 */

export type Role = 'nutritionist' | 'patient';
export type PatientStatus = 'active' | 'pending' | 'archived';
export type MealOrigin = 'manual' | 'photo_ai' | 'text_ai';
export type Sex = 'female' | 'male';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type Confidence = 'high' | 'medium' | 'low';
/** De onde vêm os nutrientes de um item: da base oficial ou da estimativa da IA. */
export type ItemSource = 'taco' | 'tbca' | 'ia' | 'manual';

export interface UserRow {
  id: number;
  role: Role;
  name: string;
  email: string;
  password_hash: string;
  must_change_password: number;
  created_at: string;
}

export interface PatientRow {
  id: number;
  user_id: number;
  nutritionist_id: number;
  status: PatientStatus;
  birth_date: string | null;
  /** Quem abriu a ficha no aplicativo. Nunca vem de documento importado. */
  registered_by_user_id?: number | null;
  /** O nome de quem abriu a ficha, trazido pelo JOIN. */
  registered_by_name?: string | null;
  height_cm: number | null;
  start_weight_kg: number | null;
  target_weight_kg: number | null;
  goal: string | null;
  kcal_goal: number | null;
  protein_goal_g: number | null;
  carb_goal_g: number | null;
  fat_goal_g: number | null;
  private_notes: string | null;
  sex: Sex | null;
  activity_level: ActivityLevel | null;
  energy_formula: string | null;
  created_at: string;
}

/** O paciente com o nome e o e-mail da conta, que é como as telas o querem. */
export interface PatientWithUser extends PatientRow {
  name: string;
  email: string;
  must_change_password: number;
}

export interface PatientSettingsRow {
  patient_id: number;
  show_calories: number;
  show_weight: number;
  diary_enabled: number;
  messages_enabled: number;
  measurements_enabled: number;
  hunger_mood_enabled: number;
  shopping_list_enabled: number;
  /** Marcos de hábito (spec 04). Nem todo paciente quer marco nenhum. */
  milestones_enabled: number;
}

export interface DietMealRow {
  id: number;
  patient_id: number;
  name: string;
  time: string | null;
  description: string | null;
  kcal: number | null;
  substitutions: string | null;
  weekday: number | null;
  position: number;
  /** Tirada do plano pelo nutricionista. Some das listas, fica no histórico. */
  archived_at?: string | null;
  /** Desde que dia faz parte do plano. NULL = desde sempre. */
  effective_from?: string | null;
  /** Até que dia fez parte do plano. NULL = ainda faz. */
  effective_to?: string | null;
  /**
   * A variante do plano a que esta refeição pertence.
   *
   * NULL = o plano único de sempre, que é o de todo paciente anterior à
   * importação por PDF. Variantes são dias inteiros alternativos ("2 REFS
   * (JEJUM)"), e não são o mesmo que `weekday`: "toda terça" é obrigação de
   * calendário, variante é escolha do dia.
   */
  variant_id?: number | null;
}

export interface RoutineTaskRow {
  id: number;
  patient_id: number;
  kind: 'water' | 'exercise' | 'sleep' | 'supplement' | 'other';
  label: string;
  target: number | null;
  unit: string | null;
  position: number;
  /** Tirada da rotina pelo nutricionista. Some das listas, fica no histórico. */
  archived_at?: string | null;
}

/**
 * Um item dentro de uma refeição registrada.
 *
 * `source` é o que torna a análise de foto honesta: quando o item casou com a
 * base oficial, os nutrientes são da base (valor × gramas); quando não casou,
 * são estimativa da IA e o app mostra isso.
 */
export interface MealItem {
  name: string;
  grams: number;
  kcal: number;
  protein_g: number;
  carb_g: number;
  fat_g: number;
  fiber_g?: number | null;
  source: ItemSource;
  food_id?: number | null;
  confidence?: Confidence | null;
}

export interface MealLogRow {
  id: number;
  patient_id: number;
  date: string;
  time: string | null;
  diet_meal_id: number | null;
  meal_slot: string | null;
  title: string;
  description: string | null;
  kcal: number;
  protein_g: number;
  carb_g: number;
  fat_g: number;
  items_json: string;
  photo_file: string | null;
  origin: MealOrigin;
  confidence: Confidence | null;
  hunger_before: number | null;
  hunger_after: number | null;
  mood: string | null;
  place: string | null;
  created_at: string;
  /**
   * Removido pelo paciente, com prazo para desfazer (migração 11). TODA
   * consulta de leitura exige `deleted_at IS NULL`; o expurgo apaga de
   * verdade quando a janela vence.
   */
  deleted_at?: string | null;
}

export interface WeightLogRow {
  id: number;
  patient_id: number;
  date: string;
  weight_kg: number;
  created_at: string;
  /** Ver `MealLogRow.deleted_at`. */
  deleted_at?: string | null;
}

/** O que foi removido, por quem, quando, e até quando dá para voltar atrás. */
export type EntidadeRemovivel = 'meal_log' | 'weight_log';
export type MotivoDeFechamento = 'desfeito' | 'vencido' | 'substituido';

export interface RemovalReceiptRow {
  id: number;
  patient_id: number;
  actor_user_id: number | null;
  actor_role: Role;
  entity: EntidadeRemovivel;
  entity_id: number;
  entity_date: string;
  summary: string;
  removed_at: string;
  undo_until: string;
  closed_at: string | null;
  closed_reason: MotivoDeFechamento | null;
}

export interface MeasurementRow {
  id: number;
  patient_id: number;
  date: string;
  waist_cm: number | null;
  hip_cm: number | null;
  arm_cm: number | null;
  thigh_cm: number | null;
  chest_cm: number | null;
  body_fat_pct: number | null;
  notes: string | null;
  created_at: string;
}

export interface MessageRow {
  id: number;
  patient_id: number;
  sender_role: 'nutritionist' | 'patient' | 'system';
  sender_user_id: number | null;
  body: string;
  automatic: number;
  read_at: string | null;
  created_at: string;
}

export interface MealCommentRow {
  id: number;
  meal_log_id: number;
  author_user_id: number | null;
  author_role: Role;
  body: string | null;
  emoji: string | null;
  created_at: string;
}

export interface FoodRow {
  id: number;
  source: 'taco' | 'tbca';
  source_code: string | null;
  name: string;
  name_normalized: string;
  synonyms: string;
  group_name: string | null;
  kcal: number;
  protein_g: number;
  carb_g: number;
  fat_g: number;
  fiber_g: number | null;
}

/** Lê `items_json` com defesa: um JSON corrompido não derruba a tela. */
export function parseItems(itemsJson: string): MealItem[] {
  try {
    const parsed: unknown = JSON.parse(itemsJson);
    return Array.isArray(parsed) ? (parsed as MealItem[]) : [];
  } catch {
    return [];
  }
}
