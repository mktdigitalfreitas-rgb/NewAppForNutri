import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  montarResumoDaCarteira,
  motivoDeAtencao,
  type FatosDoPaciente,
} from '../src/automations/resumo-da-carteira.js';
import { segundaDaSemana } from '../src/data/resumo-da-carteira.js';
import { addDays as addDias } from '../src/lib/dates.js';
import {
  chamar,
  criarApp,
  criarNutricionista,
  criarPaciente,
  criarPlano,
  diasAtras,
  hojeISO,
  planoDesdeSempre,
  type Harness,
  type Nutricionista,
  type Paciente,
} from './apoio.js';

const fatos = (parcial: Partial<FatosDoPaciente> = {}): FatosDoPaciente => ({
  patientId: 1,
  name: 'Mariana',
  diasSemRegistro: 0,
  diasSemRetornoSeu: 0,
  registrosNaSemana: 5,
  retornosNaSemana: 2,
  soEmoji: false,
  aderenciaAnterior: 'full',
  aderenciaDaSemana: 'full',
  ...parcial,
});

describe('o motivo de atenção', () => {
  it('quem sumiu entra com o número de dias sem registro', () => {
    const item = motivoDeAtencao(fatos({ diasSemRegistro: 4 }))!;
    expect(item.reason).toBe('sem_registro');
    expect(item.reasonDays).toBe(4);
    expect(item.action).toBe('abrir_conversa');
  });

  it('quem registrou e não recebeu retorno NENHUM aponta para o profissional', () => {
    const item = motivoDeAtencao(fatos({ registrosNaSemana: 6, retornosNaSemana: 0 }))!;
    expect(item.reason).toBe('sem_retorno_seu');
    expect(item.action).toBe('abrir_diario');
  });

  it('só emoji nas últimas semanas é um motivo, não uma acusação', () => {
    const item = motivoDeAtencao(fatos({ soEmoji: true }))!;
    expect(item.reason).toBe('so_emoji');
  });

  it('a aderência que caiu de cumprido para em parte entra na lista', () => {
    const item = motivoDeAtencao(
      fatos({ aderenciaAnterior: 'full', aderenciaDaSemana: 'partial' }),
    )!;
    expect(item.reason).toBe('aderencia_caiu');
  });

  it('quem está bem não entra na lista', () => {
    expect(motivoDeAtencao(fatos())).toBeNull();
  });

  it('um paciente tem UM motivo, o mais urgente', () => {
    // Sumiu E não recebeu retorno: a lista mostra o sumiço, que é o que
    // precisa de ação primeiro.
    const item = motivoDeAtencao(
      fatos({ diasSemRegistro: 9, registrosNaSemana: 2, retornosNaSemana: 0 }),
    )!;
    expect(item.reason).toBe('sem_registro');
  });
});

describe('o resumo montado', () => {
  const carteira = [
    fatos({ patientId: 1, name: 'Mariana', diasSemRegistro: 6, registrosNaSemana: 0 }),
    fatos({ patientId: 2, name: 'Beatriz', registrosNaSemana: 7, retornosNaSemana: 0 }),
    fatos({ patientId: 3, name: 'Carlos', registrosNaSemana: 4, retornosNaSemana: 3 }),
  ];
  const resumo = montarResumoDaCarteira({
    weekStart: '2026-12-21',
    weekEnd: '2026-12-27',
    pacientes: carteira,
    photoAnalyses: 9,
    firstWeek: false,
  });

  it('ordena por urgência de cuidado, e quem está bem fica no outro bloco', () => {
    expect(resumo.needsAttention.map((i) => i.name)).toEqual(['Mariana', 'Beatriz']);
    expect(resumo.doingWell.map((p) => p.name)).toEqual(['Carlos']);
  });

  it('todo item de atenção tem motivo E ação, nunca só o nome', () => {
    for (const item of resumo.needsAttention) {
      expect(item.reason).toBeTruthy();
      expect(item.action).toBeTruthy();
    }
  });

  it('não existe nota, posição nem pontuação por paciente', () => {
    const texto = JSON.stringify(resumo);
    expect(texto).not.toMatch(/"score"|"rank"|"position"|"nota"|"pontos"/);
    for (const item of resumo.needsAttention) {
      expect(Object.keys(item).sort()).toEqual(
        ['action', 'name', 'patientId', 'reason', 'reasonDays'].filter((k) =>
          Object.keys(item).includes(k),
        ).sort(),
      );
    }
    // "Indo bem" é só nome: sem detalhe, sem número, sem comparação.
    for (const pessoa of resumo.doingWell) {
      expect(Object.keys(pessoa).sort()).toEqual(['name', 'patientId']);
    }
  });

  it('os números são da carteira, não de cada pessoa', () => {
    expect(resumo.numbers).toEqual({
      activePatients: 3,
      patientsWithRecords: 2,
      recordsReceived: 11,
      responsesGiven: 5,
      photoAnalyses: 9,
    });
  });

  it('carteira sem ninguém precisando de atenção não inventa problema', () => {
    const tranquila = montarResumoDaCarteira({
      weekStart: '2026-12-21',
      weekEnd: '2026-12-27',
      pacientes: [fatos({ patientId: 1 }), fatos({ patientId: 2, name: 'Ana' })],
      photoAnalyses: 0,
      firstWeek: false,
    });
    expect(tranquila.needsAttention).toEqual([]);
    expect(tranquila.doingWell).toHaveLength(2);
  });

  it('a segunda-feira da semana sai certa', () => {
    expect(segundaDaSemana('2026-12-30')).toBe('2026-12-28');
    expect(segundaDaSemana('2026-12-28')).toBe('2026-12-28');
    expect(segundaDaSemana('2027-01-03')).toBe('2026-12-28');
  });
});

describe('o resumo no servidor', () => {
  let h: Harness;
  let ana: Nutricionista;
  let sumida: Paciente;
  let ativa: Paciente;
  let semanaPassada: string;

  beforeAll(async () => {
    h = await criarApp();
    ana = await criarNutricionista(h.app, 'ana.carteira@exemplo.com');
    sumida = await criarPaciente(h.app, ana, { email: 'sumida@exemplo.com', name: 'Zuleica' });
    ativa = await criarPaciente(h.app, ana, { email: 'ativa@exemplo.com', name: 'Beatriz' });
    await criarPlano(h.app, ana, ativa.id);
    await planoDesdeSempre(h.db);

    // A sumida registrou há muito tempo; a ativa registrou na semana que
    // fechou, e ninguém respondeu.
    await chamar(h.app, 'POST', '/me/meals', {
      token: sumida.token,
      body: { date: diasAtras(25), title: 'Almoço', items: [] },
    });
    // A ativa registrou no FIM da semana que fechou: assim o motivo dela não
    // é sumiço, e sim a ausência de retorno do profissional.
    semanaPassada = segundaDaSemana(diasAtras(7));
    for (const deslocamento of [4, 5, 6]) {
      await chamar(h.app, 'POST', '/me/meals', {
        token: ativa.token,
        body: { date: addDias(semanaPassada, deslocamento), title: 'Jantar', items: [] },
      });
    }
  });

  afterAll(async () => {
    await h.close();
  });

  it('o resumo lista quem sumiu, com o motivo', async () => {
    const r = await chamar(h.app, 'GET', '/digests/latest', { token: ana.token });
    expect(r.status).toBe(200);
    const nomes = r.body.digest.needsAttention.map((i: any) => i.name);
    expect(nomes).toContain('Zuleica');
    const item = r.body.digest.needsAttention.find((i: any) => i.name === 'Zuleica');
    expect(['sem_registro', 'nunca_registrou']).toContain(item.reason);
  });

  it('quem registrou e não recebeu retorno aparece pelo motivo do profissional', async () => {
    const r = await chamar(h.app, 'GET', `/digests/latest?week=${semanaPassada}`, {
      token: ana.token,
    });
    const item = r.body.digest.needsAttention.find((i: any) => i.name === 'Beatriz');
    expect(item).toBeDefined();
    expect(item.reason).toBe('sem_retorno_seu');
    expect(item.action).toBe('abrir_diario');
  });

  it('rodar o agendador duas vezes na semana não cria dois resumos', async () => {
    const primeira = await chamar(h.app, 'POST', '/automations/run', {
      token: ana.token,
      body: { date: hojeISO() },
    });
    expect(primeira.status).toBe(200);
    const segunda = await chamar(h.app, 'POST', '/automations/run', {
      token: ana.token,
      body: { date: hojeISO() },
    });
    expect(segunda.body.porAutomacao.resumo_da_carteira ?? 0).toBe(0);

    const lista = await chamar(h.app, 'GET', '/digests', { token: ana.token });
    const semanas = lista.body.digests.map((d: any) => d.weekStart);
    expect(new Set(semanas).size).toBe(semanas.length);
  });

  it('resumos de semanas antigas continuam abríveis', async () => {
    const antiga = segundaDaSemana(diasAtras(30));
    const r = await chamar(h.app, 'GET', `/digests/latest?week=${antiga}`, { token: ana.token });
    expect(r.status).toBe(200);
    expect(r.body.digest.weekStart).toBe(antiga);
  });

  it('o resumo de um profissional nunca contém paciente de outro', async () => {
    const bruna = await criarNutricionista(h.app, 'bruna.carteira@exemplo.com');
    await criarPaciente(h.app, bruna, { email: 'dela@exemplo.com', name: 'Paciente da Bruna' });

    const dela = await chamar(h.app, 'GET', '/digests/latest', { token: bruna.token });
    const texto = JSON.stringify(dela.body);
    expect(texto).not.toContain('Zuleica');
    expect(texto).not.toContain('Beatriz');

    const daAna = await chamar(h.app, 'GET', '/digests/latest', { token: ana.token });
    expect(JSON.stringify(daAna.body)).not.toContain('Paciente da Bruna');
  });

  it('nenhuma rota de paciente devolve o resumo', async () => {
    for (const url of ['/digests', '/digests/latest']) {
      const r = await chamar(h.app, 'GET', url, { token: ativa.token });
      expect(r.status, url).toBe(403);
    }
  });

  it('a automação pode ser desligada pelo profissional', async () => {
    const desligou = await chamar(h.app, 'PATCH', '/automations/resumo_da_carteira', {
      token: ana.token,
      body: { enabled: false },
    });
    expect(desligou.status).toBe(200);
    const estado = desligou.body.automations.find(
      (a: { chave: string }) => a.chave === 'resumo_da_carteira',
    );
    expect(estado.ligada).toBe(false);
  });
});
