import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { config } from '../config.js';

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
 * Postgres em WebAssembly, no próprio processo. Sem `dataDir` fica em
 * memória (é o que os testes usam); com `dataDir`, grava em disco, que é o
 * desenvolvimento local sem instalar banco nenhum.
 */
export async function createPgliteDb(dataDir?: string): Promise<Db> {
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

  return adapt(
    pgliteQueryable(client as unknown as PgliteEngine),
    () => client.close(),
    tx,
  );
}

// ---------------------------------------------------------------------------
// Migrações

/** Lê os arquivos .sql ao lado deste módulo, em ordem de nome. */
export function loadMigrations(): Array<{ version: number; name: string; sql: string }> {
  const directory = path.join(import.meta.dirname, 'sql');
  if (!fs.existsSync(directory)) return [];

  return fs
    .readdirSync(directory)
    .filter((file) => file.endsWith('.sql'))
    .sort()
    .map((file) => {
      const match = /^(\d+)[_-](.+)\.sql$/.exec(file);
      if (!match) throw new Error(`Nome de migração inválido: ${file}`);
      return {
        version: Number(match[1]),
        name: match[2]!,
        sql: fs.readFileSync(path.join(directory, file), 'utf8'),
      };
    });
}

/**
 * Aplica, em transação, as migrações ainda não registradas. Subir a API duas
 * vezes é seguro: o que já foi aplicado é pulado.
 */
export async function runMigrations(db: Db): Promise<number[]> {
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
  await runMigrations(db);
  return db;
}
