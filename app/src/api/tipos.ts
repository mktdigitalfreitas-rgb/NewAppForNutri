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
  /** Quem cuida de mim: o nome do nutricionista que cadastrou a ficha. */
  registeredBy?: string | null;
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

/* ==========================================================================
 * O plano em VARIANTES, a conclusão, a importação por PDF, as remoções com
 * recibo, a lista de compras e o registro por texto (Rodada 11).
 *
 * Estes tipos descrevem o que o SERVIDOR devolve, com os nomes do servidor.
 * Eles não são os tipos dos componentes de `@/ui` — e essa diferença é o
 * assunto de `src/funcionalidades/plano/do-servidor.ts`, que traduz um no
 * outro. Misturar os dois foi o que deixou doze rotas sem tela.
 * ========================================================================== */

/** Uma alternativa de uma linha do plano, como o servidor a grava. */
export interface OpcaoDoPlanoApi {
  id: number;
  /** O equivalente INTEIRO, como estava no PDF: medida caseira, alimento e gramas. */
  descricao: string;
  /** A quantidade em gramas (ou mililitros) que o leitor extraiu. */
  gramas: number | null;
  /** A medida caseira — e ela é um PEDAÇO de `descricao`, não um complemento. */
  medida: string | null;
  variacoes: string[];
}

export interface ItemDoPlanoApi {
  id: number;
  secao: string | null;
  /** "SALADA À VONTADE": não há quantidade a respeitar. */
  semQuantidade: boolean;
  /** `false` quando o leitor não separou o que comer de quanto comer. */
  entendido: boolean;
  /** O trecho do PDF, como estava escrito. */
  original: string;
  opcoes: OpcaoDoPlanoApi[];
}

export interface RefeicaoDaVarianteApi {
  id: number;
  nome: string;
  horario: string | null;
  notas: string | null;
  /** Ausente quando a exibição de calorias está desligada. */
  kcal?: number | null;
  itens: ItemDoPlanoApi[];
}

export interface VarianteDoPlanoApi {
  id: number;
  nome: string;
  padrao: boolean;
  refeicoes: RefeicaoDaVarianteApi[];
}

export interface RespostaDoPlano {
  meals: RefeicaoDoPlano[];
  routine: TarefaDaRotina[];
  /** Lista vazia para quem tem plano montado à mão — que é quase todo mundo. */
  variantes?: VarianteDoPlanoApi[];
}

/** `GET /me/plan/conclusao`. `conclusao: null` quando não há. */
export interface ConclusaoDoPlanoApi {
  aguaMl: number | null;
  texto: string | null;
  /** `true` quando a API apagou números do texto por causa da chave. */
  escondeuTrechos: boolean;
  atualizadaEm: string;
  /** Ausentes quando a exibição de calorias está desligada. */
  kcal?: number | null;
  proteinaG?: number | null;
  carboidratoG?: number | null;
  lipidioG?: number | null;
  fibraG?: number | null;
}

export type ConfiancaDaLeituraApi = 'entendido' | 'em_duvida' | 'nao_entendido';

export interface TrechoNaoEntendidoApi {
  trecho: string;
  pagina: number;
  motivo: string;
}

export interface ItemDoRascunhoApi {
  original: string;
  opcoes: OpcaoDoRascunhoApi[];
  semQuantidade: boolean;
  entendido: boolean;
  pagina?: number;
}

export interface OpcaoDoRascunhoApi {
  descricao: string;
  gramas: number | null;
  medida: string | null;
  variacoes: string[];
}

export interface SecaoDoRascunhoApi {
  nome: string | null;
  itens: ItemDoRascunhoApi[];
}

export interface RefeicaoDoRascunhoApi {
  nome: string;
  horario: string | null;
  secoes: SecaoDoRascunhoApi[];
  notas: string[];
}

export interface VarianteDoRascunhoApi {
  nome: string;
  refeicoes: RefeicaoDoRascunhoApi[];
}

export interface RascunhoDoPlanoApi {
  variantes: VarianteDoRascunhoApi[];
  naoEntendido: TrechoNaoEntendidoApi[];
  linhasLidas: number;
  linhasAproveitadas: number;
}

export interface ConclusaoDoRascunhoApi {
  aguaMl: number | null;
  kcal: number | null;
  proteinaG: number | null;
  carboidratoG: number | null;
  lipidioG: number | null;
  fibraG: number | null;
  paragrafos: string[];
  faltando: string[];
}

export interface AvisoDeConferenciaApi {
  codigo: 'nome-diferente' | 'idade-diferente' | 'sem-nome-no-pdf';
  mensagem: string;
}

/** Uma importação de PDF. Nunca traz os bytes do arquivo. */
export interface ImportacaoDePlano {
  id: number;
  tipo: 'plano' | 'explicacao';
  status: 'rascunho' | 'aprovado' | 'descartado';
  arquivo: { nome: string; bytes: number; paginas: number; impressao: string };
  /** O que o PDF diz do paciente — para CONFERIR, nunca para gravar. */
  documento: {
    pacienteNoDocumento: string | null;
    idadeNoDocumento: number | null;
    profissionalQueAssina: string | null;
    consultorio: string | null;
    contatos: string[];
  } | null;
  avisos: AvisoDeConferenciaApi[];
  rascunho: RascunhoDoPlanoApi | null;
  naoEntendido: TrechoNaoEntendidoApi[];
  conclusao: ConclusaoDoRascunhoApi | null;
  criadoEm: string;
  aprovadoEm: string | null;
  leituraMs: number | null;
}

/** O recibo de uma remoção — é o que sustenta o "Desfazer". */
export interface Recibo {
  id: number;
  tipo: 'refeicao' | 'peso';
  /** Uma linha dizendo o que saiu. Sem caloria e sem peso, por desenho. */
  descricao: string;
  data: string;
  removidoEm: string;
  podeDesfazerAte: string;
  estado: 'pode_desfazer' | 'desfeito' | 'vencido' | 'substituido';
}

export interface RespostaDeRemocoes {
  janelaDeDesfazerHoras: number;
  recibos: Recibo[];
}

export type SetorDaCompra =
  | 'hortifruti'
  | 'acougue'
  | 'peixaria'
  | 'laticinios'
  | 'mercearia'
  | 'bebidas'
  | 'outros';

export interface ItemDaCompra {
  chave: string;
  nome: string;
  quantidades: { unidade: string; valor: number }[];
  setor: SetorDaCompra;
  ocorrencias: number;
  semQuantidade: boolean;
  marcado: boolean;
}

export interface ListaDeCompras {
  weekStart: string;
  weekEnd: string;
  setores: { setor: SetorDaCompra; rotulo: string; itens: ItemDaCompra[] }[];
  foraDoPlano: { chave: string; marcadoEm: string }[];
  refeicoesSemTexto: number;
}

/** Um item que o leitor de texto reconheceu. */
export interface ItemDoTextoApi extends ItemDaRefeicao {
  /** O pedaço do texto que virou este item. */
  texto: string;
  nomeNaBase: string;
  quantidadeInformada: boolean;
  /** O servidor não tem certeza de que é este alimento. Aparece como incerto. */
  incerto: boolean;
  motivoDaIncerteza: string | null;
}

export interface NaoReconhecidoApi {
  texto: string;
  motivo: string;
}

/** `POST /me/analyze-text`. Nada foi salvo ainda. */
export interface ResultadoDoTexto {
  items: ItemDoTextoApi[];
  naoReconhecidos: NaoReconhecidoApi[];
  precisamDeQuantidade: number;
  incertos: number;
  refeicaoSugerida: string | null;
  /** A frase que a tela é OBRIGADA a mostrar antes de qualquer item. */
  aviso: string;
}
