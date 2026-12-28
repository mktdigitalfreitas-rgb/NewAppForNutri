import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  chamar,
  criarApp,
  criarNutricionista,
  criarPaciente,
  hojeISO,
  type Harness,
  type Nutricionista,
  type Paciente,
} from './apoio.js';

/**
 * Comentar e reagir direto do feed (spec 07).
 *
 * Os critérios de aceite 1, 2, 3 e 5 da spec, no que depende do servidor.
 * O que é de tela — um toque = um comentário, a dica no campo de texto e o
 * conjunto de emojis num arquivo só — está no roteiro de teste manual e no
 * próprio `app/src/funcionalidades/feed/emojis.ts`.
 */
describe('reação e comentário a partir do feed', () => {
  let h: Harness;
  let ana: Nutricionista;
  let bruno: Nutricionista;
  let paciente: Paciente;
  let refeicaoId: number;

  beforeAll(async () => {
    h = await criarApp();
    ana = await criarNutricionista(h.app, 'ana.feed@exemplo.com');
    bruno = await criarNutricionista(h.app, 'bruno.feed@exemplo.com');
    paciente = await criarPaciente(h.app, ana, { email: 'paciente.feed@exemplo.com' });

    const refeicao = await chamar(h.app, 'POST', '/me/meals', {
      token: paciente.token,
      body: {
        date: hojeISO(),
        title: 'Almoço',
        items: [
          { name: 'Arroz', grams: 120, kcal: 154, protein_g: 3, carb_g: 34, fat_g: 0.2, source: 'manual' },
        ],
      },
    });
    expect(refeicao.status).toBe(201);
    refeicaoId = refeicao.body.meal.id;
  });

  afterAll(async () => {
    await h.close();
  });

  it('o feed traz a refeição marcada como sem comentário', async () => {
    const feed = await chamar(h.app, 'GET', '/feed', { token: ana.token });
    const item = feed.body.items.find(
      (i: { kind: string; refId: number }) => i.kind === 'meal' && i.refId === refeicaoId,
    );
    expect(item).toBeDefined();
    expect(item.hasComment).toBe(0);
    expect(item.commentId).toBeNull();
    expect(item.commentEmoji).toBeNull();
  });

  it('um emoji cria o comentário, e o feed passa a devolvê-lo', async () => {
    const enviado = await chamar(
      h.app,
      'POST',
      `/patients/${paciente.id}/meals/${refeicaoId}/comments`,
      { token: ana.token, body: { emoji: '👏' } },
    );
    expect(enviado.status).toBe(201);
    expect(enviado.body.comment.emoji).toBe('👏');
    expect(enviado.body.comment.authorRole).toBe('nutritionist');

    const feed = await chamar(h.app, 'GET', '/feed', { token: ana.token });
    const item = feed.body.items.find(
      (i: { kind: string; refId: number }) => i.kind === 'meal' && i.refId === refeicaoId,
    );
    expect(item.hasComment).toBe(1);
    expect(item.commentEmoji).toBe('👏');
    expect(item.commentId).toBe(enviado.body.comment.id);
  });

  it('o paciente vê o emoji no diário dele', async () => {
    const diario = await chamar(h.app, 'GET', '/me/diary', { token: paciente.token });
    const refeicao = diario.body.meals.find((m: { id: number }) => m.id === refeicaoId);
    expect(refeicao.comments.some((c: { emoji: string }) => c.emoji === '👏')).toBe(true);
  });

  it('tocar o mesmo emoji de novo apaga o comentário', async () => {
    const feed = await chamar(h.app, 'GET', '/feed', { token: ana.token });
    const item = feed.body.items.find(
      (i: { kind: string; refId: number }) => i.kind === 'meal' && i.refId === refeicaoId,
    );

    const apagado = await chamar(
      h.app,
      'DELETE',
      `/patients/${paciente.id}/meals/${refeicaoId}/comments/${item.commentId}`,
      { token: ana.token },
    );
    expect(apagado.status).toBe(204);

    const depois = await chamar(h.app, 'GET', '/feed', { token: ana.token });
    const itemDepois = depois.body.items.find(
      (i: { kind: string; refId: number }) => i.kind === 'meal' && i.refId === refeicaoId,
    );
    expect(itemDepois.hasComment).toBe(0);
    expect(itemDepois.commentId).toBeNull();
  });

  it('nutricionista de fora não comenta nem apaga', async () => {
    const criado = await chamar(
      h.app,
      'POST',
      `/patients/${paciente.id}/meals/${refeicaoId}/comments`,
      { token: ana.token, body: { emoji: '💚' } },
    );
    expect(criado.status).toBe(201);
    const comentarioId = criado.body.comment.id;

    const tentativaDeComentar = await chamar(
      h.app,
      'POST',
      `/patients/${paciente.id}/meals/${refeicaoId}/comments`,
      { token: bruno.token, body: { emoji: '👏' } },
    );
    expect(tentativaDeComentar.status).toBe(404);

    const tentativaDeApagar = await chamar(
      h.app,
      'DELETE',
      `/patients/${paciente.id}/meals/${refeicaoId}/comments/${comentarioId}`,
      { token: bruno.token },
    );
    expect(tentativaDeApagar.status).toBe(404);

    // E o comentário continua lá.
    const diario = await chamar(h.app, 'GET', '/me/diary', { token: paciente.token });
    const refeicao = diario.body.meals.find((m: { id: number }) => m.id === refeicaoId);
    expect(refeicao.comments.some((c: { id: number }) => c.id === comentarioId)).toBe(true);
  });

  it('o comentário de outra pessoa não pode ser apagado por quem não o escreveu', async () => {
    // O paciente comenta na própria refeição…
    const doPaciente = await chamar(
      h.app,
      'POST',
      `/me/meals/${refeicaoId}/comments`,
      { token: paciente.token, body: { body: 'estava ótimo' } },
    );
    expect(doPaciente.status).toBe(201);

    // …e a nutricionista, mesmo sendo dona da ficha, não apaga o que ele escreveu.
    const tentativa = await chamar(
      h.app,
      'DELETE',
      `/patients/${paciente.id}/meals/${refeicaoId}/comments/${doPaciente.body.comment.id}`,
      { token: ana.token },
    );
    expect(tentativa.status).toBe(404);
  });

  it('refeição de outro paciente não é alcançável pelo id na URL', async () => {
    const outro = await criarPaciente(h.app, ana, { email: 'outro.feed@exemplo.com' });
    const tentativa = await chamar(
      h.app,
      'POST',
      `/patients/${outro.id}/meals/${refeicaoId}/comments`,
      { token: ana.token, body: { emoji: '👏' } },
    );
    expect(tentativa.status).toBe(404);
  });
});
