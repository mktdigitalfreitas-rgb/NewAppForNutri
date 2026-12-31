/**
 * Configuração central da API.
 *
 * Todas as REGRAS DE NEGÓCIO ajustáveis (limites de aderência, tolerâncias,
 * limites de uso da IA) vivem neste arquivo — ponto único de mudança, como
 * pedido no PRD (seção 2.2, "Deixe os limites configuráveis em um único arquivo").
 */
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { listaDeOrigens } from './cors.js';

/**
 * Carrega o arquivo `.env`, se existir.
 *
 * Sem isto, TUDO que o README manda escrever no `.env` era silenciosamente
 * ignorado: o arquivo existia, a documentação falava dele, e nada o lia. Só
 * não apareceu antes porque os valores padrão cobriam o caso de
 * desenvolvimento — até a primeira configuração que realmente importava
 * (a origem do CORS) não fazer efeito nenhum.
 *
 * Uma variável já presente no ambiente VENCE o arquivo: em produção quem
 * manda é o painel do servidor, e um `.env` esquecido no disco não deve
 * sobrescrever o que foi configurado lá.
 */
function carregarArquivoEnv(): void {
  const arquivo = path.resolve(process.cwd(), '.env');
  let texto: string;
  try {
    texto = fs.readFileSync(arquivo, 'utf8');
  } catch {
    return;
  }
  for (const linha of texto.split('\n')) {
    const limpa = linha.trim();
    if (limpa === '' || limpa.startsWith('#')) continue;
    const corte = limpa.indexOf('=');
    if (corte <= 0) continue;
    const nome = limpa.slice(0, corte).trim();
    if (process.env[nome] !== undefined) continue;
    let valor = limpa.slice(corte + 1).trim();
    // Aspas em volta do valor são delimitador, não conteúdo.
    if (
      (valor.startsWith('"') && valor.endsWith('"')) ||
      (valor.startsWith("'") && valor.endsWith("'"))
    ) {
      valor = valor.slice(1, -1);
    }
    process.env[nome] = valor;
  }
}

carregarArquivoEnv();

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

  /**
   * Teto do limitador de taxa, por minuto e por balde
   * (`src/security/limites.ts` decide qual é o balde).
   *
   * Em teste o teto é alto de propósito: a suíte observa QUAL balde cada
   * requisição debitou, não o bloqueio. `RATE_LIMIT_MAX` existe para o teste
   * que precisa ver o bloqueio acontecer de verdade — e para o dono poder
   * apertar o teto sem publicar código novo.
   */
  rateLimitMax: int(env.RATE_LIMIT_MAX, isTest ? 100_000 : 300),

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

  /**
   * Aplicar as migrações ao abrir o banco.
   *
   * Ligado por padrão, que é o certo num servidor que sobe uma vez. Numa
   * hospedagem serverless, onde cada partida a frio abre o banco de novo,
   * isso vira um `CREATE TABLE IF NOT EXISTS` por requisição fria — trabalho
   * inútil no caminho de quem está esperando a tela carregar. Lá se desliga
   * com RUN_MIGRATIONS=false, e o esquema se aplica uma vez, de fora, com
   * `npm run migrate`.
   */
  runMigrations: bool(env.RUN_MIGRATIONS, true),
  localDbDir: env.LOCAL_DB_DIR ?? path.resolve(process.cwd(), '.banco-local'),

  /**
   * A MANUTENÇÃO QUE RODA SOZINHA (expurgo das remoções vencidas).
   *
   * Sem isto, o expurgo só acontecia quando alguém abria a tela e tocava
   * "rodar agora" — e "removido é removido" virava promessa vazia. Como não
   * há processo vivo numa função de borda, o batimento pega carona nas
   * requisições que já chegam; o banco é quem guarda a hora da última corrida
   * (ver `src/automations/manutencao.ts`).
   *
   * Desligada nos testes por padrão: cada arquivo de teste tem o seu banco, e
   * uma limpeza correndo por baixo tiraria a previsibilidade deles. O teste
   * que prova a manutenção a liga de propósito.
   */
  manutencaoAutomatica: bool(env.MANUTENCAO_AUTOMATICA, !isTest),
  /** Minutos entre uma limpeza e outra. */
  manutencaoIntervaloMinutos: int(env.MANUTENCAO_INTERVALO_MINUTOS, 60),
  /** Depois de quantos minutos uma limpeza pendurada é dada como morta. */
  manutencaoExpiracaoMinutos: int(env.MANUTENCAO_EXPIRACAO_MINUTOS, 15),
  /**
   * Teto de fotos apagadas por corrida. Existe porque a limpeza acontece
   * DENTRO da requisição de alguém: o que passar do teto fica na fila para a
   * corrida seguinte, e ninguém espera por uma faxina grande.
   */
  manutencaoMaxFotos: int(env.MANUTENCAO_MAX_FOTOS, 20),
  /**
   * Por quantos dias o PDF importado fica guardado.
   *
   * O arquivo existe para conferir a transcrição contra a fonte, e isso
   * acontece nos primeiros dias. Passado o prazo, o que sobra é o documento
   * de OUTRA pessoa (nome, idade, às vezes a foto do rosto) parado num banco,
   * sem finalidade — e sem finalidade não há base legal para guardar. A linha
   * da importação fica; os bytes saem.
   */
  pdfDoPlanoDias: int(env.PDF_DO_PLANO_DIAS, 180),
  /** Teto de PDFs expurgados por corrida, pelo mesmo motivo do teto de fotos. */
  pdfDoPlanoMaxPorCorrida: int(env.PDF_DO_PLANO_MAX, 50),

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

  /**
   * Os endereços de navegador autorizados, em LISTA separada por vírgula.
   *
   * Um só era o bastante enquanto houve um só site. Quando o site mudou de
   * hospedagem, trocar o endereço aqui derrubou o anterior no mesmo instante.
   * Ver `src/cors.ts`.
   */
  corsOrigins: listaDeOrigens(env.CORS_ORIGIN ?? ''),
  /**
   * O valor CRU, como foi configurado. Serve para `problemasNasOrigens()`
   * poder dizer "você escreveu X, o navegador manda Y" na subida — depois da
   * normalização não há mais como saber o que a pessoa digitou.
   */
  corsOriginBruto: env.CORS_ORIGIN ?? '',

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

  /**
   * Peso em tendência (spec 09).
   *
   * Média móvel exponencial sobre as pesagens. A meia-vida é uma escolha
   * arbitrária dentro de uma faixa razoável — fica aqui, num lugar só, para
   * o nutricionista ajustar depois de ver dados reais, sem publicar código.
   */
  weightTrend: {
    /** Dias para uma pesagem perder metade do seu peso no cálculo. */
    halfLifeDays: float(env.WEIGHT_TREND_HALF_LIFE_DAYS, 7),
    /** Intervalo entre pesagens que REINICIA a tendência. */
    resetGapDays: int(env.WEIGHT_TREND_RESET_GAP_DAYS, 21),
    /** Abaixo disto não há tendência: a tela mostra o valor cru. */
    minPoints: int(env.WEIGHT_TREND_MIN_POINTS, 3),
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
