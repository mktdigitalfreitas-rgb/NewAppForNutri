/**
 * O log do servidor não pode carregar dado de paciente.
 *
 * Achado do ataque local da Rodada 3 (L1). Duas refeições com a mesma foto
 * estouravam o `UNIQUE` de `meal_logs.photo_file`; o erro do Postgres caía
 * no tradutor genérico e o log recebia
 * `Key (photo_file)=(0a62159f-….png) already exists` — o nome do arquivo é
 * a chave que dá acesso à imagem da paciente.
 *
 * Os dois testes cobram as duas metades da correção:
 *  - a rota recusa a refeição duplicada com 400 e uma frase em português,
 *    antes de o banco reclamar (falhava com 500);
 *  - `erroParaLog` apaga os campos do `pg` que carregam valor de linha,
 *    para o próximo `UNIQUE` não repetir a história.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { erroParaLog } from '../../src/security/logs.js';
import {
  chamar,
  criarApp,
  criarNutricionista,
  criarPaciente,
  PNG_1X1,
  type Harness,
  type Nutricionista,
  type Paciente,
} from '../apoio.js';

let h: Harness;
let ana: Nutricionista;
let paciente: Paciente;

beforeAll(async () => {
  h = await criarApp();
  ana = await criarNutricionista(h.app, 'ana@exemplo.com');
  paciente = await criarPaciente(h.app, ana, { email: 'paciente-log@exemplo.com' });
});

afterAll(async () => {
  await h.close();
});

describe('erro não vaza dado para o log', () => {
  it('salvar a mesma foto duas vezes é 400 em português, não 500', async () => {
    const envio = await chamar(h.app, 'POST', '/me/analyze-photo', {
      token: paciente.token,
      body: { imageBase64: PNG_1X1, mediaType: 'image/png' },
    });
    expect(envio.status).toBe(200);
    const arquivo: string = envio.body.photoFile;

    const primeira = await chamar(h.app, 'POST', '/me/meals', {
      token: paciente.token,
      body: { title: 'almoço', photoFile: arquivo },
    });
    expect(primeira.status).toBe(201);

    const segunda = await chamar(h.app, 'POST', '/me/meals', {
      token: paciente.token,
      body: { title: 'almoço de novo', photoFile: arquivo },
    });
    expect(segunda.status).toBe(400);
    expect(segunda.body.message).toBe('Esta foto já está em outra refeição.');

    // E o mesmo pela rota da análise.
    const terceira = await chamar(h.app, 'POST', '/me/meals/from-analysis', {
      token: paciente.token,
      body: { title: 'x', photoFile: arquivo, estimatedItems: [], items: [] },
    });
    expect(terceira.status).toBe(400);
  });

  it('erroParaLog apaga os campos do Postgres que carregam valor de linha', () => {
    const erroDoPg = Object.assign(
      new Error('duplicate key value violates unique constraint "uq_meal_logs_photo_file"'),
      {
        code: '23505',
        constraint: 'uq_meal_logs_photo_file',
        table: 'meal_logs',
        detail: 'Key (photo_file)=(0a62159f-e919-4e61-a5f0-c04c0dfe5e1d.png) already exists.',
        where: 'linha com fulana@exemplo.com',
      },
    );

    const limpo = JSON.stringify(erroParaLog(erroDoPg));
    expect(limpo).not.toContain('0a62159f');
    expect(limpo).not.toContain('fulana@exemplo.com');
    // O que serve para diagnosticar continua lá.
    expect(limpo).toContain('23505');
    expect(limpo).toContain('uq_meal_logs_photo_file');
    expect(limpo).toContain('meal_logs');
  });

  it('o que não é Error não é copiado inteiro para o log', () => {
    expect(erroParaLog({ segredo: 'token-da-paciente' })).toEqual({ type: 'object' });
  });
});
