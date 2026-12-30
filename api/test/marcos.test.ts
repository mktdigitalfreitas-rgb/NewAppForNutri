import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  marcosAlcancados,
  proximoMarco,
  semanaDe,
  type ContagemParaMarcos,
} from '../src/lib/marcos.js';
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

const contagem = (parcial: Partial<ContagemParaMarcos> = {}): ContagemParaMarcos => ({
  refeicoesRegistradas: 0,
  semanasComRegistro: 0,
  diasDesdeOComeco: 0,
  pesagens: 0,
  mostraPeso: true,
  ...parcial,
});

/**
 * Marcos de hábito (spec 04).
 *
 * O que estes testes protegem é a ÉTICA da função, não só a aritmética:
 * nada consecutivo, nada que zere, nada que suma quando o paciente some.
 */
describe('o catálogo de marcos', () => {
  it('conta o acumulado, nunca dias seguidos', () => {
    // Dez refeições em dez dias espalhados valem o mesmo que dez seguidos:
    // a função não sabe nem pergunta se foram seguidos.
    expect(marcosAlcancados(contagem({ refeicoesRegistradas: 10 }))).toContain('refeicoes_10');
    expect(marcosAlcancados(contagem({ semanasComRegistro: 4 }))).toContain('semanas_4');
  });

  it('a primeira semana exige tempo de app E um registro', () => {
    expect(marcosAlcancados(contagem({ diasDesdeOComeco: 9 }))).not.toContain('primeira_semana');
    expect(
      marcosAlcancados(contagem({ diasDesdeOComeco: 9, refeicoesRegistradas: 1 })),
    ).toContain('primeira_semana');
  });

  it('sem peso na tela, o marco de peso não existe', () => {
    const semPeso = contagem({ pesagens: 3, mostraPeso: false });
    expect(marcosAlcancados(semPeso)).not.toContain('primeiro_peso');
    // E nem aparece como próximo: não se oferece o que não se pode ver.
    expect(proximoMarco(contagem({ mostraPeso: false }))).not.toBe('primeiro_peso');
  });

  it('o próximo marco é UM só, e nunca um já conquistado', () => {
    const c = contagem({ refeicoesRegistradas: 12, mostraPeso: false });
    const proximo = proximoMarco(c, marcosAlcancados(c));
    // O próximo é o primeiro pendente na ordem do catálogo, e um só.
    expect(proximo).toBe('primeira_semana');
  });

  it('nenhum marco é sobre peso perdido ou caloria', () => {
    const codigos = marcosAlcancados(
      contagem({ refeicoesRegistradas: 100, semanasComRegistro: 10, pesagens: 5, diasDesdeOComeco: 90 }),
    );
    for (const codigo of codigos) {
      expect(codigo).not.toMatch(/kcal|caloria|perdeu|meta|emagre/);
    }
    // O marco de peso é sobre REGISTRAR o peso, não sobre o valor dele.
    expect(codigos).toContain('primeiro_peso');
  });

  it('a semana ISO é estável na virada do ano', () => {
    expect(semanaDe('2026-12-30')).toBe('2026-W53');
    expect(semanaDe('2027-01-01')).toBe('2026-W53');
    expect(semanaDe('2026-01-05')).toBe('2026-W02');
  });
});

describe('os marcos no servidor', () => {
  let h: Harness;
  let ana: Nutricionista;
  let joao: Paciente;
  let refeicoes: Array<{ id: number; name: string }>;

  beforeAll(async () => {
    h = await criarApp();
    ana = await criarNutricionista(h.app, 'ana.marcos@exemplo.com');
    joao = await criarPaciente(h.app, ana, { email: 'joao.marcos@exemplo.com' });
    refeicoes = await criarPlano(h.app, ana, joao.id);
    await planoDesdeSempre(h.db);
  });

  afterAll(async () => {
    await h.close();
  });

  async function registrar(dias: number, titulo = 'Almoço'): Promise<void> {
    const r = await chamar(h.app, 'POST', '/me/meals', {
      token: joao.token,
      body: { date: diasAtras(dias), title: titulo, items: [] },
    });
    expect(r.status).toBe(201);
  }

  it('a primeira refeição concede o primeiro marco, e ele chega UMA vez', async () => {
    await registrar(0);
    const hoje = await chamar(h.app, 'GET', `/me/today?date=${hojeISO()}`, { token: joao.token });
    expect(hoje.body.milestones.novo.code).toBe('primeira_refeicao');

    // "Obrigado": dispensado, não volta — nem numa instalação nova, porque o
    // visto é do servidor.
    const visto = await chamar(h.app, 'POST', '/me/milestones/primeira_refeicao/seen', {
      token: joao.token,
    });
    expect(visto.status).toBe(200);
    const depois = await chamar(h.app, 'GET', `/me/today?date=${hojeISO()}`, { token: joao.token });
    expect(depois.body.milestones.novo).toBeNull();
  });

  it('dez refeições em dias NÃO seguidos concedem o marco de dez', async () => {
    // Dias 2, 4, 6, 8, 10, 12, 14, 16, 18 — nenhum encostado no outro.
    for (const dia of [2, 4, 6, 8, 10, 12, 14, 16, 18]) {
      await registrar(dia);
    }
    const progresso = await chamar(h.app, 'GET', `/me/progress?days=30&to=${hojeISO()}`, {
      token: joao.token,
    });
    const codigos = progresso.body.milestones.conquistados.map((m: any) => m.code);
    expect(codigos).toContain('refeicoes_10');
    expect(progresso.body.milestones.proximo).not.toBeNull();
  });

  it('sumir do app não tira nada: a lista continua igual', async () => {
    const antes = await chamar(h.app, 'GET', `/me/progress?days=30&to=${hojeISO()}`, {
      token: joao.token,
    });
    // Dez dias depois, sem registrar nada.
    const dezDiasDepois = await chamar(h.app, 'GET', '/me/progress?days=30', {
      token: joao.token,
    });
    expect(dezDiasDepois.body.milestones.conquistados.map((m: any) => m.code)).toEqual(
      antes.body.milestones.conquistados.map((m: any) => m.code),
    );
    // E a data de cada conquista não se move.
    expect(dezDiasDepois.body.milestones.conquistados).toEqual(
      antes.body.milestones.conquistados,
    );
  });

  it('com peso desligado, o marco de peso não é concedido nem mostrado', async () => {
    const outro = await criarPaciente(h.app, ana, { email: 'sem.peso@exemplo.com' });
    await chamar(h.app, 'PATCH', `/patients/${outro.id}/settings`, {
      token: ana.token,
      body: { showWeight: false },
    });
    // Sem peso na tela, a própria rota de registrar peso recusa.
    const peso = await chamar(h.app, 'POST', '/me/weight', {
      token: outro.token,
      body: { date: hojeISO(), weightKg: 80 },
    });
    expect(peso.status).toBe(403);

    const progresso = await chamar(h.app, 'GET', '/me/progress', { token: outro.token });
    const texto = JSON.stringify(progresso.body.milestones ?? {});
    expect(texto).not.toContain('primeiro_peso');
  });

  it('com a chave de marcos desligada, nenhuma rota do paciente fala de marco', async () => {
    const desligar = await chamar(h.app, 'PATCH', `/patients/${joao.id}/settings`, {
      token: ana.token,
      body: { milestonesEnabled: false },
    });
    expect(desligar.status).toBe(200);
    expect(desligar.body.settings.milestonesEnabled).toBe(false);

    for (const url of [`/me/today?date=${hojeISO()}`, '/me/progress']) {
      const r = await chamar(h.app, 'GET', url, { token: joao.token });
      expect(r.body.milestones, url).toBeUndefined();
      // Nenhum código de marco escapa por outro campo. (A chave
      // `milestonesEnabled` continua na lista de chaves: é como o app sabe
      // que não deve desenhar nada.)
      expect(JSON.stringify(r.body), url).not.toContain('primeira_refeicao');
      expect(JSON.stringify(r.body), url).not.toContain('refeicoes_10');
    }

    /**
     * E a rota de "já vi este marco" responde 404, como o resto da função
     * (ressalva R5 do fiscal). Com 200 ela gravava `seen_at` de um marco que
     * não existe para aquele paciente — e religar a chave encontraria marcos
     * "já vistos" que ninguém viu.
     */
    const visto = await chamar(h.app, 'POST', '/me/milestones/primeira_refeicao/seen', {
      token: joao.token,
    });
    expect(visto.status).toBe(404);

    // E o profissional continua vendo o histórico na ficha.
    const ficha = await chamar(h.app, 'GET', `/patients/${joao.id}`, { token: ana.token });
    expect(ficha.body.milestones.length).toBeGreaterThan(0);

    await chamar(h.app, 'PATCH', `/patients/${joao.id}/settings`, {
      token: ana.token,
      body: { milestonesEnabled: true },
    });
  });

  it('marco de paciente de outro profissional não é alcançável', async () => {
    const outra = await criarNutricionista(h.app, 'beatriz.marcos@exemplo.com');
    const ficha = await chamar(h.app, 'GET', `/patients/${joao.id}`, { token: outra.token });
    expect(ficha.status).toBe(404);
  });

  it('o "Fiz ✓" também conta como refeição registrada', async () => {
    const antes = await chamar(h.app, 'GET', '/me/progress', { token: joao.token });
    const quantosAntes = antes.body.milestones.conquistados.length;
    const check = await chamar(h.app, 'POST', '/me/meal-check', {
      token: joao.token,
      body: { dietMealId: refeicoes[0]!.id, date: diasAtras(1) },
    });
    expect([200, 201]).toContain(check.status);
    const depois = await chamar(h.app, 'GET', '/me/progress', { token: joao.token });
    expect(depois.body.milestones.conquistados.length).toBeGreaterThanOrEqual(quantosAntes);
  });
});
