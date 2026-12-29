/**
 * Quando o limite de taxa ESTOURA, o que o app recebe?
 *
 * Este arquivo existe por causa de um defeito que só apareceu no ataque
 * local da Rodada 3 — nenhum teste o pegava, porque em teste o teto é alto e
 * a suíte observava apenas *qual balde* cada requisição debitou
 * (`limites.test.ts`), nunca o bloqueio em si.
 *
 * O que eu vi contra a instância local, em `localhost:3999`, mandando 400
 * logins em paralelo:
 *
 * ```
 * HTTP/1.1 500 Internal Server Error
 * x-ratelimit-remaining: 0
 * retry-after: 6
 * {"error":"internal_error","message":"Algo deu errado do nosso lado…"}
 * ```
 *
 * O limitador funcionava — contava, bloqueava e mandava `retry-after`. Mas o
 * `errorResponseBuilder` do `src/app.ts` devolvia um objeto sem
 * `statusCode`, e o tradutor de erros decide pelo `statusCode`: o pedido
 * bloqueado virava **500**, e ainda escrevia uma linha `erro não tratado` no
 * log a cada tentativa.
 *
 * Por que isso importa num app de saúde: a paciente que registra o almoço
 * depressa demais recebe "algo deu errado do nosso lado" em vez de "tente de
 * novo em instantes"; o app não tem como reconhecer o 429 para esperar e
 * repetir; e quem estiver observando o servidor vê um surto de 500 — que é a
 * forma de uma força bruta se parecer exatamente com uma queda da API.
 *
 * Para o teto ser alcançável aqui, o teto virou configuração
 * (`RATE_LIMIT_MAX`, `src/config.ts`). O env é escrito ANTES do import
 * dinâmico, porque `config.ts` lê o ambiente no momento em que é carregado.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.RATE_LIMIT_MAX = '5';

type Harness = { app: any; close: () => Promise<void> };
let h: Harness;

beforeAll(async () => {
  const { criarApp } = await import('../apoio.js');
  h = (await criarApp()) as unknown as Harness;
});

afterAll(async () => {
  await h.close();
  delete process.env.RATE_LIMIT_MAX;
});

describe('resposta do limite de taxa estourado', () => {
  it('devolve 429 e a mensagem de "tente de novo", nunca 500', async () => {
    const respostas: number[] = [];
    for (let i = 0; i < 12; i += 1) {
      const r = await h.app.inject({ method: 'GET', url: '/health' });
      respostas.push(r.statusCode);
    }

    // As primeiras passam, as seguintes são bloqueadas.
    expect(respostas.slice(0, 5)).toEqual([200, 200, 200, 200, 200]);
    expect(respostas.slice(5)).toEqual([429, 429, 429, 429, 429, 429, 429]);
    // E nenhuma, em hipótese alguma, é 500.
    expect(respostas).not.toContain(500);

    const bloqueada = await h.app.inject({ method: 'GET', url: '/health' });
    expect(bloqueada.statusCode).toBe(429);
    expect(bloqueada.json()).toEqual({
      error: 'too_many_requests',
      message: 'Muitas requisições em pouco tempo. Tente de novo em instantes.',
    });
    // O cliente precisa saber quanto esperar.
    expect(Number(bloqueada.headers['retry-after'])).toBeGreaterThan(0);
  });
});
