/**
 * Autorização.
 *
 * São os testes mais importantes do projeto. O app guarda dado de saúde de
 * pessoas identificadas: peso, medidas, foto do que elas comem, anotação
 * privada do profissional. Uma falha aqui não é um botão que não funciona.
 *
 * Cada teste tenta um acesso que DEVE falhar, e afirma a recusa. O caso mais
 * banal — trocar o número na URL — tem teste próprio, porque é o primeiro que
 * alguém tenta.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  carregarAlimentos,
  chamar,
  criarApp,
  criarNutricionista,
  criarPaciente,
  criarPlano,
  hojeISO,
  type Harness,
  type Nutricionista,
  type Paciente,
} from './apoio.js';

let h: Harness;
let ana: Nutricionista;
let bruno: Nutricionista;
let joao: Paciente;
let maria: Paciente;
let refeicaoDoJoao: number;

beforeAll(async () => {
  h = await criarApp();
  await carregarAlimentos(h.db);

  ana = await criarNutricionista(h.app, 'ana@exemplo.com');
  bruno = await criarNutricionista(h.app, 'bruno@exemplo.com');
  joao = await criarPaciente(h.app, ana, { email: 'joao@exemplo.com' });
  maria = await criarPaciente(h.app, bruno, { email: 'maria@exemplo.com', name: 'Maria' });
  await criarPlano(h.app, ana, joao.id);

  const refeicao = await chamar(h.app, 'POST', '/me/meals', {
    token: joao.token,
    body: {
      date: hojeISO(),
      title: 'Almoço',
      items: [
        { name: 'Arroz', grams: 150, kcal: 192, protein_g: 3.8, carb_g: 42.2, fat_g: 0.3, source: 'taco' },
      ],
    },
  });
  refeicaoDoJoao = refeicao.body.meal.id;
});

afterAll(async () => {
  await h.close();
});

describe('sem token', () => {
  const rotas: Array<[string, 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE']> = [
    ['/me', 'GET'],
    ['/me/today', 'GET'],
    ['/me/plan', 'GET'],
    ['/me/diary', 'GET'],
    ['/me/progress', 'GET'],
    ['/me/messages', 'GET'],
    ['/patients', 'GET'],
    ['/patients/1', 'GET'],
    ['/feed', 'GET'],
    ['/invite-code', 'GET'],
    ['/quick-replies', 'GET'],
    ['/foods', 'GET'],
    ['/auth/me', 'GET'],
  ];

  for (const [url, metodo] of rotas) {
    it(`${metodo} ${url} recusa`, async () => {
      const resposta = await chamar(h.app, metodo, url);
      expect(resposta.status).toBe(401);
      expect(resposta.body.error).toBe('unauthorized');
    });
  }

  it('token inventado recusa', async () => {
    const resposta = await chamar(h.app, 'GET', '/me', { token: 'isto.nao.e-um-token' });
    expect(resposta.status).toBe(401);
  });

  it('token assinado com outro segredo recusa', async () => {
    // Cabeçalho e corpo plausíveis, assinatura de outro servidor.
    const falso =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOjEsInJvbGUiOiJudXRyaXRpb25pc3QifQ.' +
      'assinatura-de-outro-servidor';
    const resposta = await chamar(h.app, 'GET', '/patients', { token: falso });
    expect(resposta.status).toBe(401);
  });
});

describe('um nutricionista não alcança o paciente de outro', () => {
  it('não vê a ficha, e recebe 404 e não 403', async () => {
    const resposta = await chamar(h.app, 'GET', `/patients/${joao.id}`, { token: bruno.token });
    // 404 de propósito: 403 confirmaria que aquele paciente existe.
    expect(resposta.status).toBe(404);
  });

  it('não edita a ficha', async () => {
    const resposta = await chamar(h.app, 'PATCH', `/patients/${joao.id}`, {
      token: bruno.token,
      body: { kcalGoal: 900 },
    });
    expect(resposta.status).toBe(404);

    // E a meta continua a que a Ana definiu.
    const ficha = await chamar(h.app, 'GET', `/patients/${joao.id}`, { token: ana.token });
    expect(ficha.body.patient.kcalGoal).toBe(2100);
  });

  it('não troca as chaves', async () => {
    const resposta = await chamar(h.app, 'PATCH', `/patients/${joao.id}/settings`, {
      token: bruno.token,
      body: { showCalories: false },
    });
    expect(resposta.status).toBe(404);
  });

  it('não troca o plano', async () => {
    const resposta = await chamar(h.app, 'PUT', `/patients/${joao.id}/plan`, {
      token: bruno.token,
      body: { meals: [{ name: 'Só isso' }] },
    });
    expect(resposta.status).toBe(404);

    const plano = await chamar(h.app, 'GET', `/patients/${joao.id}/plan`, { token: ana.token });
    expect(plano.body.meals).toHaveLength(3);
  });

  it('não lê o diário, o progresso nem o relatório', async () => {
    for (const trecho of ['diary', 'progress', 'report', 'adherence', 'messages']) {
      const resposta = await chamar(h.app, 'GET', `/patients/${joao.id}/${trecho}`, {
        token: bruno.token,
      });
      expect(resposta.status, trecho).toBe(404);
    }
  });

  it('não comenta numa refeição', async () => {
    const resposta = await chamar(
      h.app,
      'POST',
      `/patients/${joao.id}/meals/${refeicaoDoJoao}/comments`,
      { token: bruno.token, body: { body: 'oi' } },
    );
    expect(resposta.status).toBe(404);
  });

  it('não manda mensagem', async () => {
    const resposta = await chamar(h.app, 'POST', `/patients/${joao.id}/messages`, {
      token: bruno.token,
      body: { body: 'oi' },
    });
    expect(resposta.status).toBe(404);
  });

  it('não apaga a conta do paciente', async () => {
    const resposta = await chamar(h.app, 'DELETE', `/patients/${joao.id}`, { token: bruno.token });
    expect(resposta.status).toBe(404);

    const ainda = await chamar(h.app, 'GET', `/patients/${joao.id}`, { token: ana.token });
    expect(ainda.status).toBe(200);
  });

  it('não estima o gasto energético de quem não é seu', async () => {
    const resposta = await chamar(h.app, 'POST', `/patients/${joao.id}/energy`, {
      token: bruno.token,
      body: { weightKg: 90 },
    });
    expect(resposta.status).toBe(404);
  });

  it('a lista de cada um só traz os seus', async () => {
    const daAna = await chamar(h.app, 'GET', '/patients', { token: ana.token });
    const doBruno = await chamar(h.app, 'GET', '/patients', { token: bruno.token });
    expect(daAna.body.patients.map((p: any) => p.id)).toEqual([joao.id]);
    expect(doBruno.body.patients.map((p: any) => p.id)).toEqual([maria.id]);
  });

  it('o feed de cada um só traz os seus', async () => {
    const feed = await chamar(h.app, 'GET', '/feed', { token: bruno.token });
    expect(feed.status).toBe(200);
    expect(feed.body.items.every((item: any) => item.patientId === maria.id)).toBe(true);
  });
});

describe('o paciente não alcança a área do profissional', () => {
  const rotas: Array<[string, 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE']> = [
    ['/patients', 'GET'],
    ['/patients', 'POST'],
    ['/feed', 'GET'],
    ['/invite-code', 'GET'],
    ['/invite-code/rotate', 'POST'],
    ['/quick-replies', 'GET'],
    ['/analysis-feedback', 'GET'],
  ];

  for (const [url, metodo] of rotas) {
    it(`${metodo} ${url} recusa`, async () => {
      const resposta = await chamar(h.app, metodo, url, { token: joao.token, body: {} });
      expect(resposta.status).toBe(403);
      expect(resposta.body.error).toBe('forbidden');
    });
  }

  it('nem a própria ficha pela área do profissional', async () => {
    // Mesmo sendo o dono do dado: aquela rota devolve as anotações privadas.
    const resposta = await chamar(h.app, 'GET', `/patients/${joao.id}`, { token: joao.token });
    expect(resposta.status).toBe(403);
  });
});

describe('o paciente não alcança o dado de outro paciente', () => {
  it('as rotas de /me não aceitam id do cliente', async () => {
    // A Maria é paciente do Bruno. Ela pede /me e recebe o DELA, não o do João.
    const meu = await chamar(h.app, 'GET', '/me', { token: maria.token });
    expect(meu.status).toBe(200);
    expect(meu.body.patient.id).toBe(maria.id);
    expect(meu.body.patient.email).toBe('maria@exemplo.com');
  });

  it('não comenta na refeição de outro paciente', async () => {
    const resposta = await chamar(h.app, 'POST', `/me/meals/${refeicaoDoJoao}/comments`, {
      token: maria.token,
      body: { body: 'oi' },
    });
    expect(resposta.status).toBe(404);
  });

  it('não edita nem apaga a refeição de outro paciente', async () => {
    const editar = await chamar(h.app, 'PATCH', `/me/meals/${refeicaoDoJoao}`, {
      token: maria.token,
      body: { title: 'invadido' },
    });
    expect(editar.status).toBe(404);

    const apagar = await chamar(h.app, 'DELETE', `/me/meals/${refeicaoDoJoao}`, {
      token: maria.token,
    });
    expect(apagar.status).toBe(404);

    // A refeição do João segue lá, com o título original.
    const diario = await chamar(h.app, 'GET', `/me/diary?from=${hojeISO()}&to=${hojeISO()}`, {
      token: joao.token,
    });
    expect(diario.body.meals[0].title).toBe('Almoço');
  });

  it('não marca "Fiz ✓" numa refeição do plano de outro', async () => {
    const plano = await chamar(h.app, 'GET', '/me/plan', { token: joao.token });
    const refeicaoDoPlanoDoJoao = plano.body.meals[0].id;
    const resposta = await chamar(h.app, 'POST', '/me/meal-check', {
      token: maria.token,
      body: { dietMealId: refeicaoDoPlanoDoJoao, date: hojeISO(), done: true },
    });
    expect(resposta.status).toBe(404);
  });
});

describe('o que nunca sai pela API', () => {
  it('a senha em hash não aparece em nenhuma resposta', async () => {
    const respostas = await Promise.all([
      chamar(h.app, 'GET', '/auth/me', { token: ana.token }),
      chamar(h.app, 'GET', '/auth/me', { token: joao.token }),
      chamar(h.app, 'GET', '/me', { token: joao.token }),
      chamar(h.app, 'GET', '/patients', { token: ana.token }),
      chamar(h.app, 'GET', `/patients/${joao.id}`, { token: ana.token }),
    ]);
    for (const resposta of respostas) {
      const texto = JSON.stringify(resposta.body);
      expect(texto).not.toContain('password_hash');
      expect(texto).not.toContain('passwordHash');
      expect(texto).not.toContain('$2'); // o prefixo do bcrypt
    }
  });

  it('a anotação privada do profissional nunca chega ao paciente', async () => {
    await chamar(h.app, 'PATCH', `/patients/${joao.id}`, {
      token: ana.token,
      body: { privateNotes: 'Suspeita de compulsão alimentar noturna.' },
    });

    const doProfissional = await chamar(h.app, 'GET', `/patients/${joao.id}`, { token: ana.token });
    expect(doProfissional.body.patient.privateNotes).toContain('compulsão');

    // Todas as rotas que o paciente alcança, nenhuma com a anotação.
    for (const url of ['/me', '/me/today', '/me/plan', '/me/progress', '/auth/me']) {
      const resposta = await chamar(h.app, 'GET', url, { token: joao.token });
      expect(JSON.stringify(resposta.body), url).not.toContain('compulsão');
      expect(JSON.stringify(resposta.body), url).not.toContain('privateNotes');
    }
  });
});
