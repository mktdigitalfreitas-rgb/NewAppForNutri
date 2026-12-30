/**
 * O plano muda; o passado do paciente, não (achado N2 do testador).
 *
 * Irmão do B3. Lá, salvar o plano APAGAVA os "Fiz ✓". Aqui o dado continuava
 * no lugar, mas a CONTA mudava: o denominador de todo dia passado era o plano
 * de hoje. O nutricionista acrescentava uma "Ceia" às 22h e o dia 26/12, que a
 * paciente tinha cumprido inteiro, virava "3 de 4"; a adesão dela caía de 79%
 * para 50% sem ela ter feito nada. Tirar uma refeição fazia o espelho disso.
 *
 * A cura é a validade por refeição (`effective_from`/`effective_to`): cada dia
 * é julgado pelo plano COMO ELE ERA naquele dia. Estes testes falham na
 * implementação antiga (plano de hoje para todo dia) e passam na nova.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { adherenceForRange } from '../src/data/adherence.js';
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
let maria: Paciente;

const PLANO = [
  { name: 'Café da manhã', time: '07:30', kcal: 450 },
  { name: 'Almoço', time: '12:30', kcal: 800 },
  { name: 'Café da tarde', time: '16:00', kcal: 200 },
  { name: 'Jantar', time: '19:30', kcal: 650 },
];

interface Refeicao {
  id: number;
  name: string;
}

const salvarPlano = (meals: unknown[]) =>
  chamar(h.app, 'PUT', `/patients/${maria.id}/plan`, { token: ana.token, body: { meals } });

const lerPlano = async (): Promise<Refeicao[]> =>
  (await chamar(h.app, 'GET', `/patients/${maria.id}/plan`, { token: ana.token })).body.meals;

const marcar = (dietMealId: number, date: string) =>
  chamar(h.app, 'POST', '/me/meal-check', {
    token: maria.token,
    body: { dietMealId, date, done: true },
  });

const dia = async (date: string) =>
  (await adherenceForRange(h.db, maria.id, date, date, null))[0]!;

const semana = async (): Promise<{ weekRate: number; weekState: string }> => {
  const lista = await chamar(h.app, 'GET', '/patients', { token: ana.token });
  return lista.body.patients.find((p: { id: number }) => p.id === maria.id);
};

beforeAll(async () => {
  h = await criarApp();
  ana = await criarNutricionista(h.app);
  maria = await criarPaciente(h.app, ana);
});

afterAll(async () => {
  await h.close();
});

beforeEach(async () => {
  await h.db.run('DELETE FROM meal_logs');
  await h.db.run('DELETE FROM meal_checks');
  // Apaga até as arquivadas: cada teste precisa do plano do zero, senão o que
  // o teste anterior arquivou (e que continua valendo para os dias passados,
  // como deve) somaria no denominador de ontem.
  await h.db.run('DELETE FROM diet_meals');
  await salvarPlano(PLANO);
  // O plano é de antes: é assim que o paciente chega a ter dias passados.
  await planoDesdeSempre(h.db);
});

describe('acrescentar uma refeição não reescreve o passado', () => {
  it('o dia cumprido inteiro continua cumprido inteiro depois da "Ceia"', async () => {
    const plano = await lerPlano();
    const ontem = diasAtras(1);
    for (const refeicao of plano) await marcar(refeicao.id, ontem);

    const antes = await dia(ontem);
    expect(antes.state).toBe('full');
    expect([antes.doneMeals, antes.plannedMeals]).toEqual([4, 4]);

    await salvarPlano([...plano, { name: 'Ceia', time: '22:00', kcal: 150 }]);

    const depois = await dia(ontem);
    // O que a paciente fez ontem não mudou, então a nota de ontem não muda.
    expect([depois.doneMeals, depois.plannedMeals]).toEqual([4, 4]);
    expect(depois.state).toBe('full');
    // E hoje, sim, a Ceia é cobrada: a mudança vale daqui para a frente.
    expect((await dia(hojeISO())).plannedMeals).toBe(5);
  });

  it('a adesão da semana na lista do nutricionista não se mexe sozinha', async () => {
    const plano = await lerPlano();
    for (const refeicao of plano) await marcar(refeicao.id, diasAtras(2));
    for (const refeicao of plano) await marcar(refeicao.id, diasAtras(3));

    const antes = await semana();
    expect(antes.weekState).toBe('full');
    // Duas refeições novas: com o plano de hoje valendo para trás, os dois
    // dias cumpridos inteiros virariam 4 de 6 — "em parte" — e a adesão
    // desabaria sem a paciente ter feito nada. Era a queixa do N2.
    await salvarPlano([
      ...plano,
      { name: 'Ceia', time: '22:00', kcal: 150 },
      { name: 'Lanche da manhã', time: '10:00', kcal: 120 },
    ]);
    const depois = await semana();

    expect(depois.weekRate).toBe(antes.weekRate);
    expect(depois.weekState).toBe(antes.weekState);
  });

  it('o "Dia anterior" não mostra uma refeição que ainda não existia', async () => {
    const plano = await lerPlano();
    await salvarPlano([...plano, { name: 'Ceia', time: '22:00', kcal: 150 }]);

    const ontem = await chamar(h.app, 'GET', `/me/today?date=${diasAtras(1)}`, {
      token: maria.token,
    });
    const nomesDeOntem = ontem.body.plan.map((m: { name: string }) => m.name);
    expect(nomesDeOntem).not.toContain('Ceia');
    expect(nomesDeOntem).toHaveLength(4);

    const hoje = await chamar(h.app, 'GET', '/me/today', { token: maria.token });
    expect(hoje.body.plan.map((m: { name: string }) => m.name)).toContain('Ceia');
  });
});

describe('tirar uma refeição também não reescreve o passado', () => {
  it('o dia passado continua contando a refeição que naquele dia estava no plano', async () => {
    const plano = await lerPlano();
    const tarde = plano.find((m) => m.name === 'Café da tarde')!;
    const anteontem = diasAtras(2);
    for (const refeicao of plano) await marcar(refeicao.id, anteontem);
    expect([(await dia(anteontem)).doneMeals, (await dia(anteontem)).plannedMeals]).toEqual([
      4, 4,
    ]);

    await salvarPlano(plano.filter((m) => m.id !== tarde.id));

    const depois = await dia(anteontem);
    expect([depois.doneMeals, depois.plannedMeals]).toEqual([4, 4]);
    expect(depois.state).toBe('full');
    // De hoje em diante ela não é mais cobrada.
    expect((await dia(hojeISO())).plannedMeals).toBe(3);
    const hoje = await chamar(h.app, 'GET', '/me/today', { token: maria.token });
    expect(hoje.body.plan.map((m: { name: string }) => m.name)).not.toContain('Café da tarde');
  });

  it('nenhum dia dos últimos 30 tem mais refeições cumpridas do que planejadas', async () => {
    const plano = await lerPlano();
    for (let atras = 0; atras < 6; atras += 1) {
      for (const refeicao of plano) await marcar(refeicao.id, diasAtras(atras));
    }
    await salvarPlano([
      ...plano.filter((m) => m.name !== 'Café da tarde'),
      { name: 'Ceia', time: '22:00', kcal: 150 },
    ]);

    const dias = await adherenceForRange(h.db, maria.id, diasAtras(29), hojeISO(), null);
    for (const d of dias) {
      expect(d.doneMeals, `dia ${d.date}`).toBeLessThanOrEqual(d.plannedMeals);
    }
  });
});

describe('refeição arquivada e recriada com o mesmo nome', () => {
  it('o "Fiz ✓" antigo não ressuscita na refeição nova', async () => {
    const plano = await lerPlano();
    const tarde = plano.find((m) => m.name === 'Café da tarde')!;
    await marcar(tarde.id, hojeISO());

    // Tira do plano e, na mesma tarde, se arrepende e recria com o mesmo nome.
    await salvarPlano(plano.filter((m) => m.id !== tarde.id));
    await salvarPlano([
      ...plano.filter((m) => m.id !== tarde.id),
      { name: 'Café da tarde', time: '16:00', kcal: 200 },
    ]);

    const depois = await lerPlano();
    const nova = depois.find((m) => m.name === 'Café da tarde')!;
    expect(nova.id).not.toBe(tarde.id);

    const hoje = await chamar(h.app, 'GET', '/me/today', { token: maria.token });
    const linha = hoje.body.plan.find((m: { name: string }) => m.name === 'Café da tarde');
    expect(linha.id).toBe(nova.id);
    // A marca de hoje era da refeição ANTIGA; a nova nasce por fazer.
    expect(linha.done).toBe(false);
    expect((await dia(hojeISO())).doneMeals).toBe(0);
  });

  it('a marca antiga continua valendo no dia em que foi feita', async () => {
    const plano = await lerPlano();
    const tarde = plano.find((m) => m.name === 'Café da tarde')!;
    const ontem = diasAtras(1);
    await marcar(tarde.id, ontem);

    await salvarPlano(plano.filter((m) => m.id !== tarde.id));
    await salvarPlano([
      ...plano.filter((m) => m.id !== tarde.id),
      { name: 'Café da tarde', time: '16:00', kcal: 200 },
    ]);

    const d = await dia(ontem);
    expect(d.doneMeals).toBe(1);
    expect(d.plannedMeals).toBe(4);
  });
});
