/**
 * `GET /me/reminders` — a fonte dos lembretes locais do paciente.
 *
 * O achado R14 do fiscal: "reagendamento de lembrete depois que a
 * nutricionista edita o plano: não verificado". O reagendamento tem duas
 * metades, e só uma é verificável sem aparelho:
 *
 *   servidor — o horário novo aparece em `/me/reminders` no mesmo instante
 *              em que a nutricionista salva o plano. É o que este arquivo
 *              prova.
 *   aparelho — o app relê essa rota ao abrir e ao voltar do segundo plano
 *              (`src/funcionalidades/lembretes/contexto.tsx`) e remarca as
 *              notificações. Isso precisa de celular, e está no roteiro de
 *              teste manual (docs/ROTEIRO_DE_TESTE.md, roteiro 4).
 *
 * Sem a metade de cá, um lembrete que toca no horário antigo seria
 * indistinguível de um defeito de agendamento no aparelho.
 */
import { describe, expect, it } from 'vitest';
import { chamar, criarApp, criarNutricionista, criarPaciente, criarPlano } from './apoio.js';

describe('lembretes do paciente', () => {
  it('devolve os horários do plano, e só as refeições que têm horário', async () => {
    const h = await criarApp();
    const nutri = await criarNutricionista(h.app);
    const paciente = await criarPaciente(h.app, nutri);
    await criarPlano(h.app, nutri, paciente.id);

    await chamar(h.app, 'PUT', `/patients/${paciente.id}/plan`, {
      token: nutri.token,
      body: {
        meals: [
          { name: 'Café da manhã', time: '07:30' },
          { name: 'Lanche livre', time: null },
          { name: 'Almoço', time: '12:30' },
        ],
      },
    });

    const resposta = await chamar(h.app, 'GET', '/me/reminders', { token: paciente.token });
    expect(resposta.status).toBe(200);
    expect(resposta.body.meals.map((m: { name: string }) => m.name)).toEqual([
      'Café da manhã',
      'Almoço',
    ]);
    // Refeição sem horário não vira lembrete: notificação sem hora marcada
    // ou toca na hora errada ou não toca, e as duas coisas quebram a
    // confiança no app inteiro.
    expect(resposta.body.meals).toHaveLength(2);
  });

  it('o horário novo vale assim que a nutricionista salva o plano (R14)', async () => {
    const h = await criarApp();
    const nutri = await criarNutricionista(h.app);
    const paciente = await criarPaciente(h.app, nutri);
    await criarPlano(h.app, nutri, paciente.id);

    const antes = await chamar(h.app, 'GET', '/me/reminders', { token: paciente.token });
    expect(antes.body.meals.find((m: { name: string }) => m.name === 'Almoço').time).toBe('12:30');

    await chamar(h.app, 'PUT', `/patients/${paciente.id}/plan`, {
      token: nutri.token,
      body: {
        meals: [
          { name: 'Café da manhã', time: '08:00' },
          { name: 'Almoço', time: '13:15' },
          { name: 'Jantar', time: '19:30' },
        ],
      },
    });

    const depois = await chamar(h.app, 'GET', '/me/reminders', { token: paciente.token });
    expect(depois.body.meals.find((m: { name: string }) => m.name === 'Almoço').time).toBe('13:15');
    expect(depois.body.meals.find((m: { name: string }) => m.name === 'Café da manhã').time).toBe(
      '08:00',
    );
  });

  it('só o próprio paciente lê os seus lembretes', async () => {
    const h = await criarApp();
    const nutri = await criarNutricionista(h.app);
    const paciente = await criarPaciente(h.app, nutri);
    await criarPlano(h.app, nutri, paciente.id);

    const semToken = await chamar(h.app, 'GET', '/me/reminders');
    expect(semToken.status).toBe(401);

    // A nutricionista tem acesso ao plano do paciente, mas não a esta rota:
    // ela é da área do paciente e exige papel de paciente.
    const comoNutri = await chamar(h.app, 'GET', '/me/reminders', { token: nutri.token });
    expect(comoNutri.status).toBe(403);
  });

  it('guarda o token de push do aparelho e troca o dono se o aparelho mudar de mão', async () => {
    const h = await criarApp();
    const nutri = await criarNutricionista(h.app);
    const a = await criarPaciente(h.app, nutri, { email: 'a@exemplo.com' });
    const b = await criarPaciente(h.app, nutri, { email: 'b@exemplo.com' });
    const tokenDoAparelho = 'ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]';

    const primeiro = await chamar(h.app, 'POST', '/me/push-token', {
      token: a.token,
      body: { token: tokenDoAparelho, platform: 'android' },
    });
    expect(primeiro.status).toBe(200);

    // O mesmo aparelho, outra conta: o token é ÚNICO e passa a apontar para
    // quem entrou agora. Sem isso, o push do paciente A iria para o celular
    // onde o paciente B está logado.
    const segundo = await chamar(h.app, 'POST', '/me/push-token', {
      token: b.token,
      body: { token: tokenDoAparelho, platform: 'android' },
    });
    expect(segundo.status).toBe(200);

    const dono = await h.db.get<{ user_id: number }>(
      'SELECT user_id FROM push_tokens WHERE token = @token',
      { token: tokenDoAparelho },
    );
    expect(dono?.user_id).toBe(b.userId);
  });

  it('recusa token de push curto demais para ser um token de verdade', async () => {
    const h = await criarApp();
    const nutri = await criarNutricionista(h.app);
    const paciente = await criarPaciente(h.app, nutri);

    const resposta = await chamar(h.app, 'POST', '/me/push-token', {
      token: paciente.token,
      body: { token: 'abc' },
    });
    expect(resposta.status).toBe(400);
  });
});
