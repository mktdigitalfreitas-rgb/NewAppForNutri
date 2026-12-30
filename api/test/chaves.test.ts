/**
 * As chaves por paciente (PRD 1.1, decisão 5).
 *
 * A decisão de produto é que desligar a exibição de calorias NÃO é esconder
 * um número na tela: nenhum número sai da API. Para quem está em tratamento
 * de transtorno alimentar, um número que chega ao aparelho é um número que
 * pode aparecer — num cache, num log, numa tela que esqueceu a condição.
 *
 * Por isso cada teste aqui procura o VALOR no JSON inteiro da resposta, não
 * o campo. Se o 2100 estiver em qualquer canto, o teste falha.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  chamar,
  criarApp,
  criarNutricionista,
  criarPaciente,
  criarPlano,
  hojeISO,
  ontemISO,
  type Harness,
  type Nutricionista,
  type Paciente,
} from './apoio.js';

let h: Harness;
let ana: Nutricionista;
let joao: Paciente;

const chave = async (nome: string, valor: boolean) =>
  chamar(h.app, 'PATCH', `/patients/${joao.id}/settings`, {
    token: ana.token,
    body: { [nome]: valor },
  });

beforeAll(async () => {
  h = await criarApp();
  ana = await criarNutricionista(h.app);
  joao = await criarPaciente(h.app, ana);
  const plano = await criarPlano(h.app, ana, joao.id);

  await chamar(h.app, 'POST', '/me/meals', {
    token: joao.token,
    body: {
      date: hojeISO(),
      title: 'Almoço',
      dietMealId: plano[1]!.id,
      items: [
        { name: 'Arroz', grams: 150, kcal: 192, protein_g: 3.8, carb_g: 42.2, fat_g: 0.3, source: 'taco' },
      ],
    },
  });
  await chamar(h.app, 'POST', '/me/weight', {
    token: joao.token,
    body: { date: hojeISO(), weightKg: 91.4 },
  });
});

afterAll(async () => {
  await h.close();
});

describe('showCalories', () => {
  it('ligada, a meta e os totais chegam ao paciente', async () => {
    await chave('showCalories', true);
    const hoje = await chamar(h.app, 'GET', `/me/today?date=${hojeISO()}`, { token: joao.token });
    expect(hoje.body.goals.kcal).toBe(2100);
    expect(hoje.body.totals.kcal).toBe(192);
    expect(hoje.body.meals[0].kcal).toBe(192);
  });

  it('desligada, nenhum número de caloria sai em nenhuma rota do paciente', async () => {
    await chave('showCalories', false);

    for (const url of [
      '/me',
      `/me/today?date=${hojeISO()}`,
      '/me/plan',
      `/me/diary?from=${hojeISO()}&to=${hojeISO()}`,
      `/me/progress?days=30&to=${hojeISO()}`,
    ]) {
      const resposta = await chamar(h.app, 'GET', url, { token: joao.token });
      const texto = JSON.stringify(resposta.body);
      expect(texto, url).not.toContain('2100'); // a meta
      expect(texto, url).not.toContain('192'); // o total do dia
      expect(texto, url).not.toContain('"kcal"');
      expect(texto, url).not.toContain('proteinG');
    }
  });

  it('desligada, o item da refeição mantém nome e gramas', async () => {
    // O paciente precisa reconhecer o que ele mesmo registrou. Some o número,
    // não o alimento.
    const diario = await chamar(h.app, 'GET', `/me/diary?from=${hojeISO()}&to=${hojeISO()}`, {
      token: joao.token,
    });
    const item = diario.body.meals[0].items[0];
    expect(item.name).toBe('Arroz');
    expect(item.grams).toBe(150);
    expect(item.kcal).toBeUndefined();
  });

  it('desligada para o paciente, o profissional continua vendo os valores', async () => {
    // A chave existe para poupar o paciente de números, não para cegar quem
    // o acompanha.
    const diario = await chamar(h.app, 'GET', `/patients/${joao.id}/diary`, { token: ana.token });
    expect(diario.body.meals[0].kcal).toBe(192);
    const ficha = await chamar(h.app, 'GET', `/patients/${joao.id}`, { token: ana.token });
    expect(ficha.body.patient.kcalGoal).toBe(2100);
  });
});

describe('showWeight', () => {
  it('desligada, o peso não sai para o paciente', async () => {
    await chave('showWeight', false);
    for (const url of ['/me', `/me/today?date=${hojeISO()}`, `/me/progress?days=30&to=${hojeISO()}`]) {
      const resposta = await chamar(h.app, 'GET', url, { token: joao.token });
      const texto = JSON.stringify(resposta.body);
      expect(texto, url).not.toContain('91.4');
      expect(texto, url).not.toContain('targetWeightKg');
    }
  });

  it('o profissional continua vendo o peso', async () => {
    const progresso = await chamar(h.app, 'GET', `/patients/${joao.id}/progress`, {
      token: ana.token,
    });
    expect(progresso.body.weights.map((w: any) => w.weightKg)).toContain(91.4);
  });
});

describe('as chaves de recurso', () => {
  it('diaryEnabled desligado recusa registrar refeição', async () => {
    await chave('diaryEnabled', false);
    const resposta = await chamar(h.app, 'POST', '/me/meals', {
      token: joao.token,
      body: { date: ontemISO(), title: 'Jantar', items: [] },
    });
    expect(resposta.status).toBe(403);
    expect(resposta.body.message).toContain('desativado');
    await chave('diaryEnabled', true);
  });

  it('messagesEnabled desligado recusa mandar e ler mensagem', async () => {
    await chave('messagesEnabled', false);
    const enviar = await chamar(h.app, 'POST', '/me/messages', {
      token: joao.token,
      body: { body: 'oi' },
    });
    expect(enviar.status).toBe(403);
    const ler = await chamar(h.app, 'GET', '/me/messages', { token: joao.token });
    expect(ler.status).toBe(403);
    // O contador do sininho é da MESMA função: era a única rota da conversa
    // sem a chave, e continuava contando não lidas de uma tela que a conta já
    // não abre.
    const naoLidas = await chamar(h.app, 'GET', '/me/unread', { token: joao.token });
    expect(naoLidas.status).toBe(403);
    await chave('messagesEnabled', true);
    const depois = await chamar(h.app, 'GET', '/me/unread', { token: joao.token });
    expect(depois.status).toBe(200);
  });

  it('measurementsEnabled desligado recusa registrar medidas', async () => {
    await chave('measurementsEnabled', false);
    const resposta = await chamar(h.app, 'POST', '/me/measurements', {
      token: joao.token,
      body: { date: hojeISO(), waistCm: 95 },
    });
    expect(resposta.status).toBe(403);
    await chave('measurementsEnabled', true);
  });
});

describe('alterar uma chave não mexe nas outras', () => {
  it('mandar só uma chave preserva o resto', async () => {
    // Houve um defeito real aqui: a camada de dados usava `key in input`, que
    // é verdadeiro para campo ausente com valor undefined, e zerava todas as
    // chaves a cada alteração de uma.
    await chamar(h.app, 'PATCH', `/patients/${joao.id}/settings`, {
      token: ana.token,
      body: {
        showCalories: true,
        showWeight: true,
        diaryEnabled: true,
        messagesEnabled: true,
        measurementsEnabled: true,
        hungerMoodEnabled: true,
        shoppingListEnabled: true,
        milestonesEnabled: true,
      },
    });

    const depois = await chamar(h.app, 'PATCH', `/patients/${joao.id}/settings`, {
      token: ana.token,
      body: { showCalories: false },
    });

    expect(depois.body.settings).toEqual({
      showCalories: false,
      showWeight: true,
      diaryEnabled: true,
      messagesEnabled: true,
      measurementsEnabled: true,
      hungerMoodEnabled: true,
      shoppingListEnabled: true,
      milestonesEnabled: true,
    });
  });
});
