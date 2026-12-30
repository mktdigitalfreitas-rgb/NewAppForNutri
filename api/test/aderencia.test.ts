/**
 * Aderência em 4 estados (PRD 1.1, decisão 3).
 *
 * O que se testa aqui não é aritmética, são as duas regras que mudam o que o
 * paciente lê sobre si mesmo:
 *
 *  - `no_data` não é `missed`. "Não sei" não é "não fez".
 *  - O critério de calorias só vale quando o dia foi registrado COM calorias.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { adherenceForRange, summarize } from '../src/data/adherence.js';
import { createMealLog } from '../src/data/logs.js';
import { setMealCheck } from '../src/data/plan.js';
import {
  chamar,
  criarApp,
  criarNutricionista,
  criarPaciente,
  criarPlano,
  planoDesdeSempre,
  type Harness,
  type Nutricionista,
  type Paciente,
} from './apoio.js';

let h: Harness;
let ana: Nutricionista;
let joao: Paciente;
let plano: Array<{ id: number; name: string }>;

const diaDe = async (date: string, kcalGoal: number | null = 2100) => {
  const dias = await adherenceForRange(h.db, joao.id, date, date, kcalGoal);
  return dias[0]!;
};

beforeAll(async () => {
  h = await criarApp();
  ana = await criarNutricionista(h.app);
  joao = await criarPaciente(h.app, ana);
  plano = await criarPlano(h.app, ana, joao.id);
  // O plano da paciente de teste é de antes: estes testes julgam dias de
  // novembro, e um plano salvo hoje não vale para novembro (achado N2).
  await planoDesdeSempre(h.db);
});

afterAll(async () => {
  await h.close();
});

describe('os quatro estados', () => {
  it('dia sem nada é no_data, e não missed', async () => {
    const dia = await diaDe('2026-11-02');
    expect(dia.state).toBe('no_data');
    expect(dia.hasAnyRecord).toBe(false);
    expect(dia.plannedMeals).toBe(3);
    expect(dia.doneMeals).toBe(0);
  });

  it('só o peso registrado já tira o dia de no_data', async () => {
    await chamar(h.app, 'POST', '/me/weight', {
      token: joao.token,
      body: { date: '2026-11-03', weightKg: 91.2 },
    });
    const dia = await diaDe('2026-11-03');
    expect(dia.hasAnyRecord).toBe(true);
    // Não cumpriu refeição nenhuma do plano, então não é `full`; mas o dia
    // deixou de ser "não sei".
    expect(dia.state).not.toBe('no_data');
  });

  it('plano inteiro cumprido só com "Fiz ✓" é full', async () => {
    for (const refeicao of plano) {
      await setMealCheck(h.db, {
        patientId: joao.id,
        dietMealId: refeicao.id,
        date: '2026-11-04',
        done: true,
      });
    }
    const dia = await diaDe('2026-11-04');
    expect(dia.doneMeals).toBe(3);
    expect(dia.kcal).toBe(0);
    // A regra que importa: ninguém informou caloria nenhuma, então o dia NÃO
    // é reprovado por ter 0 contra uma meta de 2100. Punir quem usou o
    // caminho mais curto do app seria punir o próprio app.
    expect(dia.state).toBe('full');
  });

  it('duas refeições de três é partial', async () => {
    for (const refeicao of plano.slice(0, 2)) {
      await setMealCheck(h.db, {
        patientId: joao.id,
        dietMealId: refeicao.id,
        date: '2026-11-05',
        done: true,
      });
    }
    const dia = await diaDe('2026-11-05');
    expect(dia.doneMeals).toBe(2);
    // 2 de 3 são 67%: acima do limiar de `partial` (40%), abaixo do de
    // `full` (80%).
    expect(dia.state).toBe('partial');
  });

  it('uma refeição de três é missed, não partial', async () => {
    await setMealCheck(h.db, {
      patientId: joao.id,
      dietMealId: plano[0]!.id,
      date: '2026-11-08',
      done: true,
    });
    const dia = await diaDe('2026-11-08');
    expect(dia.doneMeals).toBe(1);
    // 33% está abaixo dos 40% de `partial`. O dia aparece como não cumprido,
    // mas o registro existe — `hasAnyRecord` segue verdadeiro, e é isso que
    // mantém a sequência de dias do paciente.
    expect(dia.state).toBe('missed');
    expect(dia.hasAnyRecord).toBe(true);
  });

  it('um registro parcial não autoriza o julgamento por calorias', async () => {
    // Três refeições marcadas, uma registrada com 300 kcal. O total do dia
    // NÃO é 300: as outras duas não trouxeram valor. Julgar o dia por 300
    // contra uma meta de 2100 diria "não cumpriu" a quem cumpriu.
    for (const refeicao of plano) {
      await setMealCheck(h.db, {
        patientId: joao.id,
        dietMealId: refeicao.id,
        date: '2026-11-06',
        done: true,
      });
    }
    await createMealLog(h.db, {
      patientId: joao.id,
      date: '2026-11-06',
      title: 'Café da manhã',
      dietMealId: plano[0]!.id,
      items: [
        { name: 'Pão', grams: 50, kcal: 300, protein_g: 4, carb_g: 29, fat_g: 1.5, fiber_g: null, source: 'taco', food_id: null, confidence: null },
      ],
    });

    const dia = await diaDe('2026-11-06');
    expect(dia.kcal).toBe(300);
    expect(dia.doneMeals).toBe(3);
    expect(dia.state).toBe('full');
  });

  it('dia registrado inteiro com calorias muito acima da meta é missed', async () => {
    for (const [indice, refeicao] of plano.entries()) {
      await createMealLog(h.db, {
        patientId: joao.id,
        date: '2026-11-07',
        title: refeicao.name,
        dietMealId: refeicao.id,
        items: [
          { name: `Item ${indice}`, grams: 400, kcal: 1500, protein_g: 20, carb_g: 150, fat_g: 60, fiber_g: null, source: 'manual', food_id: null, confidence: null },
        ],
      });
    }
    const dia = await diaDe('2026-11-07');
    expect(dia.doneMeals).toBe(3);
    expect(dia.kcal).toBe(4500); // mais que o dobro da meta
    expect(dia.state).toBe('missed');
  });

  it('sem meta de calorias, o dia é julgado só pelas refeições', async () => {
    const dia = await diaDe('2026-11-07', null);
    expect(dia.state).toBe('full');
  });
});

describe('resumo do período', () => {
  it('ignora os dias sem dado em vez de contá-los como falha', async () => {
    const resumo = summarize([
      { date: '1', state: 'full', plannedMeals: 3, doneMeals: 3, kcal: 0, kcalGoal: null, hasAnyRecord: true },
      { date: '2', state: 'no_data', plannedMeals: 3, doneMeals: 0, kcal: 0, kcalGoal: null, hasAnyRecord: false },
      { date: '3', state: 'no_data', plannedMeals: 3, doneMeals: 0, kcal: 0, kcalGoal: null, hasAnyRecord: false },
    ]);
    // Um dia cumprido e dois sem informação: 100%, não 33%. Quem não registrou
    // não disse que falhou.
    expect(resumo.rate).toBe(100);
    expect(resumo.state).toBe('full');
  });

  it('período inteiro sem dado é no_data, com taxa nula', async () => {
    const resumo = summarize([
      { date: '1', state: 'no_data', plannedMeals: 0, doneMeals: 0, kcal: 0, kcalGoal: null, hasAnyRecord: false },
    ]);
    expect(resumo.state).toBe('no_data');
    expect(resumo.rate).toBeNull();
  });

  it('o dia parcial vale meio dia na taxa', async () => {
    const resumo = summarize([
      { date: '1', state: 'full', plannedMeals: 3, doneMeals: 3, kcal: 0, kcalGoal: null, hasAnyRecord: true },
      { date: '2', state: 'partial', plannedMeals: 3, doneMeals: 1, kcal: 0, kcalGoal: null, hasAnyRecord: true },
    ]);
    expect(resumo.rate).toBe(75);
  });
});

describe('a rota do profissional', () => {
  it('devolve o calendário do período com o resumo', async () => {
    const resposta = await chamar(h.app, 'GET', `/patients/${joao.id}/adherence?days=30&to=2026-11-10`, {
      token: ana.token,
    });
    expect(resposta.status).toBe(200);
    expect(resposta.body.days).toHaveLength(30);
    expect(resposta.body.from).toBe('2026-10-12');
    expect(['full', 'partial', 'missed', 'no_data']).toContain(resposta.body.state);
    const estados = new Set(resposta.body.days.map((d: any) => d.state));
    // O período montado acima tem os quatro estados representados.
    expect(estados.has('full')).toBe(true);
    expect(estados.has('partial')).toBe(true);
    expect(estados.has('missed')).toBe(true);
    expect(estados.has('no_data')).toBe(true);
  });
});
