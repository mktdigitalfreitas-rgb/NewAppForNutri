import { closeSync, mkdirSync, openSync, readFileSync, rmSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';
import { config } from '../config.js';
import { MIGRATIONS, VERSOES_EXIGIDAS, type Migration } from './migrations.js';

/**
 * Acesso ao PostgreSQL.
 *
 * A interface é propositalmente pequena — `get`, `all`, `run`, transação — e
 * os parâmetros são NOMEADOS (`@nome`) no SQL, traduzidos aqui para a
 * numeração do Postgres (`$1`). Isso mantém as consultas da camada de dados
 * legíveis: o nome aparece junto do valor, e reordenar a consulta não exige
 * reordenar os argumentos.
 *
 * O mesmo adaptador serve a dois motores: `pg` contra o Supabase em produção,
 * e PGlite (Postgres compilado para WebAssembly) nos testes e no
 * desenvolvimento local — mesma semântica, sem servidor nem rede.
 */

/**
 * Por padrão o driver entrega `bigint` (int8) como STRING, para não perder
 * precisão acima de 2^53. Os ids e os COUNT() deste sistema estão muito
 * abaixo disso, e devolvê-los como texto quebraria toda comparação de id.
 * Por isso convertemos para número aqui, uma vez.
 */
pg.types.setTypeParser(pg.types.builtins.INT8, (value: string) => Number(value));
/** NUMERIC também vem como string; as somas da aplicação são float. */
pg.types.setTypeParser(pg.types.builtins.NUMERIC, (value: string) => Number(value));

/**
 * Por padrão o driver transforma `timestamptz` num objeto `Date` do
 * JavaScript. Aqui queremos o texto ISO, por três razões: é o que a API
 * entrega ao app, é comparável e ordenável como string, e é igual nos dois
 * motores — sem isso, o mesmo código receberia `Date` e o tipo declarado
 * (`string`) seria mentira.
 */
const isoTimestamp = (value: string): string => new Date(value).toISOString();
pg.types.setTypeParser(pg.types.builtins.TIMESTAMPTZ, isoTimestamp);
pg.types.setTypeParser(pg.types.builtins.TIMESTAMP, isoTimestamp);

export type QueryParams = Record<string, unknown> | unknown[] | undefined;

export interface Db {
  all<T>(sql: string, params?: QueryParams): Promise<T[]>;
  /** Primeira linha, ou `undefined`. */
  get<T>(sql: string, params?: QueryParams): Promise<T | undefined>;
  /** Executa e devolve quantas linhas foram afetadas. */
  run(sql: string, params?: QueryParams): Promise<number>;
  /** Roda a função dentro de uma transação; desfaz tudo se ela lançar. */
  tx<T>(fn: (db: Db) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/** O mínimo que um motor precisa expor para este adaptador funcionar. */
interface Queryable {
  query(
    text: string,
    values: unknown[],
  ): Promise<{ rows: unknown[]; rowCount?: number | null; affectedRows?: number }>;
}

/**
 * Traduz `@nome` para `$1`, `$2`… na ordem da primeira aparição, e monta a
 * lista de valores correspondente. Um nome repetido reaproveita o mesmo
 * número, então citar `@patientId` três vezes passa o valor uma só.
 *
 * Os dois-pontos de um cast (`::int`, `::float8`) não têm `@`, então passam
 * intactos.
 */
export function compileQuery(
  sql: string,
  params?: QueryParams,
): { text: string; values: unknown[] } {
  if (!params) return { text: sql, values: [] };
  if (Array.isArray(params)) return { text: sql, values: params };

  const values: unknown[] = [];
  const positions = new Map<string, number>();
  const text = sql.replace(/@([A-Za-z_][A-Za-z0-9_]*)/g, (_match, name: string) => {
    let position = positions.get(name);
    if (position === undefined) {
      if (!(name in params)) {
        throw new Error(`Parâmetro @${name} não foi informado para a consulta.`);
      }
      values.push(params[name]);
      position = values.length;
      positions.set(name, position);
    }
    return `$${position}`;
  });
  return { text, values };
}

function adapt(engine: Queryable, closeFn: () => Promise<void>, txFn: Db['tx']): Db {
  return {
    async all<T>(sql: string, params?: QueryParams): Promise<T[]> {
      const { text, values } = compileQuery(sql, params);
      const result = await engine.query(text, values);
      return result.rows as T[];
    },
    async get<T>(sql: string, params?: QueryParams): Promise<T | undefined> {
      const { text, values } = compileQuery(sql, params);
      const result = await engine.query(text, values);
      return (result.rows[0] as T | undefined) ?? undefined;
    },
    async run(sql: string, params?: QueryParams): Promise<number> {
      const { text, values } = compileQuery(sql, params);
      const result = await engine.query(text, values);
      return result.rowCount ?? result.affectedRows ?? 0;
    },
    tx: txFn,
    close: closeFn,
  };
}

const nestedTransaction: Db['tx'] = async () => {
  throw new Error('Transação aninhada não é suportada.');
};

// ---------------------------------------------------------------------------
// Produção: Supabase via `pg`

export function createPostgresDb(connectionString = config.databaseUrl): Db {
  if (!connectionString) {
    throw new Error('DATABASE_URL não definida. Veja .env.example.');
  }

  const pool = new pg.Pool({
    connectionString,
    // O pooler do Supabase no plano gratuito tem poucas conexões; um pool
    // pequeno evita esgotá-las quando houver mais de um processo da API.
    max: config.databasePoolMax,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 15_000,
    ssl: /localhost|127\.0\.0\.1/.test(connectionString)
      ? undefined
      : { rejectUnauthorized: false },
  });

  const tx: Db['tx'] = async (fn) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const inner = adapt(client as unknown as Queryable, async () => {}, nestedTransaction);
      const result = await fn(inner);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  };

  return adapt(pool as unknown as Queryable, () => pool.end(), tx);
}

// ---------------------------------------------------------------------------
// Testes e desenvolvimento local: PGlite

interface PgliteEngine {
  query: (
    text: string,
    values: unknown[],
  ) => Promise<{ rows: unknown[]; affectedRows?: number }>;
  exec: (text: string) => Promise<unknown>;
}

/**
 * O PGlite usa o protocolo estendido em `query()`, que aceita UMA instrução
 * por vez. As migrações são blocos com várias — por isso, quando não há
 * parâmetros e o texto tem mais de uma instrução, passamos por `exec()`.
 */
function pgliteQueryable(engine: PgliteEngine): Queryable {
  return {
    async query(text, values) {
      if (values.length === 0 && /;\s*\S/.test(text)) {
        await engine.exec(text);
        return { rows: [], affectedRows: 0 };
      }
      return engine.query(text, values);
    },
  };
}

/**
 * A TRAVA do banco local, e a armadilha de operação que ela existe para
 * fechar.
 *
 * O PGlite é Postgres dentro do processo: cada processo abre o diretório, lê
 * as páginas para a memória dele e escreve de volta. Dois processos no mesmo
 * diretório não dão erro nenhum — e é aí que mora a armadilha. Com a API no
 * ar, `npm run seed` abria o mesmo diretório, semeava, imprimia a lista de
 * senhas e saía **dizendo que deu certo**: o processo da API não via nada
 * daquilo e, no primeiro flush dele, passava por cima. A pessoa vai para o
 * celular, entra com a senha impressa na tela e não existe conta nenhuma —
 * e passa a próxima hora procurando o defeito no aplicativo.
 *
 * Então o segundo processo é RECUSADO, com a frase que diz o que fazer. A
 * trava é um arquivo com o pid; se o pid não estiver mais vivo (a API foi
 * morta com -9, a máquina reiniciou), a trava é velha e é tomada sem
 * perguntar — senão o conserto vira "apague este arquivo escondido".
 *
 * Nada disto vale para os testes: eles abrem o banco EM MEMÓRIA, sem
 * diretório, e cada arquivo de teste tem o seu.
 */
const TRAVAS_DESTE_PROCESSO = new Set<string>();

function vivo(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (erro) {
    // EPERM: existe, mas é de outro usuário. Existir é o que importa.
    return (erro as NodeJS.ErrnoException).code === 'EPERM';
  }
}

function tomarATrava(dataDir: string): () => void {
  const caminho = join(dataDir, '.em-uso.json');
  mkdirSync(dataDir, { recursive: true });

  const escrever = (): void => {
    const arquivo = openSync(caminho, 'w');
    try {
      writeSync(
        arquivo,
        JSON.stringify({ pid: process.pid, desde: new Date().toISOString() }),
      );
    } finally {
      closeSync(arquivo);
    }
  };

  try {
    // 'wx' falha se o arquivo já existir — sem corrida entre ler e escrever.
    const arquivo = openSync(caminho, 'wx');
    writeSync(arquivo, JSON.stringify({ pid: process.pid, desde: new Date().toISOString() }));
    closeSync(arquivo);
  } catch (erro) {
    if ((erro as NodeJS.ErrnoException).code !== 'EEXIST') throw erro;
    let dono: { pid?: number; desde?: string } = {};
    try {
      dono = JSON.parse(readFileSync(caminho, 'utf8')) as typeof dono;
    } catch {
      dono = {};
    }
    if (dono.pid !== undefined && dono.pid !== process.pid && vivo(dono.pid)) {
      throw new Error(
        `O banco local (${dataDir}) já está aberto por outro processo ` +
          `(pid ${dono.pid}, desde ${dono.desde ?? 'sabe-se lá quando'}).\n` +
          'Dois processos no mesmo banco embutido não dão erro: o segundo ' +
          'escreve, diz que deu certo, e o primeiro passa por cima.\n' +
          'Pare a API (Ctrl+C) e rode de novo — ou use um banco de verdade ' +
          'em DATABASE_URL, que aceita os dois ao mesmo tempo.',
      );
    }
    // Trava velha (dono morto, ou este mesmo processo): toma e segue.
    escrever();
  }

  TRAVAS_DESTE_PROCESSO.add(caminho);
  return () => {
    if (!TRAVAS_DESTE_PROCESSO.delete(caminho)) return;
    rmSync(caminho, { force: true });
  };
}

/**
 * Postgres em WebAssembly, no próprio processo. Sem `dataDir` fica em
 * memória (é o que os testes usam); com `dataDir`, grava em disco, que é o
 * desenvolvimento local sem instalar banco nenhum.
 */
export async function createPgliteDb(dataDir?: string): Promise<Db> {
  const soltarATrava = dataDir ? tomarATrava(dataDir) : () => {};
  const { PGlite, types } = await import('@electric-sql/pglite');
  const client = await PGlite.create(dataDir, {
    // Mesma conversão do `pg`: int8 e numeric como número, não string.
    parsers: {
      [types.INT8]: (value: string) => Number(value),
      [types.NUMERIC]: (value: string) => Number(value),
      [types.TIMESTAMPTZ]: isoTimestamp,
      [types.TIMESTAMP]: isoTimestamp,
    },
  });

  const tx: Db['tx'] = async (fn) =>
    client.transaction(async (transaction) => {
      const inner = adapt(
        pgliteQueryable(transaction as unknown as PgliteEngine),
        async () => {},
        nestedTransaction,
      );
      return fn(inner);
    }) as Promise<never>;

  /**
   * A trava sai junto com o banco, inclusive quando o processo é
   * interrompido no terminal — sem isto, um Ctrl+C deixaria o arquivo para
   * trás e o próximo `npm run dev` recusaria abrir por causa de um pid que
   * não existe mais. (O pid morto seria tomado de qualquer forma; isto evita
   * a dúvida.)
   */
  if (dataDir) {
    const aoSair = (): void => soltarATrava();
    process.once('exit', aoSair);
    process.once('SIGINT', () => {
      aoSair();
      process.exit(130);
    });
    process.once('SIGTERM', () => {
      aoSair();
      process.exit(143);
    });
  }

  return adapt(
    pgliteQueryable(client as unknown as PgliteEngine),
    async () => {
      try {
        await client.close();
      } finally {
        soltarATrava();
      }
    },
    tx,
  );
}

// ---------------------------------------------------------------------------
// Migrações

/** Lê os arquivos .sql ao lado deste módulo, em ordem de nome. */
export function loadMigrations(): Migration[] {
  if (MIGRATIONS.length === 0) {
    // Nunca é um estado legítimo, e em silêncio seria pior: o servidor
    // subiria dizendo que o banco está em dia sem ter criado tabela nenhuma.
    throw new Error('Nenhuma migração encontrada — o código foi empacotado errado.');
  }
  return [...MIGRATIONS].sort((a, b) => a.version - b.version);
}

/**
 * Aplica, em transação, as migrações ainda não registradas. Subir a API duas
 * vezes é seguro: o que já foi aplicado é pulado.
 */
export async function runMigrations(
  db: Db,
  opcoes: { ate?: number } = {},
): Promise<number[]> {
  await db.run(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version    integer     PRIMARY KEY,
    name       text        NOT NULL,
    applied_at timestamptz NOT NULL DEFAULT now()
  )`);

  const applied = new Set(
    (await db.all<{ version: number }>('SELECT version FROM schema_migrations')).map((row) =>
      Number(row.version),
    ),
  );

  const run: number[] = [];
  for (const migration of loadMigrations()) {
    if (applied.has(migration.version)) continue;
    // `ate` existe para os testes do /health, que precisam de um banco
    // PARCIALMENTE migrado — o estado real de produção antes de alguém
    // aplicar a migração nova.
    if (opcoes.ate !== undefined && migration.version > opcoes.ate) continue;
    await db.tx(async (tx) => {
      await tx.run(migration.sql);
      await tx.run('INSERT INTO schema_migrations (version, name) VALUES (@version, @name)', {
        version: migration.version,
        name: migration.name,
      });
    });
    run.push(migration.version);
  }
  return run;
}

/**
 * Abre o banco e garante que as migrações estão aplicadas.
 *
 * Com DATABASE_URL, conecta no Postgres de verdade (Supabase). Sem ela, e
 * fora de produção, sobe o PGlite gravando em `config.localDbDir`. Em
 * produção a ausência da variável é erro, barrado em assertProductionConfig().
 */
export async function openDatabase(connectionString?: string): Promise<Db> {
  const url = connectionString ?? config.databaseUrl;
  const db = url ? createPostgresDb(url) : await createPgliteDb(config.localDbDir);
  /**
   * RUN_MIGRATIONS vale SEMPRE, com banco de verdade ou com o embutido.
   *
   * Antes era `config.runMigrations || !url`: sem DATABASE_URL a variável era
   * ignorada em silêncio, e `RUN_MIGRATIONS=false` localmente migrava o banco
   * assim mesmo. Inofensivo em produção (lá a URL existe), mas uma variável
   * que não faz o que o nome diz é uma armadilha para quem for depurar o dia
   * em que ela importar. Quem desligar e ficar com o esquema atrasado agora é
   * avisado pelo `/health` e pelo log da subida — ver `conferirEsquema()`.
   */
  if (config.runMigrations) await runMigrations(db);
  return db;
}

// ---------------------------------------------------------------------------
// O esquema que o código EXIGE

export interface EstadoDoEsquema {
  /** Todas as migrações que o código exige estão registradas no banco. */
  ok: boolean;
  /** A maior versão que este código exige. */
  exigida: number;
  /** A maior versão registrada no banco; `null` quando nem a tabela existe. */
  aplicada: number | null;
  /** As versões que faltam, em ordem. */
  faltando: number[];
  /**
   * As versões que o BANCO registra e este código não conhece.
   *
   * É o caso de VOLTAR ATRÁS: publica-se a versão nova, ela dá problema,
   * reverte-se o código — e o banco fica à frente. As telas continuam
   * funcionando (as migrações deste sistema só acrescentam), mas quem está
   * depurando precisa saber que o banco não é o que este código escreveu, ou
   * procura o defeito no lugar errado. Antes não havia como distinguir isso
   * de "tudo em dia": `faltando` ficava vazio e o `/health` dizia verde,
   * calado.
   */
  adiante: number[];
}

/**
 * O banco responde, mas serve este código?
 *
 * **O que isto conserta.** Com `RUN_MIGRATIONS=false` e as migrações não
 * aplicadas, a API subia normal e o `/health` respondia
 * `{"ok":true,"database":"ok"}` — saúde verde num banco onde `listMealLogs`,
 * `dayTotals` e `adherenceForRange` quebram com `column "deleted_at" does not
 * exist`. Ou seja: nenhuma tela do app funcionava e o único lugar que existe
 * para descobrir isso dizia que estava tudo bem. A diferença entre o dono
 * descobrir pelo `/health` depois de publicar e descobrir pelo telefone
 * tocando.
 *
 * A conta é feita pelo REGISTRO (`schema_migrations`), que é a mesma fonte
 * que `runMigrations()` usa para decidir o que aplicar: se as duas
 * discordassem, a migração automática também estaria errada.
 */
export async function conferirEsquema(db: Db): Promise<EstadoDoEsquema> {
  /**
   * A lista vem de `VERSOES_EXIGIDAS`, e NÃO de `loadMigrations()`.
   *
   * No pacote publicado o SQL não viaja junto e `loadMigrations()` lança de
   * propósito — era essa exceção que o `/health` vestia de "o banco não
   * respondeu". Ver o comentário de `VERSOES_EXIGIDAS` em
   * `src/db/migrations.ts`.
   */
  const exigidas = VERSOES_EXIGIDAS;
  if (exigidas.length === 0) {
    throw new Error(
      'Este código não declara nenhuma versão de esquema — foi empacotado errado.',
    );
  }
  const exigida = Math.max(...exigidas);

  let aplicadas: Set<number>;
  try {
    aplicadas = new Set(
      (await db.all<{ version: number }>('SELECT version FROM schema_migrations')).map((row) =>
        Number(row.version),
      ),
    );
  } catch {
    // Nem a tabela de controle existe: banco vazio, ou apontando para outro
    // esquema. Tudo falta.
    return {
      ok: false,
      exigida,
      aplicada: null,
      faltando: [...exigidas].sort((a, b) => a - b),
      adiante: [],
    };
  }

  const faltando = exigidas.filter((versao) => !aplicadas.has(versao)).sort((a, b) => a - b);
  const adiante = [...aplicadas].filter((versao) => versao > exigida).sort((a, b) => a - b);
  const registradas = [...aplicadas];
  return {
    ok: faltando.length === 0,
    exigida,
    aplicada: registradas.length > 0 ? Math.max(...registradas) : null,
    faltando,
    adiante,
  };
}

/** O aviso em português, para o log da subida e para o `/health`. */
export function avisoDeEsquema(estado: EstadoDoEsquema): string | null {
  if (!estado.ok) {
    const lista = estado.faltando.join(', ');
    return (
      `O banco está atrás do código: faltam as migrações ${lista} ` +
      `(o código exige até a ${estado.exigida}; o banco registra ` +
      `${estado.aplicada === null ? 'nenhuma' : `a ${estado.aplicada}`}). ` +
      'As telas que dependem delas vão falhar. Aplique com `npm run migrate`.'
    );
  }
  if (estado.adiante.length > 0) {
    const lista = estado.adiante.join(', ');
    return (
      `O banco está À FRENTE do código: ele registra as migrações ${lista}, ` +
      `que esta versão não conhece (ela exige até a ${estado.exigida}). ` +
      'As telas funcionam — as migrações deste sistema só acrescentam —, mas ' +
      'alguém voltou o código atrás sem voltar o banco. Confira se é isso ' +
      'mesmo antes de procurar defeito em outro lugar.'
    );
  }
  return null;
}
