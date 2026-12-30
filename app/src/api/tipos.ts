/**
 * O que a API devolve.
 *
 * Os campos marcados com `?` são opcionais DE PROPÓSITO, e isso é a parte
 * mais importante deste arquivo: quando o nutricionista desliga a exibição de
 * calorias de um paciente, a API não manda o campo — ela o OMITE. O tipo
 * reflete isso, e o compilador obriga cada tela a tratar a ausência em vez de
 * supor que o número vem.
 *
 * É assim que a decisão de produto deixa de depender de alguém lembrar dela.
 */

export type Papel = 'nutritionist' | 'patient';
export type EstadoDeAderencia = 'full' | 'partial' | 'missed' | 'no_data';
export type FonteDoItem = 'taco' | 'tbca' | 'ia' | 'manual';
export type Sexo = 'female' | 'male';
export type NivelDeAtividade = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';

export interface Usuario {
  id: number;
  role: Papel;
  name: string;
  email: string;
  mustChangePassword: boolean;
}

export interface Chaves {
  showCalories: boolean;
  showWeight: boolean;
  diaryEnabled: boolean;
  messagesEnabled: boolean;
  measurementsEnabled: boolean;
  hungerMoodEnabled: boolean;
  shoppingListEnabled: boolean;
  /** Marcos de hábito (spec 04). Desligada, nenhuma tela mostra marco. */
  milestonesEnabled: boolean;
}

/** Um marco conquistado, como a API o devolve. */
export interface Marco {
  code: string;
  achievedOn: string;
  seen?: boolean;
}

export interface RespostaDeEntrada {
  token: string;
  user: Usuario;
  patient?: FichaDoPaciente;
  /** Só para paciente: `'intake'` quando falta responder a triagem. */
  nextStep?: 'intake' | 'home';
  inviteCode?: { code: string; pin: string };
  temporaryPassword?: string;
}

/** A ficha como o próprio paciente a vê: sem anotação privada, nunca. */
export interface FichaDoPaciente {
  id: number;
  name: string;
  email: string;
  status: string;
  birthDate: string | null;
  heightCm: number | null;
  goal: string | null;
  settings: Chaves;
  startWeightKg?: number | null;
  targetWeightKg?: number | null;
  kcalGoal?: number | null;
  proteinGoalG?: number | null;
  carbGoalG?: number | null;
  fatGoalG?: number | null;
}

/** A ficha como o nutricionista a vê: com as anotações privadas. */
export interface FichaCompleta {
  id: number;
  name: string;
  email: string;
  status: string;
  birthDate: string | null;
  heightCm: number | null;
  startWeightKg: number | null;
  targetWeightKg: number | null;
  goal: string | null;
  kcalGoal: number | null;
  proteinGoalG: number | null;
  carbGoalG: number | null;
  fatGoalG: number | null;
  privateNotes: string | null;
  sex: Sexo | null;
  activityLevel: NivelDeAtividade | null;
  energyFormula: string | null;
  mustChangePassword: boolean;
  createdAt: string;
}

export interface ItemDaRefeicao {
  name: string;
  grams: number;
  source: FonteDoItem;
  kcal?: number;
  protein_g?: number;
  carb_g?: number;
  fat_g?: number;
  fiber_g?: number | null;
  food_id?: number | null;
  confidence?: 'high' | 'medium' | 'low' | null;
}

export interface Comentario {
  id: number;
  authorRole: Papel;
  body: string | null;
  emoji: string | null;
  createdAt: string;
}

export interface Refeicao {
  id: number;
  date: string;
  time: string | null;
  dietMealId: number | null;
  mealSlot: string | null;
  title: string;
  description: string | null;
  photoFile: string | null;
  origin: 'manual' | 'photo_ai' | 'text_ai';
  confidence: 'high' | 'medium' | 'low' | null;
  hungerBefore: number | null;
  hungerAfter: number | null;
  mood: string | null;
  place: string | null;
  createdAt: string;
  comments: Comentario[];
  items: ItemDaRefeicao[];
  /** Ausente quando a exibição de calorias está desligada. */
  kcal?: number;
  proteinG?: number;
  carbG?: number;
  fatG?: number;
}

export interface RefeicaoDoPlano {
  id: number;
  name: string;
  time: string | null;
  description: string | null;
  substitutions: string | null;
  weekday?: number | null;
  done?: boolean;
  /** Ausente quando a exibição de calorias está desligada. */
  kcal?: number | null;
}

export interface TarefaDaRotina {
  id: number;
  kind: 'water' | 'exercise' | 'sleep' | 'supplement' | 'other';
  label: string;
  target: number | null;
  unit: string | null;
  done?: boolean;
  value?: number | null;
}

export interface Totais {
  kcal: number;
  protein_g: number;
  carb_g: number;
  fat_g: number;
  meals: number;
}

export interface TelaDeHoje {
  date: string;
  settings: Chaves;
  plan: RefeicaoDoPlano[];
  meals: Refeicao[];
  routine: TarefaDaRotina[];
  streak: number;
  adherence: { state: EstadoDeAderencia; rate: number | null };
  /** Ausentes quando a exibição de calorias está desligada. */
  totals?: Totais;
  goals?: { kcal: number | null; proteinG: number | null; carbG: number | null; fatG: number | null };
  /** Ausentes quando a exibição de peso está desligada. */
  lastWeight?: { weightKg: number; date: string } | null;
  targetWeightKg?: number | null;
  /** Ausente quando a chave de marcos está desligada (spec 04). */
  milestones?: { novo: Marco | null };
}

export interface DiaDeAderencia {
  date: string;
  state: EstadoDeAderencia;
  plannedMeals: number;
  doneMeals: number;
  hasAnyRecord: boolean;
  /** Ausentes quando a exibição de calorias está desligada. */
  kcal?: number;
  kcalGoal?: number | null;
}

export interface Peso {
  date: string;
  weightKg: number;
  /**
   * A tendência (média móvel) naquele dia, derivada pela API. `null` enquanto
   * há menos de três pesagens — aí a tela mostra o valor cru e diz que ainda
   * está calculando.
   */
  trendKg?: number | null;
  /**
   * Primeiro ponto depois de uma lacuna longa entre pesagens: a linha de
   * tendência recomeça aqui e não atravessa o vazio.
   */
  trendReset?: boolean;
}

export interface Medida {
  id: number;
  date: string;
  waist_cm: number | null;
  hip_cm: number | null;
  arm_cm: number | null;
  thigh_cm: number | null;
  chest_cm: number | null;
  body_fat_pct: number | null;
  notes: string | null;
}

export interface Mensagem {
  id: number;
  senderRole: Papel | 'system';
  body: string;
  automatic?: boolean;
  createdAt: string;
}

export interface Alimento {
  id: number;
  name: string;
  groupName: string | null;
  source: FonteDoItem;
  per100g: {
    kcal: number;
    proteinG: number;
    carbG: number;
    fatG: number;
    fiberG: number | null;
  };
  score: number;
}

/**
 * O que `/me/analyze-photo` devolve. Nada foi salvo ainda: o paciente revisa
 * e confirma. Os itens vêm sem nutriente nenhum quando a exibição de calorias
 * está desligada — mesmo na revisão.
 */
export interface ResultadoDaAnalise {
  photoFile: string;
  items: ItemDaRefeicao[];
  questions: string[];
  notes: string | null;
  simulated: boolean;
  unmatchedCount: number;
}

export interface LinhaDePaciente {
  id: number;
  name: string;
  status: string;
  goal: string | null;
  weekState: EstadoDeAderencia;
  weekRate: number | null;
  lastActivityDate: string | null;
  daysWithoutRecord: number | null;
  unreadMessages: number;
  lastWeightKg: number | null;
  targetWeightKg: number | null;
}

export interface Alertas {
  pending: number[];
  missing: number[];
  unanswered: number[];
}

export interface ItemDoFeed {
  kind: 'meal' | 'weight' | 'message' | 'routine' | 'meal_check';
  createdAt: string;
  patientId: number;
  patientName: string;
  refId: number;
  title: string;
  detail: string | null;
  photoFile: string | null;
  kcal: number | null;
  hasComment: number;
  /** O último comentário do próprio nutricionista nesta refeição, se houver. */
  commentId: number | null;
  commentEmoji: string | null;
}

export interface FormulaDeEnergia {
  formula: 'mifflin' | 'harris_benedict' | 'cunningham' | 'schofield';
  label: string;
  bmr: number;
  tdee: number | null;
  missing: string[];
  unavailable?: string;
  reference: string;
}

export interface EstimativaDeEnergia {
  results: FormulaDeEnergia[];
  recommended: FormulaDeEnergia['formula'] | null;
  activityFactor: number | null;
  invalid: string[];
  usedInputs: {
    weightKg: number;
    heightCm: number | null;
    ageYears: number | null;
    sex: Sexo | null;
    activityLevel: NivelDeAtividade | null;
    activityLabel: string | null;
    fatFreeMassKg: number | null;
  };
  note: string;
}

export interface Relatorio {
  patient: FichaCompleta;
  period: { from: string; to: string; days: number };
  adherence: { state: EstadoDeAderencia; rate: number | null; days: DiaDeAderencia[] };
  averageKcal: number | null;
  kcalGoal: number | null;
  todayTotals: Totais;
  mealsLogged: number;
  weight: {
    firstDate: string;
    firstKg: number;
    lastDate: string;
    lastKg: number;
    deltaKg: number;
  } | null;
  lastMeasurement: Medida | null;
  topFoods: { name: string; times: number }[];
}
