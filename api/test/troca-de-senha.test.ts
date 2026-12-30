/**
 * O campo "senha atual" deixou de ser decorativo no primeiro acesso.
 *
 * O defeito: a tela do primeiro acesso mostra o campo e o envia, mas o
 * servidor só conferia a senha atual quando `must_change_password` era 0 — ou
 * seja, nunca no primeiro acesso. A pessoa digitava qualquer coisa no campo e
 * passava. Pedir um dado e não olhar para ele é pior do que não pedir: ensina
 * que o campo não vale nada, e foi assim que a `verifyPassword` ficou fora do
 * caminho mais usado do app.
 *
 * A regra agora: **se o campo vier preenchido, ele tem de bater** — no
 * primeiro acesso e depois dele. Vir vazio continua valendo no primeiro
 * acesso, porque quem está ali acabou de provar que tinha a provisória: foi
 * com ela que entrou.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  chamar,
  criarApp,
  criarNutricionista,
  criarPaciente,
  type Harness,
  type Nutricionista,
} from './apoio.js';

describe('trocar a senha no primeiro acesso', () => {
  let h: Harness;
  let nutri: Nutricionista;

  beforeAll(async () => {
    h = await criarApp();
    nutri = await criarNutricionista(h.app, 'ana.senha@exemplo.com');
  });

  afterAll(async () => {
    await h.close();
  });

  it('senha atual ERRADA é recusada, mesmo no primeiro acesso', async () => {
    const paciente = await criarPaciente(h.app, nutri, { email: 'errada@exemplo.com' });
    const r = await chamar(h.app, 'POST', '/auth/change-password', {
      token: paciente.token,
      body: { currentPassword: 'chutei-qualquer-coisa', newPassword: 'senha-nova-bem-longa' },
    });
    expect(r.status).toBe(400);
    expect(r.body.message).toContain('senha atual');

    // E a senha NÃO mudou: a provisória continua entrando.
    const entrada = await chamar(h.app, 'POST', '/auth/login', {
      body: { email: paciente.email, password: paciente.senhaTemporaria },
    });
    expect(entrada.status).toBe(200);
  });

  it('senha atual CERTA passa e troca', async () => {
    const paciente = await criarPaciente(h.app, nutri, { email: 'certa@exemplo.com' });
    const r = await chamar(h.app, 'POST', '/auth/change-password', {
      token: paciente.token,
      body: { currentPassword: paciente.senhaTemporaria, newPassword: 'senha-nova-bem-longa' },
    });
    expect(r.status).toBe(200);

    const entrada = await chamar(h.app, 'POST', '/auth/login', {
      body: { email: paciente.email, password: 'senha-nova-bem-longa' },
    });
    expect(entrada.status).toBe(200);
  });

  it('campo vazio continua valendo no primeiro acesso (quem entrou já provou a provisória)', async () => {
    const paciente = await criarPaciente(h.app, nutri, { email: 'vazia@exemplo.com' });
    const r = await chamar(h.app, 'POST', '/auth/change-password', {
      token: paciente.token,
      // É o que o app manda quando a tela não coleta o campo: string vazia.
      body: { currentPassword: '', newPassword: 'senha-nova-bem-longa' },
    });
    expect(r.status).toBe(200);
  });

  it('depois do primeiro acesso, a senha atual volta a ser OBRIGATÓRIA', async () => {
    const paciente = await criarPaciente(h.app, nutri, { email: 'depois@exemplo.com' });
    const primeira = await chamar(h.app, 'POST', '/auth/change-password', {
      token: paciente.token,
      body: { currentPassword: paciente.senhaTemporaria, newPassword: 'primeira-senha-dela' },
    });
    expect(primeira.status).toBe(200);

    const semAtual = await chamar(h.app, 'POST', '/auth/change-password', {
      token: primeira.body.token,
      body: { newPassword: 'segunda-senha-dela' },
    });
    expect(semAtual.status).toBe(400);

    const comAtualErrada = await chamar(h.app, 'POST', '/auth/change-password', {
      token: primeira.body.token,
      body: { currentPassword: 'nao-era-essa', newPassword: 'segunda-senha-dela' },
    });
    expect(comAtualErrada.status).toBe(400);
  });
});
