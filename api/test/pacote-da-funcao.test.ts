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
 *
 * O empacotamento custa décimos de segundo, então o teste roda o script de
 * verdade em vez de conferir a intenção dele.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SAIDA = path.join(RAIZ, 'dist-supabase', 'api-bundle.mjs');
let pacote = '';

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
