import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  chamar,
  criarApp,
  criarNutricionista,
  criarPaciente,
  hojeISO,
  ontemISO,
  type Harness,
  type Nutricionista,
  type Paciente,
} from './apoio.js';

/**
 * Água em um toque — o lado do servidor (spec 03).
 *
 * O que estes testes cobrem é a parte da spec que NÃO depende de aparelho:
 * o total acumulado por dia, a unicidade por `(task_id, date)`, o dia anterior
 * que continua gravado na data dele, e o fato de passar da meta não ser erro.
 * Os três botões, o desfazer e a fila de envio pendente são da tela, e estão
 * no roteiro de teste manual.
 */
describe('registro rápido de água', () => {
  let h: Harness;
  let nutri: Nutricionista;
  let paciente: Paciente;
  let tarefaDeAgua: number;

  beforeAll(async () => {
    h = await criarApp();
    nutri = await criarNutricionista(h.app, 'ana.agua@exemplo.com');
    paciente = await criarPaciente(h.app, nutri, { email: 'agua@exemplo.com' });

    const rotina = await chamar(h.app, 'PUT', `/patients/${paciente.id}/routine`, {
      token: nutri.token,
      body: {
        tasks: [
          { kind: 'water', label: 'Beber 2 L de água', target: 2000, unit: 'ml' },
          { kind: 'sleep', label: 'Dormir 7 h', target: 7, unit: 'h' },
        ],
      },
    });
    expect(rotina.status).toBe(200);

    const plano = await chamar(h.app, 'GET', '/me/plan', { token: paciente.token });
    const agua = plano.body.routine.find((t: { kind: string }) => t.kind === 'water');
    expect(agua).toBeDefined();
    tarefaDeAgua = agua.id;
  });

  afterAll(async () => {
    await h.close();
  });

  it('três copos de 500 ml deixam o dia em 1500 ml', async () => {
    // A tela soma e manda o TOTAL, nunca o incremento: `routine_checks` é
    // único por (task_id, date). Aqui reproduzimos os três envios.
    for (const total of [500, 1000, 1500]) {
      const r = await chamar(h.app, 'POST', '/me/routine-check', {
        token: paciente.token,
        body: { taskId: tarefaDeAgua, date: hojeISO(), value: total, done: total >= 2000 },
      });
      expect(r.status).toBe(200);
    }

    const hoje = await chamar(h.app, 'GET', `/me/today?date=${hojeISO()}`, {
      token: paciente.token,
    });
    const tarefa = hoje.body.routine.find((t: { id: number }) => t.id === tarefaDeAgua);
    expect(tarefa.value).toBe(1500);
    // Ainda não bateu a meta, e isso NÃO é um estado de erro em lugar nenhum.
    expect(tarefa.done).toBe(false);
  });

  it('o valor do dia sobrevive a fechar e reabrir, e cada dia guarda o seu', async () => {
    await chamar(h.app, 'POST', '/me/routine-check', {
      token: paciente.token,
      body: { taskId: tarefaDeAgua, date: ontemISO(), value: 800, done: false },
    });

    const ontem = await chamar(h.app, 'GET', `/me/today?date=${ontemISO()}`, {
      token: paciente.token,
    });
    const hoje = await chamar(h.app, 'GET', `/me/today?date=${hojeISO()}`, {
      token: paciente.token,
    });

    expect(ontem.body.routine.find((t: { id: number }) => t.id === tarefaDeAgua).value).toBe(800);
    // Depois da meia-noite do fuso do aparelho o cartão volta a zero, e o
    // valor da véspera continua na data dele.
    expect(hoje.body.routine.find((t: { id: number }) => t.id === tarefaDeAgua).value).toBe(1500);
  });

  it('passar da meta é aceito e marca a tarefa como feita, sem nenhum erro', async () => {
    const r = await chamar(h.app, 'POST', '/me/routine-check', {
      token: paciente.token,
      body: { taskId: tarefaDeAgua, date: hojeISO(), value: 2600, done: true },
    });
    expect(r.status).toBe(200);

    const hoje = await chamar(h.app, 'GET', `/me/today?date=${hojeISO()}`, {
      token: paciente.token,
    });
    const tarefa = hoje.body.routine.find((t: { id: number }) => t.id === tarefaDeAgua);
    expect(tarefa.value).toBe(2600);
    expect(tarefa.done).toBe(true);
  });

  it('tarefa de outro paciente não aceita registro', async () => {
    const outro = await criarPaciente(h.app, nutri, { email: 'outro.agua@exemplo.com' });
    const r = await chamar(h.app, 'POST', '/me/routine-check', {
      token: outro.token,
      body: { taskId: tarefaDeAgua, date: hojeISO(), value: 500, done: false },
    });
    expect(r.status).toBe(404);
  });
});
