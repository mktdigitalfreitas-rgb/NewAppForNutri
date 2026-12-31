/**
 * A trava do banco local — a armadilha de operação que mais me pegaria.
 *
 * O PGlite é Postgres DENTRO do processo. Dois processos no mesmo diretório
 * não dão erro nenhum: cada um lê as páginas para a sua memória e escreve de
 * volta por cima do outro. Com a API no ar, `npm run seed` abria o mesmo
 * diretório, semeava, imprimia a lista de senhas e saía dizendo que deu
 * certo — e o processo da API, que nunca viu nada daquilo, passava por cima
 * no primeiro flush. Quem rodou vai para o celular, entra com a senha que
 * acabou de ler na tela, não existe conta nenhuma, e passa a hora seguinte
 * procurando o defeito no aplicativo.
 *
 * Por isso o segundo processo é RECUSADO, e a frase diz o que fazer.
 *
 * Nada disto vale para a suíte: os testes abrem o banco EM MEMÓRIA, sem
 * diretório nenhum, e é por isso que eles continuam rodando em paralelo.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createPgliteDb } from '../src/db/index.js';

let pasta: string | null = null;

afterEach(() => {
  if (pasta) rmSync(pasta, { recursive: true, force: true });
  pasta = null;
});

function pastaNova(): string {
  pasta = mkdtempSync(join(tmpdir(), 'banco-local-'));
  return pasta;
}

const trava = (dir: string): string => join(dir, '.em-uso.json');

describe('dois processos no mesmo banco local', () => {
  it('o segundo é recusado, e a mensagem diz o que fazer', async () => {
    const dir = pastaNova();
    /**
     * Um dono VIVO que não é este processo. O pai desta suíte serve: ele
     * existe de verdade, e a trava não pode se enganar a ponto de aceitar o
     * próprio teste como dono.
     */
    const donoVivo = process.ppid || 1;
    writeFileSync(
      trava(dir),
      JSON.stringify({ pid: donoVivo, desde: new Date().toISOString() }),
    );

    await expect(createPgliteDb(dir)).rejects.toThrow(/já está aberto por outro processo/);
    // A frase precisa dizer o caminho, o pid e a saída — é o que a pessoa lê
    // às onze da noite.
    await expect(createPgliteDb(dir)).rejects.toThrow(new RegExp(String(donoVivo)));
    await expect(createPgliteDb(dir)).rejects.toThrow(/Pare a API/);

    // E a trava do outro continua lá: recusar não é tomar.
    expect(JSON.parse(readFileSync(trava(dir), 'utf8')).pid).toBe(donoVivo);
  });

  it('trava de processo morto é tomada sem perguntar, e devolvida no fim', async () => {
    const dir = pastaNova();
    /**
     * Um pid que não existe mais: é o estado em que a API morta com -9, ou a
     * máquina reiniciada, deixa o diretório. Se a trava velha bloqueasse, o
     * conserto seria "apague este arquivo escondido aqui" — que ninguém
     * adivinha e que vira folclore de projeto.
     */
    writeFileSync(
      trava(dir),
      JSON.stringify({ pid: 0x7f_ff_fe, desde: '2020-01-01T00:00:00.000Z' }),
    );

    const db = await createPgliteDb(dir);
    try {
      expect(JSON.parse(readFileSync(trava(dir), 'utf8')).pid).toBe(process.pid);
      await db.run('CREATE TABLE prova (a integer)');
    } finally {
      await db.close();
    }
    // Fechado o banco, a trava sai — senão o próximo `npm run dev` recusaria
    // abrir por causa de um processo que já terminou.
    expect(() => readFileSync(trava(dir), 'utf8')).toThrow();
  });

  it('sem diretório não há trava nenhuma: é o banco em memória dos testes', async () => {
    const db = await createPgliteDb();
    try {
      await db.run('CREATE TABLE prova (a integer)');
    } finally {
      await db.close();
    }
  });
});
