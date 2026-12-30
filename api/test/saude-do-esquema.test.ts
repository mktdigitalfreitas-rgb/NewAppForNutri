/**
 * O `/health` tem de saber se o banco serve ESTE código.
 *
 * **O defeito que estes testes seguram.** Com as migrações 11 e 12 fora do
 * banco, a API subia normal e o `/health` respondia
 * `{"ok":true,"database":"ok"}`. Mas `listMealLogs`, `dayTotals` e
 * `adherenceForRange` quebram com `column "deleted_at" does not exist` — ou
 * seja, nenhuma tela do aplicativo funcionava, e o único endereço que existe
 * para diagnosticar a implantação jurava que estava tudo bem. Esse é o
 * caminho mais caro que um defeito pode tomar: o dono descobrindo pelo
 * telefone do paciente.
 *
 * Cada teste aqui monta um banco PARCIALMENTE migrado (é o estado real de
 * produção antes de alguém aplicar a migração nova) e exige que a resposta
 * diga o que falta.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import {
  avisoDeEsquema,
  conferirEsquema,
  createPgliteDb,
  loadMigrations,
  runMigrations,
  type Db,
} from '../src/db/index.js';

const ULTIMA = Math.max(...loadMigrations().map((m) => m.version));

const abertos: Array<{ close: () => Promise<void> }> = [];

afterEach(async () => {
  while (abertos.length > 0) await abertos.pop()!.close();
});

/** Um banco migrado só até `ate` (sem `ate`, nem a tabela de controle existe). */
async function banco(ate?: number): Promise<Db> {
  const db = await createPgliteDb();
  abertos.push({ close: () => db.close() });
  if (ate !== undefined) await runMigrations(db, { ate });
  return db;
}

async function saude(db: Db): Promise<any> {
  const app = await buildApp({ db, logger: false, corsOrigins: ['https://exemplo.test'] });
  abertos.push({ close: () => app.close() });
  const resposta = await app.inject({ method: 'GET', url: '/health' });
  return { status: resposta.statusCode, body: resposta.json() };
}

describe('conferirEsquema', () => {
  it('banco em dia: ok, sem nada faltando', async () => {
    const estado = await conferirEsquema(await banco(ULTIMA));
    expect(estado).toMatchObject({ ok: true, exigida: ULTIMA, aplicada: ULTIMA, faltando: [] });
    expect(avisoDeEsquema(estado)).toBeNull();
  });

  it('banco sem as duas últimas migrações: diz exatamente quais faltam', async () => {
    const estado = await conferirEsquema(await banco(ULTIMA - 2));
    expect(estado.ok).toBe(false);
    expect(estado.aplicada).toBe(ULTIMA - 2);
    expect(estado.faltando).toEqual([ULTIMA - 1, ULTIMA]);
    expect(avisoDeEsquema(estado)).toContain(String(ULTIMA));
  });

  it('banco vazio, sem nem a tabela de controle: falta tudo', async () => {
    const estado = await conferirEsquema(await banco());
    expect(estado.ok).toBe(false);
    expect(estado.aplicada).toBeNull();
    expect(estado.faltando).toHaveLength(loadMigrations().length);
  });
});

describe('o /health com o banco atrás do código', () => {
  it('em dia: ok true, database ok, e diz qual versão está no ar', async () => {
    const { status, body } = await saude(await banco(ULTIMA));
    expect(status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.database).toBe('ok');
    expect(body.esquema).toMatchObject({ exigida: ULTIMA, aplicada: ULTIMA, faltando: [] });
    expect(body.esquemaAvisos).toEqual([]);
  });

  /**
   * O caso exato do achado: sem a migração 11 o diário, o total do dia e a
   * aderência quebram. Antes: `{"ok":true,"database":"ok"}`.
   */
  it('sem a migração que o código exige: NÃO diz que está tudo bem', async () => {
    const db = await banco(10);
    const { body } = await saude(db);
    expect(body.ok).toBe(false);
    expect(body.database).toBe('esquema-desatualizado');
    expect(body.esquema.faltando).toContain(11);
    expect(body.esquemaAvisos[0]).toContain('11');
    expect(body.esquemaAvisos[0]).toContain('migrate');
  });

  it('e a tela que depende dela realmente quebra — não é alarme falso', async () => {
    const db = await banco(10);
    await expect(
      db.all('SELECT id FROM meal_logs WHERE deleted_at IS NULL'),
    ).rejects.toThrow(/deleted_at/);
  });

  /**
   * As migrações podem ser aplicadas com a API no ar — é o que o dono vai
   * fazer. O `/health` tem de ficar verde sozinho, sem reiniciar o processo:
   * por isso o esquema é consultado a cada chamada, e não guardado da subida.
   */
  it('fica verde assim que as migrações são aplicadas, sem reiniciar', async () => {
    const db = await banco(10);
    const app = await buildApp({ db, logger: false, corsOrigins: ['https://exemplo.test'] });
    abertos.push({ close: () => app.close() });

    const antes = (await app.inject({ method: 'GET', url: '/health' })).json();
    expect(antes.ok).toBe(false);

    await runMigrations(db);

    const depois = (await app.inject({ method: 'GET', url: '/health' })).json();
    expect(depois.ok).toBe(true);
    expect(depois.database).toBe('ok');
    expect(depois.esquema.faltando).toEqual([]);
  });
});

/**
 * O banco À FRENTE do código.
 *
 * É o caso de VOLTAR ATRÁS: publica-se a versão nova, ela dá problema,
 * reverte-se o código — e o banco fica com migrações que esta versão não
 * conhece. Antes não havia estado nenhum para isso: `faltando` ficava vazio,
 * o `/health` dizia verde e calava. As telas de fato funcionam (as migrações
 * deste sistema só acrescentam), então `ok` continua verdadeiro — mas quem
 * está depurando precisa saber que o banco não é o que este código escreveu,
 * ou procura o defeito no lugar errado.
 */
describe('o /health com o banco à frente do código', () => {
  async function bancoAdiantado(): Promise<Db> {
    const db = await banco(ULTIMA);
    await db.run(
      `INSERT INTO schema_migrations (version, name) VALUES (@v, 'de uma versão futura')`,
      { v: ULTIMA + 1 },
    );
    return db;
  }

  it('diz que está à frente, e quais versões sobram', async () => {
    const { body } = await saude(await bancoAdiantado());
    expect(body.database).toBe('esquema-a-frente');
    expect(body.esquema.adiante).toEqual([ULTIMA + 1]);
    expect(body.esquema.faltando).toEqual([]);
  });

  it('mas NÃO é alarme: as telas funcionam, então ok continua verdadeiro', async () => {
    const { body } = await saude(await bancoAdiantado());
    expect(body.ok).toBe(true);
    expect(body.esquemaAvisos[0]).toContain('À FRENTE');
    expect(body.esquemaAvisos[0]).toContain(String(ULTIMA + 1));
  });

  it('banco em dia não inventa versão adiante', async () => {
    const { body } = await saude(await banco(ULTIMA));
    expect(body.database).toBe('ok');
    expect(body.esquema.adiante).toEqual([]);
    expect(body.problemas).toEqual([]);
  });
});

/**
 * O defeito que custou vinte minutos: o `/health` dizia `database: "erro"` e
 * jogava fora o motivo. Agora o motivo sai no corpo, higienizado.
 */
describe('o /health quando o banco realmente não responde', () => {
  /** Um banco que recusa tudo, com uma mensagem cheia de coisa que não pode sair. */
  function bancoQuebrado(): Db {
    const explode = async (): Promise<never> => {
      const erro = new Error(
        'connection to server at "db.abcdefgh.supabase.co" (10.1.2.3), port 5432 failed: ' +
          'password authentication failed for user "postgres"',
      );
      (erro as unknown as Record<string, unknown>).code = 'ECONNREFUSED';
      throw erro;
    };
    return {
      all: explode,
      get: explode,
      run: explode,
      tx: explode,
      close: async () => {},
    } as unknown as Db;
  }

  it('diz que o banco não respondeu, e por quê', async () => {
    const { status, body } = await saude(bancoQuebrado());
    expect(status).toBe(200);
    expect(body.ok).toBe(false);
    expect(body.database).toBe('erro');
    expect(body.problemas).toHaveLength(1);
    expect(body.problemas[0].onde).toBe('banco');
    expect(body.problemas[0].codigo).toBe('ECONNREFUSED');
    expect(body.problemas[0].resumo).toContain('authentication failed');
  });

  it('e o motivo não leva máquina, endereço nem nome de usuário junto', async () => {
    const { body } = await saude(bancoQuebrado());
    const resumo: string = body.problemas[0].resumo;
    expect(resumo).not.toContain('supabase.co');
    expect(resumo).not.toContain('10.1.2.3');
    expect(resumo).not.toContain('postgres');
  });
});
