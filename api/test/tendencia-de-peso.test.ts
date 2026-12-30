import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { serieComTendencia, tendenciaAtual } from '../src/lib/tendencia-de-peso.js';
import {
  chamar,
  criarApp,
  criarNutricionista,
  criarPaciente,
  diasAtras,
  hojeISO,
  type Harness,
  type Nutricionista,
  type Paciente,
} from './apoio.js';

/**
 * Peso em tendência (spec 09).
 *
 * A parte que importa é a aritmética: a tendência precisa FILTRAR o ruído de
 * um dia e ainda assim acompanhar uma mudança real. Os testes abaixo fixam
 * valores — se alguém mexer na meia-vida sem querer, eles falham.
 */
describe('a média móvel do peso', () => {
  /** 14 dias seguidos, descendo 100 g por dia a partir de 90 kg. */
  const serieDeQuatorzeDias = Array.from({ length: 14 }, (_, i) => ({
    date: diasAtras(13 - i),
    weightKg: Number((90 - i * 0.1).toFixed(1)),
  }));

  it('com menos de três pesagens não existe tendência', () => {
    const duas = serieDeQuatorzeDias.slice(0, 2);
    expect(serieComTendencia(duas).map((p) => p.trendKg)).toEqual([null, null]);
    expect(tendenciaAtual(duas)).toBeNull();
  });

  it('série conhecida de 14 pesagens dá a tendência esperada', () => {
    const serie = serieComTendencia(serieDeQuatorzeDias);
    expect(serie).toHaveLength(14);
    // O primeiro ponto ancora a conta no próprio peso.
    expect(serie[0]!.trendKg).toBe(90);
    expect(serie[0]!.trendReset).toBe(true);
    // Valores fixos: meia-vida de 7 dias, um ponto por dia.
    expect(serie[1]!.trendKg).toBeCloseTo(89.991, 3);
    expect(serie[6]!.trendKg).toBeCloseTo(89.83, 3);
    expect(serie[13]!.trendKg).toBeCloseTo(89.396, 3);
    // A tendência fica ATRÁS do peso cru numa descida — é o esperado de uma
    // média móvel, e é o que impede o susto do dia a dia.
    expect(serie[13]!.trendKg!).toBeGreaterThan(serie[13]!.weightKg);
  });

  it('um pico isolado de 1,5 kg move a tendência menos de 0,4 kg', () => {
    const estavel = Array.from({ length: 10 }, (_, i) => ({
      date: diasAtras(10 - i),
      weightKg: 80,
    }));
    const comPico = [...estavel, { date: hojeISO(), weightKg: 81.5 }];

    const semPico = tendenciaAtual(estavel)!;
    const depoisDoPico = tendenciaAtual(comPico)!;
    expect(depoisDoPico - semPico).toBeLessThan(0.4);
    expect(depoisDoPico - semPico).toBeGreaterThan(0);
  });

  it('uma lacuna de 30 dias reinicia a tendência', () => {
    const serie = serieComTendencia([
      { date: diasAtras(60), weightKg: 95 },
      { date: diasAtras(59), weightKg: 94.8 },
      { date: diasAtras(58), weightKg: 94.9 },
      // 30 dias sem pesar: o que veio antes não descreve mais o agora.
      { date: diasAtras(28), weightKg: 88 },
      { date: diasAtras(27), weightKg: 88.2 },
    ]);
    const depoisDaLacuna = serie[3]!;
    expect(depoisDaLacuna.trendKg).toBe(88);
    expect(depoisDaLacuna.trendReset).toBe(true);
    // E os pontos de antes da lacuna não viram o reinício.
    expect(serie[1]!.trendReset).toBeUndefined();
  });

  it('dias sem pesagem não interpolam valor, só pesam mais na leitura seguinte', () => {
    const seguidos = serieComTendencia([
      { date: diasAtras(3), weightKg: 80 },
      { date: diasAtras(2), weightKg: 80 },
      { date: diasAtras(1), weightKg: 82 },
    ]);
    const espacados = serieComTendencia([
      { date: diasAtras(17), weightKg: 80 },
      { date: diasAtras(16), weightKg: 80 },
      { date: diasAtras(1), weightKg: 82 },
    ]);
    // Mesmos três pesos; no segundo caso a última leitura está 15 dias
    // depois, e por isso pesa mais.
    expect(espacados[2]!.trendKg!).toBeGreaterThan(seguidos[2]!.trendKg!);
    expect(espacados).toHaveLength(3);
  });

  it('a ordem de entrada não importa', () => {
    const baralhada = [...serieDeQuatorzeDias].reverse();
    expect(serieComTendencia(baralhada)).toEqual(serieComTendencia(serieDeQuatorzeDias));
  });
});

describe('a tendência nas rotas de progresso', () => {
  let h: Harness;
  let ana: Nutricionista;
  let joao: Paciente;

  beforeAll(async () => {
    h = await criarApp();
    ana = await criarNutricionista(h.app, 'ana.tendencia@exemplo.com');
    joao = await criarPaciente(h.app, ana, { email: 'joao.tendencia@exemplo.com' });
  });

  afterAll(async () => {
    await h.close();
  });

  async function registrarPeso(diasNoPassado: number, kg: number): Promise<void> {
    const r = await chamar(h.app, 'POST', '/me/weight', {
      token: joao.token,
      body: { date: diasAtras(diasNoPassado), weightKg: kg },
    });
    expect(r.status).toBe(200);
  }

  it('com duas pesagens a API devolve trendKg nulo', async () => {
    await registrarPeso(5, 92);
    await registrarPeso(4, 92.6);
    const r = await chamar(h.app, 'GET', `/me/progress?days=30&to=${hojeISO()}`, {
      token: joao.token,
    });
    expect(r.body.weights).toHaveLength(2);
    expect(r.body.weights.every((p: any) => p.trendKg === null)).toBe(true);
  });

  it('a partir da terceira, cada ponto vem com a sua tendência', async () => {
    await registrarPeso(3, 91.8);
    await registrarPeso(2, 92.1);
    const r = await chamar(h.app, 'GET', `/me/progress?days=30&to=${hojeISO()}`, {
      token: joao.token,
    });
    const pontos = r.body.weights;
    expect(pontos).toHaveLength(4);
    expect(pontos.every((p: any) => typeof p.trendKg === 'number')).toBe(true);
    // A tendência não é o peso cru: ela está entre o primeiro e o último.
    const ultima = pontos[3].trendKg;
    expect(ultima).toBeGreaterThan(92);
    expect(ultima).toBeLessThan(92.2);
  });

  it('o profissional vê tendência, pontos crus e a meta na mesma resposta', async () => {
    const r = await chamar(h.app, 'GET', `/patients/${joao.id}/progress?days=90`, {
      token: ana.token,
    });
    expect(r.status).toBe(200);
    expect(r.body.targetWeightKg).toBe(80);
    expect(r.body.weights.length).toBeGreaterThanOrEqual(4);
    expect(typeof r.body.weights[r.body.weights.length - 1].trendKg).toBe('number');
    expect(typeof r.body.weights[0].weightKg).toBe('number');
  });

  it('com showWeight desligado o paciente não recebe peso nem tendência', async () => {
    const desligar = await chamar(h.app, 'PATCH', `/patients/${joao.id}/settings`, {
      token: ana.token,
      body: { showWeight: false },
    });
    expect(desligar.status).toBe(200);

    const r = await chamar(h.app, 'GET', `/me/progress?days=30&to=${hojeISO()}`, {
      token: joao.token,
    });
    expect(r.body.weights).toBeUndefined();
    expect(JSON.stringify(r.body)).not.toContain('trendKg');
    expect(JSON.stringify(r.body)).not.toContain('targetWeightKg');

    // E o profissional continua vendo tudo.
    const ficha = await chamar(h.app, 'GET', `/patients/${joao.id}/progress`, {
      token: ana.token,
    });
    expect(typeof ficha.body.weights[ficha.body.weights.length - 1].trendKg).toBe('number');
  });
});
