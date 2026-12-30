/**
 * Salvar o plano NÃO pode apagar a aderência do paciente (achado B3).
 *
 * O defeito era mudo e destruía histórico: `PUT /patients/:id/plan` apagava
 * todas as `diet_meals` e reinseria com ids novos, e a cascata de
 * `meal_checks` levava junto todo "Fiz ✓" de todos os dias. A paciente de
 * teste caiu de 86% para 0% sem ter feito nada — e isso acontecia toda vez
 * que o nutricionista encostava no plano, que é o trabalho dele.
 *
 * Estes testes são de REGRESSÃO de dado, o tipo que volta. Cada um deles
 * falha na implementação antiga (apagar e reinserir) e passa na nova
 * (casar e atualizar no lugar).
 */
import { afterAll, beforeEach, beforeAll, describe, expect, it } from 'vitest';
import { adherenceForRange } from '../src/data/adherence.js';
import { casarRefeicoes } from '../src/data/plan.js';
import {
  chamar,
  criarApp,
  criarNutricionista,
  criarPaciente,
  diasAtras,
  hojeISO,
  planoDesdeSempre,
  type Harness,
  type Nutricionista,
  type Paciente,
} from './apoio.js';

let h: Harness;
let ana: Nutricionista;
let joao: Paciente;

const PLANO = [
  { name: 'Café da manhã', time: '07:30', kcal: 450 },
  { name: 'Almoço', time: '12:30', kcal: 800 },
  { name: 'Café da tarde', time: '16:00', kcal: 200 },
  { name: 'Jantar', time: '19:30', kcal: 650 },
];

const salvarPlano = (meals: unknown[]) =>
  chamar(h.app, 'PUT', `/patients/${joao.id}/plan`, { token: ana.token, body: { meals } });

const lerPlano = () =>
  chamar(h.app, 'GET', `/patients/${joao.id}/plan`, { token: ana.token });

const marcar = (dietMealId: number, date: string, done = true) =>
  chamar(h.app, 'POST', '/me/meal-check', {
    token: joao.token,
    body: { dietMealId, date, done },
  });

beforeAll(async () => {
  h = await criarApp();
  ana = await criarNutricionista(h.app);
  joao = await criarPaciente(h.app, ana);
});

afterAll(async () => {
  await h.close();
});

beforeEach(async () => {
  // Cada teste começa com o mesmo plano e sem nenhuma marca. Limpar as marcas
  // é necessário JUSTAMENTE porque o conserto funciona: os ids sobrevivem de
  // um salvamento para o outro, então sem isso um teste herdaria os "Fiz ✓"
  // do anterior.
  await h.db.run('DELETE FROM meal_checks');
  await h.db.run('DELETE FROM routine_checks');
  await salvarPlano(PLANO);
  // O plano já existia antes de hoje: sem isto as refeições só valeriam a
  // partir de hoje e os dias passados destes testes ficariam sem plano.
  await planoDesdeSempre(h.db);
});

describe('salvar o plano preserva o que o paciente já cumpriu', () => {
  it('salvando o MESMO conteúdo, os ids não mudam e os "Fiz ✓" ficam de pé', async () => {
    const antes = (await lerPlano()).body.meals as Array<{ id: number; name: string }>;
    const cafe = antes[0]!;
    const almoco = antes[1]!;

    expect((await marcar(cafe.id, hojeISO())).status).toBe(200);
    expect((await marcar(almoco.id, diasAtras(3))).status).toBe(200);

    const salvo = await salvarPlano(antes.map((m) => ({ ...m })));
    expect(salvo.status).toBe(200);

    const depois = (await lerPlano()).body.meals as Array<{ id: number; name: string }>;
    expect(depois.map((m) => m.id)).toEqual(antes.map((m) => m.id));

    const dias = await adherenceForRange(h.db, joao.id, diasAtras(3), hojeISO(), 2100);
    expect(dias.at(-1)!.doneMeals).toBe(1);
    expect(dias.at(0)!.doneMeals).toBe(1);
    expect(dias.at(0)!.state).not.toBe('no_data');
  });

  it('salvando SEM os ids (editor antigo, curl), casa pelo nome e não perde nada', async () => {
    const antes = (await lerPlano()).body.meals as Array<{ id: number; name: string }>;
    await marcar(antes[1]!.id, hojeISO());

    const salvo = await salvarPlano(PLANO);
    expect(salvo.status).toBe(200);

    const depois = (await lerPlano()).body.meals as Array<{ id: number }>;
    expect(depois.map((m) => m.id)).toEqual(antes.map((m) => m.id));

    const dia = (await adherenceForRange(h.db, joao.id, hojeISO(), hojeISO(), 2100))[0]!;
    expect(dia.doneMeals).toBe(1);
  });

  it('a adesão da semana sobrevive ao salvamento do plano', async () => {
    const antes = (await lerPlano()).body.meals as Array<{ id: number }>;
    for (const meal of antes) await marcar(meal.id, hojeISO());

    const semanaAntes = await chamar(h.app, 'GET', '/patients', { token: ana.token });
    const dePrimeira = semanaAntes.body.patients.find(
      (p: { id: number }) => p.id === joao.id,
    );
    expect(dePrimeira.weekState).toBe('full');

    await salvarPlano(antes.map((m) => ({ ...m })));

    const semanaDepois = await chamar(h.app, 'GET', '/patients', { token: ana.token });
    const deDepois = semanaDepois.body.patients.find((p: { id: number }) => p.id === joao.id);
    expect(deDepois.weekState).toBe('full');
    expect(deDepois.weekRate).toBe(dePrimeira.weekRate);
  });

  it('renomear uma refeição pelo id mantém o histórico dela', async () => {
    const antes = (await lerPlano()).body.meals as Array<{ id: number; name: string }>;
    const cafe = antes[0]!;
    await marcar(cafe.id, hojeISO());

    await salvarPlano([
      { ...cafe, name: 'Desjejum', time: '08:00' },
      ...antes.slice(1),
    ]);

    const depois = (await lerPlano()).body.meals as Array<{ id: number; name: string }>;
    expect(depois[0]!.id).toBe(cafe.id);
    expect(depois[0]!.name).toBe('Desjejum');
    const dia = (await adherenceForRange(h.db, joao.id, hojeISO(), hojeISO(), 2100))[0]!;
    expect(dia.doneMeals).toBe(1);
  });

  it('acrescentar uma refeição não mexe nas que já existiam', async () => {
    const antes = (await lerPlano()).body.meals as Array<{ id: number }>;
    await marcar(antes[0]!.id, hojeISO());

    await salvarPlano([...antes, { name: 'Ceia', time: '22:00', kcal: 150 }]);

    const depois = (await lerPlano()).body.meals as Array<{ id: number; name: string }>;
    expect(depois).toHaveLength(5);
    expect(depois.slice(0, 4).map((m) => m.id)).toEqual(antes.map((m) => m.id));
    const dia = (await adherenceForRange(h.db, joao.id, hojeISO(), hojeISO(), 2100))[0]!;
    expect(dia.doneMeals).toBe(1);
    expect(dia.plannedMeals).toBe(5);
  });

  it('refeição tirada do plano é ARQUIVADA: some da lista e o histórico fica no banco', async () => {
    const antes = (await lerPlano()).body.meals as Array<{ id: number; name: string }>;
    const tarde = antes[2]!;
    await marcar(tarde.id, diasAtras(5));

    await salvarPlano(antes.filter((m) => m.id !== tarde.id));

    const depois = (await lerPlano()).body.meals as Array<{ id: number }>;
    expect(depois.map((m) => m.id)).not.toContain(tarde.id);
    expect(depois).toHaveLength(3);

    // O que o nutricionista tirou sai da lista, mas nada é destruído: a linha
    // continua lá, arquivada, e a marca de cumprida junto.
    const linha = await h.db.get<{ archived_at: string | null }>(
      'SELECT archived_at FROM diet_meals WHERE id = @id',
      { id: tarde.id },
    );
    expect(linha?.archived_at).toBeTruthy();
    const marca = await h.db.get<{ total: number }>(
      'SELECT COUNT(*)::int AS total FROM meal_checks WHERE diet_meal_id = @id',
      { id: tarde.id },
    );
    expect(marca?.total).toBe(1);
  });

  it('o paciente não vê a refeição arquivada no plano nem no dia', async () => {
    const antes = (await lerPlano()).body.meals as Array<{ id: number; name: string }>;
    await salvarPlano(antes.filter((m) => m.name !== 'Café da tarde'));

    const plano = await chamar(h.app, 'GET', '/me/plan', { token: joao.token });
    expect(plano.body.meals.map((m: { name: string }) => m.name)).not.toContain('Café da tarde');

    const hoje = await chamar(h.app, 'GET', '/me/today', { token: joao.token });
    expect(hoje.body.meals.map((m: { name: string }) => m.name)).not.toContain('Café da tarde');
  });

  it('marcar uma refeição arquivada é recusado', async () => {
    const antes = (await lerPlano()).body.meals as Array<{ id: number; name: string }>;
    const tarde = antes[2]!;
    await salvarPlano(antes.filter((m) => m.id !== tarde.id));

    const resposta = await marcar(tarde.id, hojeISO());
    expect(resposta.status).toBe(404);
  });

  it('horário impossível é recusado, em português', async () => {
    const ruim = await salvarPlano([{ name: 'Café da manhã', time: '99:99' }]);
    expect(ruim.status).toBe(400);
    expect(String(ruim.body.message ?? ruim.body.error)).toContain('horário real');
    expect((await salvarPlano([{ name: 'Café da manhã', time: '25:00' }])).status).toBe(400);
    expect((await salvarPlano([{ name: 'Café da manhã', time: '23:59' }])).status).toBe(200);
  });
});

describe('a rotina do dia segue a mesma regra', () => {
  it('salvar a rotina não apaga as tarefas cumpridas', async () => {
    const criada = await chamar(h.app, 'PUT', `/patients/${joao.id}/routine`, {
      token: ana.token,
      body: {
        tasks: [
          { kind: 'water', label: 'Beber 2 litros de água', target: 2, unit: 'litros' },
          { kind: 'sleep', label: 'Dormir 8 horas', target: 8, unit: 'horas' },
        ],
      },
    });
    const tarefas = criada.body.routine as Array<{ id: number; label: string }>;

    await chamar(h.app, 'POST', '/me/routine-check', {
      token: joao.token,
      body: { taskId: tarefas[0]!.id, date: hojeISO(), done: true },
    });

    await chamar(h.app, 'PUT', `/patients/${joao.id}/routine`, {
      token: ana.token,
      body: { tasks: tarefas.map((t) => ({ ...t, kind: t.label.includes('água') ? 'water' : 'sleep' })) },
    });

    const hoje = await chamar(h.app, 'GET', '/me/today', { token: joao.token });
    const agua = hoje.body.routine.find((t: { id: number }) => t.id === tarefas[0]!.id);
    expect(agua).toBeTruthy();
    expect(agua.done).toBe(true);
  });
});

describe('casarRefeicoes', () => {
  const existentes = [
    { id: 1, name: 'Café da manhã', weekday: null },
    { id: 2, name: 'Almoço', weekday: null },
  ];

  it('o id tem precedência sobre o nome', () => {
    // Renomear a 1 para "Almoço" e criar outra com o nome antigo não pode
    // trocar as duas de lugar.
    const casadas = casarRefeicoes(existentes, [
      { id: 1, name: 'Almoço' },
      { name: 'Café da manhã' },
    ]);
    expect(casadas.get(0)).toBe(1);
    // A segunda não herda a linha 2 ("Almoço"): o nome dela é outro, e a linha
    // 1 já foi reivindicada pelo id. Ela nasce nova, como deve.
    expect(casadas.has(1)).toBe(false);
  });

  it('id de outra ficha não casa com nada', () => {
    const casadas = casarRefeicoes(existentes, [{ id: 999, name: 'Ceia' }]);
    expect(casadas.size).toBe(0);
  });

  it('o nome casa sem olhar caixa nem espaço', () => {
    const casadas = casarRefeicoes(existentes, [{ name: '  almoço ' }]);
    expect(casadas.get(0)).toBe(2);
  });

  it('nomes repetidos casam um a um, sem reaproveitar a mesma linha', () => {
    const casadas = casarRefeicoes(
      [
        { id: 1, name: 'Lanche', weekday: null },
        { id: 2, name: 'Lanche', weekday: null },
      ],
      [{ name: 'Lanche' }, { name: 'Lanche' }, { name: 'Lanche' }],
    );
    expect([casadas.get(0), casadas.get(1)]).toEqual([1, 2]);
    expect(casadas.has(2)).toBe(false);
  });

  it('mesmo nome em dia da semana diferente é outra refeição', () => {
    const casadas = casarRefeicoes(existentes, [{ name: 'Almoço', weekday: 3 }]);
    expect(casadas.size).toBe(0);
  });
});
