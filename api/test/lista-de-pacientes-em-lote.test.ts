/**
 * A lista do profissional em CONSULTAS FIXAS, não uma por paciente.
 *
 * `GET /patients` montava cada linha com 9 consultas (6 da aderência, mais o
 * último registro, as não lidas e o último peso) — N+1 no banco. Com 63
 * pacientes eram ~570 idas: 139 ms no Postgres local do desenvolvimento, e
 * cada uma dessas idas paga latência de rede no Supabase.
 *
 * O risco de trocar isso é silencioso: a aderência lê o plano COMO ELE ERA em
 * cada dia (`effective_from`/`effective_to`, migração 8), e uma consulta em
 * lote escrita de qualquer jeito mistura paciente com paciente ou perde o
 * arquivamento. Por isso estes testes comparam, paciente a paciente, o
 * resultado em lote com o de um por vez — inclusive com refeição arquivada
 * no meio do caminho.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  adherenceForRange,
  adherenceForRangeMany,
  lastActivityDate,
  lastActivityDateMany,
  weekSummaryMany,
} from '../src/data/adherence.js';
import { lastWeight, lastWeightMany } from '../src/data/logs.js';
import { countUnread, countUnreadMany } from '../src/data/messages.js';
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
const pacientes: Paciente[] = [];

const PLANO = [
  { name: 'Café da manhã', time: '07:30', kcal: 450 },
  { name: 'Almoço', time: '12:30', kcal: 800 },
  { name: 'Jantar', time: '19:30', kcal: 650 },
];

beforeAll(async () => {
  h = await criarApp();
  ana = await criarNutricionista(h.app, 'ana.lote@exemplo.com');

  for (let i = 0; i < 3; i += 1) {
    const paciente = await criarPaciente(h.app, ana, {
      email: `lote${i}@exemplo.com`,
      name: `Paciente de Lote ${i}`,
    });
    pacientes.push(paciente);

    await chamar(h.app, 'PUT', `/patients/${paciente.id}/plan`, {
      token: ana.token,
      body: { meals: PLANO },
    });
    // O plano vale desde sempre: sem isto, só os dias a partir de hoje contam.
    await planoDesdeSempre(h.db);
    const plano = await chamar(h.app, 'GET', `/patients/${paciente.id}/plan`, {
      token: ana.token,
    });
    const refeicoes: { id: number }[] = plano.body.meals;

    // Cada paciente com um padrão diferente: um cumpre tudo, outro uma
    // refeição, o terceiro nada. Se a consulta em lote misturar as linhas, os
    // números trocam de dono e o teste vê.
    for (let dia = 0; dia < 5; dia += 1) {
      const data = diasAtras(dia);
      const quantas = i === 0 ? refeicoes.length : i === 1 ? 1 : 0;
      for (const refeicao of refeicoes.slice(0, quantas)) {
        await chamar(h.app, 'POST', '/me/meal-check', {
          token: paciente.token,
          body: { dietMealId: refeicao.id, date: data, done: true },
        });
      }
    }

    if (i === 1) {
      await chamar(h.app, 'POST', '/me/weight', {
        token: paciente.token,
        body: { weightKg: 80 + i, date: diasAtras(2) },
      });
      await chamar(h.app, 'POST', '/me/messages', {
        token: paciente.token,
        body: { body: 'Uma dúvida sobre o jantar.' },
      });
    }
  }
});

afterAll(async () => {
  await h.close();
});

const ids = (): number[] => pacientes.map((paciente) => paciente.id);

describe('as consultas em lote dão o MESMO resultado que uma por paciente', () => {
  it('aderência de 30 dias, dia a dia, paciente a paciente', async () => {
    const de = diasAtras(29);
    const ate = hojeISO();
    const emLote = await adherenceForRangeMany(h.db, ids(), de, ate, () => 2100);
    for (const paciente of pacientes) {
      const sozinho = await adherenceForRange(h.db, paciente.id, de, ate, 2100);
      expect(emLote.get(paciente.id)).toEqual(sozinho);
    }
  });

  it('respeita o arquivamento de uma refeição (migração 8)', async () => {
    const paciente = pacientes[0]!;
    const plano = await chamar(h.app, 'GET', `/patients/${paciente.id}/plan`, {
      token: ana.token,
    });
    const refeicoes: { id: number; name: string }[] = plano.body.meals;
    // Tira o jantar do plano: ele fica arquivado, não apagado.
    await chamar(h.app, 'PUT', `/patients/${paciente.id}/plan`, {
      token: ana.token,
      body: { meals: refeicoes.filter((r) => r.name !== 'Jantar').map((r) => ({ name: r.name })) },
    });
    await planoDesdeSempre(h.db);

    const de = diasAtras(29);
    const ate = hojeISO();
    const emLote = await adherenceForRangeMany(h.db, ids(), de, ate, () => 2100);
    const sozinho = await adherenceForRange(h.db, paciente.id, de, ate, 2100);
    expect(emLote.get(paciente.id)).toEqual(sozinho);
    // E o passado não virou "3 de 2": o cumprido é filtrado pelo planejado.
    for (const dia of sozinho) {
      expect(dia.doneMeals).toBeLessThanOrEqual(dia.plannedMeals);
    }
  });

  it('último registro, não lidas e último peso', async () => {
    const ultimos = await lastActivityDateMany(h.db, ids());
    const naoLidas = await countUnreadMany(h.db, ids(), 'nutritionist');
    const pesos = await lastWeightMany(h.db, ids());

    for (const paciente of pacientes) {
      expect(ultimos.get(paciente.id)).toEqual(await lastActivityDate(h.db, paciente.id));
      expect(naoLidas.get(paciente.id)).toEqual(
        await countUnread(h.db, paciente.id, 'nutritionist'),
      );
      const peso = await lastWeight(h.db, paciente.id);
      expect(pesos.get(paciente.id)?.weight_kg ?? null).toEqual(peso?.weight_kg ?? null);
    }
  });

  it('a semana da lista bate com a semana calculada em lote', async () => {
    const semanas = await weekSummaryMany(
      h.db,
      pacientes.map((paciente) => ({ id: paciente.id, kcalGoal: 2100 })),
      hojeISO(),
    );
    const lista = await chamar(h.app, 'GET', '/patients', { token: ana.token });
    expect(lista.status).toBe(200);
    const linhas = lista.body.patients as {
      id: number;
      weekState: string;
      weekRate: number | null;
    }[];
    expect(linhas.length).toBeGreaterThanOrEqual(3);
    for (const linha of linhas) {
      const semana = semanas.get(linha.id);
      if (!semana) continue;
      expect(linha.weekState).toBe(semana.state);
      expect(linha.weekRate).toBe(semana.rate);
    }
  });

  it('paciente sem nada não vira `undefined` em lugar nenhum', async () => {
    const vazio = await criarPaciente(h.app, ana, {
      email: 'lote-vazio@exemplo.com',
      name: 'Paciente Sem Nada',
    });
    const emLote = await adherenceForRangeMany(
      h.db,
      [vazio.id],
      diasAtras(6),
      hojeISO(),
      () => null,
    );
    expect(emLote.get(vazio.id)).toHaveLength(7);
    expect(emLote.get(vazio.id)!.every((dia) => dia.state === 'no_data')).toBe(true);
    expect((await lastActivityDateMany(h.db, [vazio.id])).get(vazio.id)).toBeNull();
    expect((await countUnreadMany(h.db, [vazio.id], 'nutritionist')).get(vazio.id)).toBe(0);
    expect((await lastWeightMany(h.db, [vazio.id])).get(vazio.id)).toBeUndefined();
  });

  it('lista vazia não quebra nenhuma das consultas em lote', async () => {
    expect((await adherenceForRangeMany(h.db, [], diasAtras(6), hojeISO(), () => null)).size).toBe(
      0,
    );
    expect((await lastActivityDateMany(h.db, [])).size).toBe(0);
    expect((await countUnreadMany(h.db, [], 'nutritionist')).size).toBe(0);
    expect((await lastWeightMany(h.db, [])).size).toBe(0);
  });
});
