/**
 * O expurgo que roda SOZINHO (achado P6, LGPD).
 *
 * **O defeito.** `expurgarRemocoesVencidas` tinha um chamador só:
 * `POST /automations/run`, a nutricionista tocando "rodar agora" na tela. Não
 * havia cron nenhum no repositório. Em produção, portanto, "removido é
 * removido" era mentira — a refeição que a paciente mandou apagar e a foto
 * dela ficariam guardadas, invisíveis, indefinidamente, e a paciente do
 * consultório cuja profissional nunca abre aquela tela nunca teria o dado
 * apagado. Isso é o art. 18 da LGPD, não uma conveniência.
 *
 * **O que estes testes exigem**, nesta ordem de importância:
 *
 *  1. Uma requisição QUALQUER basta — ninguém precisa abrir tela nenhuma.
 *  2. Alcança TODOS os consultórios (é manutenção do servidor, não de um).
 *  3. Não roda a cada requisição, e dois processos ao mesmo tempo não se
 *     atropelam.
 *  4. Uma corrida que morreu no meio é retomada.
 *  5. A FOTO nunca fica órfã: falhou no armazenamento, continua na fila.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { rodarManutencao, SERVICO_DE_EXPURGO } from '../src/automations/manutencao.js';
import { fotosNaFilaDeExclusao, tamanhoDaFilaDeFotos } from '../src/data/remocoes.js';
import { createPgliteDb, runMigrations, type Db } from '../src/db/index.js';
import { createMemoryStorage, type PhotoStorage } from '../src/lib/photos.js';
import {
  chamar,
  criarNutricionista,
  criarPaciente,
  PNG_1X1,
  type Nutricionista,
  type Paciente,
} from './apoio.js';
import type { FastifyInstance } from 'fastify';

const OPCOES = { intervaloMinutos: 60, expiracaoMinutos: 15, maxFotos: 20 };

const fechaveis: Array<() => Promise<void>> = [];
afterEach(async () => {
  while (fechaveis.length > 0) await fechaveis.pop()!();
});

interface Cenario {
  app: FastifyInstance;
  db: Db;
  photos: PhotoStorage;
  nutri: Nutricionista;
  paciente: Paciente;
}

async function cenario(
  opcoes: { manutencaoAutomatica?: boolean; photos?: PhotoStorage } = {},
): Promise<Cenario> {
  const db = await createPgliteDb();
  await runMigrations(db);
  const photos = opcoes.photos ?? createMemoryStorage();
  const app = await buildApp({
    db,
    photos,
    logger: false,
    corsOrigins: ['https://exemplo.test'],
    manutencaoAutomatica: opcoes.manutencaoAutomatica ?? false,
    // Intervalo zero: toda requisição confere. Sem isto, a primeira
    // requisição do cenário (a que cria a nutricionista) consumiria a janela
    // de uma hora e o resto do teste não provaria nada.
    manutencao: { intervaloMinutos: 0, expiracaoMinutos: 15, maxFotos: 20 },
  });
  fechaveis.push(async () => {
    await app.close();
    await db.close();
  });
  const nutri = await criarNutricionista(app, 'ana.auto@exemplo.com');
  const paciente = await criarPaciente(app, nutri, { email: 'p.auto@exemplo.com' });
  return { app, db, photos, nutri, paciente };
}

/** Registra, remove e empurra o prazo para trás: pronto para o expurgo. */
async function removidaEVencida(c: Cenario, p: Paciente = c.paciente): Promise<number> {
  const criada = await chamar(c.app, 'POST', '/me/meals', {
    token: p.token,
    body: { title: 'Almoço', items: [] },
  });
  const id = criada.body.meal.id;
  const removida = await chamar(c.app, 'DELETE', `/me/meals/${id}`, { token: p.token });
  await c.db.run(
    `UPDATE removal_receipts SET undo_until = now() - interval '1 minute' WHERE id = @id`,
    { id: removida.body.recibo.id },
  );
  return id;
}

const existe = async (db: Db, id: number): Promise<boolean> =>
  (await db.get('SELECT id FROM meal_logs WHERE id = @id', { id })) !== undefined;

describe('ninguém precisa abrir tela', () => {
  it('uma requisição qualquer já apaga o que venceu', async () => {
    const c = await cenario({ manutencaoAutomatica: true });
    const id = await removidaEVencida(c);
    expect(await existe(c.db, id)).toBe(true);

    // `/health` é o que um monitor de disponibilidade bate sozinho — mas
    // serve QUALQUER requisição: a do próprio aplicativo também.
    const resposta = await c.app.inject({ method: 'GET', url: '/health' });
    expect(resposta.statusCode).toBe(200);

    expect(await existe(c.db, id)).toBe(false);
  });

  it('com a manutenção desligada, nada acontece sozinho', async () => {
    const c = await cenario({ manutencaoAutomatica: false });
    const id = await removidaEVencida(c);
    await c.app.inject({ method: 'GET', url: '/health' });
    expect(await existe(c.db, id)).toBe(true);
  });

  /**
   * O ponto que a rota do consultório NÃO cobre: `POST /automations/run`
   * expurga só o consultório de quem chamou. A paciente da profissional que
   * nunca toca naquele botão dependia de ninguém.
   */
  it('alcança o consultório cuja nutricionista nunca roda nada', async () => {
    const c = await cenario({ manutencaoAutomatica: true });
    const outraNutri = await criarNutricionista(c.app, 'bia.auto@exemplo.com');
    const dela = await criarPaciente(c.app, outraNutri, { email: 'p.bia.auto@exemplo.com' });

    const meu = await removidaEVencida(c);
    const delaId = await removidaEVencida(c, dela);

    await c.app.inject({ method: 'GET', url: '/health' });

    expect(await existe(c.db, meu)).toBe(false);
    expect(await existe(c.db, delaId)).toBe(false);
  });

  it('não toca no que ainda está dentro do prazo de 72 h', async () => {
    const c = await cenario({ manutencaoAutomatica: true });
    const criada = await chamar(c.app, 'POST', '/me/meals', {
      token: c.paciente.token,
      body: { title: 'Lanche', items: [] },
    });
    await chamar(c.app, 'DELETE', `/me/meals/${criada.body.meal.id}`, {
      token: c.paciente.token,
    });
    await c.app.inject({ method: 'GET', url: '/health' });
    expect(await existe(c.db, criada.body.meal.id)).toBe(true);
  });
});

describe('o relógio compartilhado', () => {
  it('roda uma vez por intervalo, não a cada requisição', async () => {
    const c = await cenario();
    const primeira = await rodarManutencao(c.db, c.photos, OPCOES);
    expect(primeira.rodou).toBe(true);

    const segunda = await rodarManutencao(c.db, c.photos, OPCOES);
    expect(segunda.rodou).toBe(false);

    // Passada a hora, volta a rodar.
    const depois = new Date(Date.now() + 61 * 60_000);
    const terceira = await rodarManutencao(c.db, c.photos, { ...OPCOES, agora: depois });
    expect(terceira.rodou).toBe(true);
  });

  it('dois processos ao mesmo tempo: só um pega o serviço', async () => {
    const c = await cenario();
    const [a, b] = await Promise.all([
      rodarManutencao(c.db, c.photos, OPCOES),
      rodarManutencao(c.db, c.photos, OPCOES),
    ]);
    expect([a.rodou, b.rodou].filter(Boolean)).toHaveLength(1);
  });

  it('corrida que morreu no meio é retomada depois da expiração', async () => {
    const c = await cenario();
    const id = await removidaEVencida(c);

    // O estado de um processo congelado: pegou o serviço e nunca devolveu.
    await c.db.run(
      `INSERT INTO maintenance_jobs (job, started_at) VALUES (@job, now() - interval '20 minutes')
       ON CONFLICT (job) DO UPDATE SET started_at = EXCLUDED.started_at, finished_at = NULL`,
      { job: SERVICO_DE_EXPURGO },
    );

    // Com 15 min de expiração, 20 min pendurado é corrida morta.
    const resultado = await rodarManutencao(c.db, c.photos, OPCOES);
    expect(resultado.rodou).toBe(true);
    expect(await existe(c.db, id)).toBe(false);
  });

  it('corrida pendurada DENTRO da expiração não é roubada', async () => {
    const c = await cenario();
    await c.db.run(
      `INSERT INTO maintenance_jobs (job, started_at) VALUES (@job, now() - interval '2 minutes')
       ON CONFLICT (job) DO UPDATE SET started_at = EXCLUDED.started_at, finished_at = NULL`,
      { job: SERVICO_DE_EXPURGO },
    );
    expect((await rodarManutencao(c.db, c.photos, OPCOES)).rodou).toBe(false);
  });
});

describe('a foto nunca fica órfã', () => {
  /** Uma refeição com foto, removida e vencida. Devolve o nome do arquivo. */
  async function comFotoVencida(c: Cenario): Promise<string> {
    const analise = await chamar(c.app, 'POST', '/me/analyze-photo', {
      token: c.paciente.token,
      body: { imageBase64: PNG_1X1, mediaType: 'image/png' },
    });
    const foto = analise.body.photoFile as string;
    const criada = await chamar(c.app, 'POST', '/me/meals/from-analysis', {
      token: c.paciente.token,
      body: { title: 'Café', photoFile: foto, estimatedItems: [], items: [] },
    });
    const removida = await chamar(c.app, 'DELETE', `/me/meals/${criada.body.meal.id}`, {
      token: c.paciente.token,
    });
    await c.db.run(
      `UPDATE removal_receipts SET undo_until = now() - interval '1 minute' WHERE id = @id`,
      { id: removida.body.recibo.id },
    );
    return foto;
  }

  it('sai do armazenamento e da fila quando dá certo', async () => {
    const c = await cenario({ manutencaoAutomatica: true });
    const foto = await comFotoVencida(c);
    expect(await c.photos.get(foto)).not.toBeNull();

    await c.app.inject({ method: 'GET', url: '/health' });

    expect(await c.photos.get(foto)).toBeNull();
    expect(await tamanhoDaFilaDeFotos(c.db)).toBe(0);
    // E o registro de dona também sai, senão sobra o nome do arquivo no banco.
    const dona = await c.db.get('SELECT file FROM photo_uploads WHERE file = @foto', { foto });
    expect(dona).toBeUndefined();
  });

  /**
   * O caso que a fila existe para cobrir: o armazenamento recusa. Antes era um
   * laço com `try/catch` que só registrava no log — a linha já tinha sido
   * apagada, nada mais apontava para o arquivo, e a foto de comida de uma
   * pessoa identificada ficava no balde para sempre, sem ninguém saber.
   */
  it('armazenamento que falha: continua na fila e some na corrida seguinte', async () => {
    let quebrado = true;
    const memoria = createMemoryStorage();
    const chato: PhotoStorage = {
      kind: 'memoria',
      put: (f, b, m) => memoria.put(f, b, m),
      get: (f) => memoria.get(f),
      remove: async (f) => {
        if (quebrado) throw new Error('o balde recusou');
        await memoria.remove(f);
      },
    };

    const c = await cenario({ photos: chato });
    const foto = await comFotoVencida(c);

    const primeira = await rodarManutencao(c.db, c.photos, OPCOES);
    expect(primeira.rodou).toBe(true);
    // A LINHA saiu (é o que a paciente pediu)...
    expect(primeira.refeicoes).toBe(1);
    // ...mas o arquivo continua lá, e a fila sabe disso.
    expect(primeira.fotosApagadas).toBe(0);
    expect(primeira.fotosNaFila).toBe(1);
    expect(await fotosNaFilaDeExclusao(c.db)).toEqual([foto]);
    expect(await memoria.get(foto)).not.toBeNull();

    const tentativas = await c.db.get<{ attempts: number }>(
      'SELECT attempts, last_error FROM photo_deletions WHERE file = @foto',
      { foto },
    );
    expect(tentativas?.attempts).toBe(1);

    quebrado = false;
    const depois = new Date(Date.now() + 61 * 60_000);
    const segunda = await rodarManutencao(c.db, c.photos, { ...OPCOES, agora: depois });
    expect(segunda.fotosApagadas).toBe(1);
    expect(await memoria.get(foto)).toBeNull();
    expect(await tamanhoDaFilaDeFotos(c.db)).toBe(0);
  });

  it('o teto por corrida deixa o resto para a próxima, sem perder nada', async () => {
    const c = await cenario();
    for (let i = 0; i < 3; i += 1) await comFotoVencida(c);

    const primeira = await rodarManutencao(c.db, c.photos, { ...OPCOES, maxFotos: 2 });
    expect(primeira.fotosApagadas).toBe(2);
    expect(primeira.fotosNaFila).toBe(1);

    const depois = new Date(Date.now() + 61 * 60_000);
    const segunda = await rodarManutencao(c.db, c.photos, {
      ...OPCOES,
      maxFotos: 2,
      agora: depois,
    });
    expect(segunda.fotosApagadas).toBe(1);
    expect(await tamanhoDaFilaDeFotos(c.db)).toBe(0);
  });
});
