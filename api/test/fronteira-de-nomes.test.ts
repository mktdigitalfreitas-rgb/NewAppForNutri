/**
 * A fronteira entre a API e o app fala camelCase.
 *
 * Este arquivo existe por causa de um defeito real: `/auth/me` devolvia
 * `accepted_at`, o app lia `acceptedAt`, recebia `undefined` e FECHAVA no
 * aparelho ao formatar essa data. Nenhum teste pegou, porque nenhuma conta de
 * teste tinha aceitado o termo — o campo só existe depois do aceite, então a
 * linha que quebrava nunca era executada.
 *
 * O tipo escrito à mão no app afirmava `acceptedAt`, então o TypeScript ficou
 * satisfeito dos dois lados: cada metade estava coerente consigo mesma e
 * errada em relação à outra. Só um teste que fala com a API de verdade, numa
 * conta que já aceitou o termo, pega isso.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chamar, criarApp, criarNutricionista, type Harness, type Nutricionista } from './apoio.js';

let h: Harness;
let ana: Nutricionista;

beforeAll(async () => {
  h = await criarApp();
  ana = await criarNutricionista(h.app);
});

afterAll(async () => {
  await h.app.close();
});

describe('fronteira de nomes entre a API e o app', () => {
  it('entrega o aceite de termo em camelCase, com a data preenchida', async () => {
    const aceite = await chamar(h.app, 'POST', '/auth/consent', { token: ana.token, body: {} });
    expect(aceite.status).toBe(200);

    const eu = await chamar<{ consents: Array<Record<string, unknown>> }>(h.app, 'GET', '/auth/me', {
      token: ana.token,
    });
    expect(eu.status).toBe(200);
    expect(eu.body.consents.length).toBeGreaterThan(0);

    const primeiro = eu.body.consents[0]!;
    expect(typeof primeiro.acceptedAt).toBe('string');
    expect(primeiro.acceptedAt).not.toBe('');
    // O nome cru da coluna não pode vazar: era exatamente ele que chegava.
    expect(primeiro).not.toHaveProperty('accepted_at');
  });
});
