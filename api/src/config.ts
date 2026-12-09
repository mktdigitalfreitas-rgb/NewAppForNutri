/**
 * Configuração central da API.
 *
 * Todas as REGRAS DE NEGÓCIO ajustáveis (limites de aderência, tolerâncias,
 * limites de uso da IA) vivem neste arquivo — ponto único de mudança, como
 * pedido no PRD (seção 2.2, "Deixe os limites configuráveis em um único arquivo").
 */
import { randomBytes } from 'node:crypto';
import path from 'node:path';

const env = process.env;
const isTest = env.NODE_ENV === 'test';

function int(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function float(value: string | undefined, fallback: number): number {
  const parsed = Number.parseFloat(value ?? '');
  return Number.isFinite(parsed) ? parsed : fallback;
}

function bool(value: string | undefined, fallback = false): boolean {
  if (value === undefined || value === '') return fallback;
  return /^(1|true|sim|yes)$/i.test(value);
}

export const config = {
  env: env.NODE_ENV ?? 'development',
  isTest,
  isProduction: env.NODE_ENV === 'production',
  port: int(env.PORT, 3333),

  jwt: {
    // Em teste geramos um segredo efêmero; em produção JWT_SECRET é
    // obrigatório (validado em assertProductionConfig()).
    secret:
      env.JWT_SECRET ??
      (isTest ? randomBytes(32).toString('hex') : 'dev-secret-nao-use-em-producao'),
    expiresIn: env.JWT_EXPIRES_IN ?? '30d',
  },

  /**
   * PostgreSQL (Supabase). Use a string de conexão do POOLER, em
   * "Connect" → "Transaction pooler" no painel do projeto.
   *
   * Vazia fora de produção: a API sobe um Postgres embutido (PGlite) gravando
   * em `localDbDir`, para desenvolver sem instalar banco nenhum.
   */
  databaseUrl: env.DATABASE_URL ?? '',
  databasePoolMax: int(env.DATABASE_POOL_MAX, 5),
  localDbDir: env.LOCAL_DB_DIR ?? path.resolve(process.cwd(), '.banco-local'),

  /**
   * Supabase Storage, onde ficam as fotos das refeições.
   *
   * Sem estas variáveis a API grava as fotos em disco (`uploadsDir`). Em
   * hospedagem gratuita o disco é apagado a cada reinício, então em produção
   * o certo é preencher as duas.
   */
  supabaseUrl: env.SUPABASE_URL ?? '',
  supabaseServiceKey: env.SUPABASE_SERVICE_ROLE_KEY ?? '',
  storageBucket: env.SUPABASE_STORAGE_BUCKET ?? 'refeicoes',
  uploadsDir: env.UPLOADS_DIR ?? path.resolve(process.cwd(), 'uploads'),

  corsOrigin: env.CORS_ORIGIN ?? '',

  analysis: {
    apiKey: env.ANTHROPIC_API_KEY ?? '',
    model: env.ANALYSIS_MODEL ?? 'claude-sonnet-5-5',
    /** Análises de foto por paciente por dia (controle de custo). */
    dailyLimit: int(env.ANALYSIS_DAILY_LIMIT, 30),
    /** Tamanho máximo aceito para a imagem enviada (bytes). */
    maxImageBytes: int(env.ANALYSIS_MAX_IMAGE_BYTES, 6 * 1024 * 1024),
    /**
     * Abaixo deste escore, o item da IA NÃO casa com a base de alimentos e
     * fica marcado como estimativa (`source: "ia"`).
     */
    minFoodMatchScore: float(env.ANALYSIS_MIN_MATCH_SCORE, 0.55),
  },

  /**
   * Aderência em 4 estados (PRD 1.1, decisão 3).
   *
   * `full`    cumpriu o plano do dia
   * `partial` fez parte
   * `missed`  registrou pouco ou nada
   * `no_data` não registrou nada
   */
  adherence: {
    /** Fração das refeições do plano para o dia contar como cumprido. */
    fullMealRatio: float(env.ADHERENCE_FULL_MEAL_RATIO, 0.8),
    /** Fração mínima para o dia ser "com dificuldade" em vez de "não cumpriu". */
    partialMealRatio: float(env.ADHERENCE_PARTIAL_MEAL_RATIO, 0.4),
    /**
     * Tolerância em volta da meta de calorias. Só se aplica quando o dia foi
     * registrado COM calorias — quem cumpriu o plano só com "Fiz ✓" não é
     * julgado por um total que ninguém informou.
     */
    kcalTolerance: float(env.ADHERENCE_KCAL_TOLERANCE, 0.15),
    /** Dias sem registro para o paciente aparecer como sumido. */
    inactivityAlertDays: int(env.ADHERENCE_INACTIVITY_DAYS, 3),
  },

  energy: {
    /**
     * Libera fórmulas de gasto energético cujos coeficientes NÃO foram
     * conferidos contra a publicação original (hoje: Schofield/FAO-OMS-UNU).
     */
    allowUnverifiedFormulas: bool(env.ENERGY_ALLOW_UNVERIFIED, false),
  },
} as const;

/**
 * Checagem de sanidade antes de atender o primeiro paciente real. Chamada em
 * `server.ts`, não em `buildApp()`, para os testes não precisarem dela.
 */
export function assertProductionConfig(): void {
  if (!config.isProduction) return;
  const problems: string[] = [];
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) {
    problems.push('JWT_SECRET ausente ou com menos de 32 caracteres');
  }
  if (!env.DATABASE_URL) {
    problems.push('DATABASE_URL ausente (string de conexão do Supabase)');
  }
  if (problems.length > 0) {
    throw new Error(`Configuração inválida para produção: ${problems.join('; ')}`);
  }

  /**
   * Não é erro — quem roda num servidor com disco próprio pode guardar as
   * fotos localmente. Mas na maioria das hospedagens gratuitas o disco é
   * apagado a cada reinício, e as fotos iriam com ele. Por isso o aviso.
   */
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    console.warn(
      '[aviso] SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY não definidas: as fotos ' +
        `serão gravadas em disco (${config.uploadsDir}). Se o disco desta ` +
        'hospedagem for apagado a cada reinício, as fotos serão perdidas.',
    );
  }
}
