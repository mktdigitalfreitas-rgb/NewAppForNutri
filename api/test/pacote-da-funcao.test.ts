/**
 * O pacote que a função do Supabase carrega.
 *
 * O que vai para a produção não é `src/` direto: é o módulo único montado por
 * `scripts/empacotar-para-supabase.mjs`. Duas coisas desse empacotamento são
 * invisíveis na máquina e fatais lá:
 *
 *  1. **Nome nu não resolve.** O módulo é carregado por uma URL `data:`, que
 *     não tem mapa de importações. O script já confere isso e falha alto.
 *  2. **`Buffer` não é global.** O runtime expõe `process`, mas não
 *     `Buffer`, e o pacote é código próprio — sem os globais que o Deno
 *     injeta em pacote npm. Foi assim que `GET /photos/:arquivo` respondeu
 *     500 em produção exatamente quando a foto EXISTIA no balde, e o envio de
 *     foto quebrou junto, sem nada no log.
 *  3. **O SQL das migrações não viaja junto**, e com ele ia embora a lista
 *     de versões que o `/health` usa para dizer se o banco serve este
 *     código. `conferirEsquema()` lançava, o `/health` vestia a exceção de
 *     "o banco não respondeu" e produção exibiu
 *     `{"ok":false,"database":"erro"}` por horas com o banco perfeitamente
 *     são, atendendo login e `/patients` ao lado. Nenhuma rota normal
 *     dispara o defeito, porque nenhuma outra chama `conferirEsquema()` — só
 *     carregando o pacote DE VERDADE ele aparece, e é o que o último bloco
 *     deste arquivo faz.
 *
 * O empacotamento custa décimos de segundo, então o teste roda o script de
 * verdade em vez de conferir a intenção dele.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPgliteDb, runMigrations, type Db } from '../src/db/index.js';
import { VERSOES_EXIGIDAS } from '../src/db/migrations.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SAIDA = path.join(RAIZ, 'dist-supabase', 'api-bundle.mjs');
let pacote = '';
const aFechar: Array<() => Promise<unknown>> = [];

beforeAll(() => {
  execFileSync('node', [path.join(RAIZ, 'scripts', 'empacotar-para-supabase.mjs')], {
    cwd: RAIZ,
    stdio: 'pipe',
  });
  pacote = readFileSync(SAIDA, 'utf8');
}, 120_000);

describe('o pacote da função do Supabase', () => {
  it('traz o `Buffer` de `node:buffer`, porque lá ele não é global', () => {
    expect(pacote.startsWith("import { Buffer } from 'node:buffer';")).toBe(true);
  });

  it('usa `Buffer` de fato (se parar de usar, a linha acima pode sair)', () => {
    expect(/\bBuffer\s*\./.test(pacote)).toBe(true);
  });

  it('não deixa nenhum nome de biblioteca sem endereço', () => {
    const nus = [...pacote.matchAll(/\b(?:from|import)\(?"([^"]+)"/g)]
      .map((achado) => achado[1]!)
      .filter((nome) => !nome.startsWith('npm:') && !nome.startsWith('node:'));
    expect(nus).toEqual([]);
  });

  it('não leva segredo nenhum dentro', () => {
    expect(pacote).not.toContain('SUPABASE_SERVICE_ROLE_KEY=');
    expect(pacote).not.toMatch(/eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9/);
  });
});

/**
 * O pacote publicado, CARREGADO e interrogado.
 *
 * Conferir o texto do pacote não bastava: o defeito do `/health` estava num
 * caminho que só existe quando o módulo roda. Aqui o pacote é importado de
 * verdade — com os endereços `npm:` reescritos para nomes nus, que é a única
 * diferença entre este processo e o runtime da função — e perguntado sobre a
 * própria saúde contra um Postgres de verdade (PGlite), migrado até o fim.
 *
 * Se este teste passar e produção discordar, a diferença está no runtime, e
 * não no que empacotamos.
 */
describe('o pacote publicado, rodando', () => {
  let saude: Record<string, any>;
  let db: Db;

  beforeAll(async () => {
    /**
     * `npm:fastify@5.12.8` → `fastify`. O arquivo precisa ficar DENTRO de
     * `api/`, senão a resolução de módulos do Node não acha `node_modules`.
     */
    const paraNode = path.join(RAIZ, 'dist-supabase', 'api-bundle.node.mjs');
    writeFileSync(
      paraNode,
      pacote
        .replace(/"npm:(@[^/"]+\/[^"@]+)@[^"]*"/g, '"$1"')
        .replace(/"npm:([^"@]+)@[^"]*"/g, '"$1"'),
    );

    db = await createPgliteDb();
    await runMigrations(db);
    const modulo = await import(pathToFileURL(paraNode).href);
    const app = await modulo.buildApp({ db, logger: false });
    aFechar.push(() => app.close());
    const resposta = await app.inject({ method: 'GET', url: '/health' });
    saude = resposta.json();
  }, 120_000);

  afterAll(async () => {
    while (aFechar.length > 0) await aFechar.pop()!();
    await db?.close();
  });

  /**
   * O teste que faltava. Antes deste conserto ele falharia com
   * `{"ok":false,"database":"erro","esquema":null}` — exatamente o que
   * produção devolveu.
   */
  it('diz que está SÃO contra um banco são', () => {
    expect(saude.database).toBe('ok');
    expect(saude.ok).toBe(true);
    expect(saude.problemas).toEqual([]);
  });

  it('e sabe qual esquema este código exige, mesmo sem o SQL dentro', () => {
    expect(saude.esquema).not.toBeNull();
    expect(saude.esquema.exigida).toBe(Math.max(...VERSOES_EXIGIDAS));
    expect(saude.esquema.faltando).toEqual([]);
  });

  it('não leva o SQL das migrações junto (são 16 KB que não servem lá)', () => {
    expect(pacote).not.toContain('CREATE TABLE IF NOT EXISTS users');
  });
});
