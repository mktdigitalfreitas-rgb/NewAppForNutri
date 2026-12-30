/**
 * Desfazer com recibo.
 *
 * O que estes testes seguram, em ordem de importância:
 *
 *  1. **A varredura.** Um registro removido tem de sumir de TODA leitura — a
 *     do paciente e a do profissional. É o teste que morde quando alguém
 *     escrever uma consulta nova sem `deleted_at IS NULL`: apagar a condição
 *     de qualquer uma das consultas deixa esta suíte vermelha.
 *  2. **A regra de quem pode o quê.** Nutricionista não remove registro de
 *     paciente, paciente não alcança o recibo de outro, e só quem removeu
 *     desfaz.
 *  3. **O prazo.** Vencido, não desfaz; e o expurgo apaga de verdade, com a
 *     foto junto.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findMealLog } from '../src/data/logs.js';
import {
  JANELA_DE_DESFAZER_HORAS,
  estadoDoRecibo,
  expurgarRemocoesVencidas,
  removerRefeicao,
} from '../src/data/remocoes.js';
import type { RemovalReceiptRow } from '../src/data/types.js';
import {
  carregarAlimentos,
  chamar,
  criarApp,
  criarNutricionista,
  criarPaciente,
  criarPlano,
  diasAtras,
  hojeISO,
  planoDesdeSempre,
  PNG_1X1,
  type Harness,
  type Nutricionista,
  type Paciente,
} from './apoio.js';

const recibo = (parcial: Partial<RemovalReceiptRow> = {}): RemovalReceiptRow => ({
  id: 1,
  patient_id: 1,
  actor_user_id: 1,
  actor_role: 'patient',
  entity: 'meal_log',
  entity_id: 1,
  entity_date: hojeISO(),
  summary: 'Almoço',
  removed_at: new Date().toISOString(),
  undo_until: new Date(Date.now() + 3_600_000).toISOString(),
  closed_at: null,
  closed_reason: null,
  ...parcial,
});

describe('o estado do recibo', () => {
  it('aberto e dentro do prazo: dá para desfazer', () => {
    expect(estadoDoRecibo(recibo())).toBe('pode_desfazer');
  });

  it('o prazo é conferido pelo RELÓGIO, não por um campo gravado', () => {
    // Sem isto, um expurgo atrasado reabriria a janela sozinho: o recibo
    // continuaria "aberto" dias depois do prazo.
    const vencido = recibo({ undo_until: new Date(Date.now() - 1000).toISOString() });
    expect(estadoDoRecibo(vencido)).toBe('vencido');
  });

  it('fechado manda no estado', () => {
    expect(estadoDoRecibo(recibo({ closed_at: 'x', closed_reason: 'desfeito' }))).toBe('desfeito');
    expect(estadoDoRecibo(recibo({ closed_at: 'x', closed_reason: 'substituido' }))).toBe(
      'substituido',
    );
  });
});

describe('remover uma refeição, desfazer e o recibo', () => {
  let h: Harness;
  let nutri: Nutricionista;
  let paciente: Paciente;

  beforeAll(async () => {
    h = await criarApp();
    await carregarAlimentos(h.db);
    nutri = await criarNutricionista(h.app, 'ana.desfazer@exemplo.com');
    paciente = await criarPaciente(h.app, nutri, { email: 'desfazer@exemplo.com' });
    await criarPlano(h.app, nutri, paciente.id);
    await planoDesdeSempre(h.db);
  });

  afterAll(async () => {
    await h.close();
  });

  const registrarRefeicao = async (date = hojeISO()): Promise<number> => {
    const criada = await chamar(h.app, 'POST', '/me/meals', {
      token: paciente.token,
      body: {
        date,
        title: 'Almoço',
        items: [
          {
            name: 'Arroz',
            grams: 150,
            kcal: 192,
            protein_g: 3.8,
            carb_g: 42,
            fat_g: 0.3,
            source: 'taco',
          },
        ],
      },
    });
    expect(criada.status).toBe(201);
    return criada.body.meal.id;
  };

  it('a remoção devolve um recibo que diz o quê, de quando e até quando', async () => {
    const id = await registrarRefeicao();
    const removida = await chamar(h.app, 'DELETE', `/me/meals/${id}`, { token: paciente.token });

    expect(removida.status).toBe(200);
    expect(removida.body.recibo.tipo).toBe('refeicao');
    expect(removida.body.recibo.descricao).toBe('Almoço');
    expect(removida.body.recibo.data).toBe(hojeISO());
    expect(removida.body.recibo.estado).toBe('pode_desfazer');
    // O prazo é o declarado, não um número solto no meio do código.
    const horas =
      (new Date(removida.body.recibo.podeDesfazerAte).getTime() -
        new Date(removida.body.recibo.removidoEm).getTime()) /
      3_600_000;
    expect(Math.round(horas)).toBe(JANELA_DE_DESFAZER_HORAS);
  });

  it('o recibo NÃO fala de caloria nem de peso', async () => {
    const id = await registrarRefeicao();
    const removida = await chamar(h.app, 'DELETE', `/me/meals/${id}`, { token: paciente.token });
    // É lido por quem pode ter os números desligados pelo profissional.
    expect(JSON.stringify(removida.body.recibo)).not.toMatch(/kcal|192/i);
  });

  it('a refeição removida some de TODAS as leituras, dos dois lados', async () => {
    const id = await registrarRefeicao();
    await chamar(h.app, 'DELETE', `/me/meals/${id}`, { token: paciente.token });

    const hoje = await chamar(h.app, 'GET', `/me/today?date=${hojeISO()}`, {
      token: paciente.token,
    });
    const diario = await chamar(h.app, 'GET', '/me/diary', { token: paciente.token });
    const diarioDaNutri = await chamar(h.app, 'GET', `/patients/${paciente.id}/diary`, {
      token: nutri.token,
    });
    const feed = await chamar(h.app, 'GET', '/feed', { token: nutri.token });
    const relatorio = await chamar(h.app, 'GET', `/patients/${paciente.id}/report`, {
      token: nutri.token,
    });

    expect(hoje.body.meals.map((m: { id: number }) => m.id)).not.toContain(id);
    expect(diario.body.meals.map((m: { id: number }) => m.id)).not.toContain(id);
    expect(diarioDaNutri.body.meals.map((m: { id: number }) => m.id)).not.toContain(id);
    expect(
      feed.body.items.filter((i: { kind: string; refId: number }) => i.kind === 'meal' && i.refId === id),
    ).toHaveLength(0);
    expect(relatorio.body.meals?.map((m: { id: number }) => m.id) ?? []).not.toContain(id);
  });

  it('e some também das CONTAS: total do dia, aderência e marcos', async () => {
    const dia = diasAtras(2);
    const antes = await chamar(h.app, 'GET', `/me/today?date=${dia}`, { token: paciente.token });
    const id = await registrarRefeicao(dia);
    const comRegistro = await chamar(h.app, 'GET', `/me/today?date=${dia}`, {
      token: paciente.token,
    });
    expect(comRegistro.body.totals.kcal).toBeGreaterThan(antes.body.totals.kcal);

    await chamar(h.app, 'DELETE', `/me/meals/${id}`, { token: paciente.token });
    const depois = await chamar(h.app, 'GET', `/me/today?date=${dia}`, { token: paciente.token });
    expect(depois.body.totals.kcal).toBe(antes.body.totals.kcal);

    // A aderência daquele dia não pode continuar contando a refeição removida.
    const aderencia = await chamar(
      h.app,
      'GET',
      `/patients/${paciente.id}/adherence?days=7`,
      { token: nutri.token },
    );
    const diaNaLista = aderencia.body.days.find((d: { date: string }) => d.date === dia);
    expect(diaNaLista.kcal).toBe(0);
  });

  it('desfazer dentro do prazo traz a refeição de volta, inteira', async () => {
    const id = await registrarRefeicao();
    const removida = await chamar(h.app, 'DELETE', `/me/meals/${id}`, { token: paciente.token });

    const desfeita = await chamar(
      h.app,
      'POST',
      `/me/removals/${removida.body.recibo.id}/undo`,
      { token: paciente.token },
    );
    expect(desfeita.status).toBe(200);
    expect(desfeita.body.recibo.estado).toBe('desfeito');

    const diario = await chamar(h.app, 'GET', '/me/diary', { token: paciente.token });
    const voltou = diario.body.meals.find((m: { id: number }) => m.id === id);
    expect(voltou).toBeDefined();
    expect(voltou.title).toBe('Almoço');
    expect(voltou.kcal).toBe(192);
  });

  it('desfazer duas vezes não é erro, e não ressuscita nada duas vezes', async () => {
    const id = await registrarRefeicao();
    const removida = await chamar(h.app, 'DELETE', `/me/meals/${id}`, { token: paciente.token });
    const url = `/me/removals/${removida.body.recibo.id}/undo`;

    const primeira = await chamar(h.app, 'POST', url, { token: paciente.token });
    const segunda = await chamar(h.app, 'POST', url, { token: paciente.token });
    expect(primeira.status).toBe(200);
    expect(segunda.status).toBe(200);

    const diario = await chamar(h.app, 'GET', '/me/diary', { token: paciente.token });
    expect(diario.body.meals.filter((m: { id: number }) => m.id === id)).toHaveLength(1);
  });

  it('remover duas vezes gera UM recibo, e o segundo toque não reabre prazo', async () => {
    const id = await registrarRefeicao();
    const primeira = await chamar(h.app, 'DELETE', `/me/meals/${id}`, { token: paciente.token });
    // A refeição já não é encontrada: a segunda chamada é 404, e não um
    // recibo novo pendurado no mesmo registro.
    const segunda = await chamar(h.app, 'DELETE', `/me/meals/${id}`, { token: paciente.token });
    expect(primeira.status).toBe(200);
    expect(segunda.status).toBe(404);

    const recibos = await chamar(h.app, 'GET', '/me/removals', { token: paciente.token });
    const doRegistro = recibos.body.recibos.filter(
      (r: { id: number }) => r.id === primeira.body.recibo.id,
    );
    expect(doRegistro).toHaveLength(1);
  });

  it('a lista de recibos guarda o que JÁ foi desfeito (é esse o ponto do recibo)', async () => {
    const id = await registrarRefeicao();
    const removida = await chamar(h.app, 'DELETE', `/me/meals/${id}`, { token: paciente.token });
    await chamar(h.app, 'POST', `/me/removals/${removida.body.recibo.id}/undo`, {
      token: paciente.token,
    });

    const recibos = await chamar(h.app, 'GET', '/me/removals', { token: paciente.token });
    const encontrado = recibos.body.recibos.find(
      (r: { id: number }) => r.id === removida.body.recibo.id,
    );
    expect(encontrado.estado).toBe('desfeito');
    expect(recibos.body.janelaDeDesfazerHoras).toBe(JANELA_DE_DESFAZER_HORAS);
  });

  it('refeição removida não aceita edição nem comentário', async () => {
    const id = await registrarRefeicao();
    await chamar(h.app, 'DELETE', `/me/meals/${id}`, { token: paciente.token });

    const edicao = await chamar(h.app, 'PATCH', `/me/meals/${id}`, {
      token: paciente.token,
      body: { title: 'Outro nome' },
    });
    const comentario = await chamar(
      h.app,
      'POST',
      `/patients/${paciente.id}/meals/${id}/comments`,
      { token: nutri.token, body: { emoji: '👏' } },
    );
    expect(edicao.status).toBe(404);
    expect(comentario.status).toBe(404);
  });

  it('depois do prazo não desfaz mais, e a mensagem explica', async () => {
    const id = await registrarRefeicao();
    const removida = await chamar(h.app, 'DELETE', `/me/meals/${id}`, { token: paciente.token });
    // Envelhece o recibo direto no banco: é o único jeito de passar do prazo
    // sem esperar 72 horas.
    await h.db.run(
      `UPDATE removal_receipts SET undo_until = now() - interval '1 minute' WHERE id = @id`,
      { id: removida.body.recibo.id },
    );

    const tentativa = await chamar(
      h.app,
      'POST',
      `/me/removals/${removida.body.recibo.id}/undo`,
      { token: paciente.token },
    );
    expect(tentativa.status).toBe(400);
    expect(tentativa.body.message).toContain('prazo');
    // Sem cobrança e sem culpa: a saída oferecida é registrar de novo.
    expect(tentativa.body.message).toContain('registrar de novo');
  });
});

describe('quem pode remover e desfazer', () => {
  let h: Harness;
  let nutri: Nutricionista;
  let outraNutri: Nutricionista;
  let paciente: Paciente;
  let outroPaciente: Paciente;

  beforeAll(async () => {
    h = await criarApp();
    nutri = await criarNutricionista(h.app, 'ana.papeis@exemplo.com');
    outraNutri = await criarNutricionista(h.app, 'bia.papeis@exemplo.com');
    paciente = await criarPaciente(h.app, nutri, { email: 'p1.papeis@exemplo.com' });
    outroPaciente = await criarPaciente(h.app, nutri, { email: 'p2.papeis@exemplo.com' });
  });

  afterAll(async () => {
    await h.close();
  });

  const registrar = async (p: Paciente): Promise<number> => {
    const criada = await chamar(h.app, 'POST', '/me/meals', {
      token: p.token,
      body: { title: 'Jantar', items: [] },
    });
    return criada.body.meal.id;
  };

  it('a nutricionista NÃO remove o registro que a paciente fez', async () => {
    const id = await registrar(paciente);
    // Não existe rota para isso; a do paciente recusa o papel dela.
    const pelaRotaDoPaciente = await chamar(h.app, 'DELETE', `/me/meals/${id}`, {
      token: nutri.token,
    });
    expect(pelaRotaDoPaciente.status).toBe(403);

    const diario = await chamar(h.app, 'GET', '/me/diary', { token: paciente.token });
    expect(diario.body.meals.map((m: { id: number }) => m.id)).toContain(id);
  });

  it('a nutricionista não alcança os recibos de ninguém', async () => {
    const lista = await chamar(h.app, 'GET', '/me/removals', { token: nutri.token });
    expect(lista.status).toBe(403);
    expect(await chamar(h.app, 'GET', '/me/removals', { token: outraNutri.token })).toMatchObject({
      status: 403,
    });
  });

  it('o recibo de um paciente não existe para o outro', async () => {
    const id = await registrar(paciente);
    const removida = await chamar(h.app, 'DELETE', `/me/meals/${id}`, { token: paciente.token });

    const intruso = await chamar(
      h.app,
      'POST',
      `/me/removals/${removida.body.recibo.id}/undo`,
      { token: outroPaciente.token },
    );
    // 404, não 403: quem não é dono não descobre nem que o recibo existe.
    expect(intruso.status).toBe(404);

    const lista = await chamar(h.app, 'GET', '/me/removals', { token: outroPaciente.token });
    expect(lista.body.recibos).toHaveLength(0);
  });

  it('a refeição de outro paciente não é removível', async () => {
    const id = await registrar(paciente);
    const tentativa = await chamar(h.app, 'DELETE', `/me/meals/${id}`, {
      token: outroPaciente.token,
    });
    expect(tentativa.status).toBe(404);
  });

  /**
   * As DUAS portas do desfazer, uma de cada vez.
   *
   * Pelas rotas de hoje só o próprio paciente abre recibo, então as duas
   * condições de `POST /me/removals/:id/undo` se cobrem uma à outra: apagar
   * qualquer uma delas deixava a suíte inteira verde (achado P5 do fiscal).
   * Um recibo é, porém, um dado de banco — a função `removerRefeicao` já
   * recebe `actorUserId` e `actorRole` justamente porque outro ator pode
   * remover, e qualquer rota futura de nutricionista escreverá exatamente
   * essas linhas. Os três testes abaixo montam cada estado com a MESMA
   * função de produção e exigem o 404. Cada um morre sozinho se a sua linha
   * sumir:
   *
   *  - recibo inexistente  → morre sem `!linha`
   *  - recibo de OUTRO paciente, removido por MIM → morre sem `patient_id`
   *  - recibo MEU, removido por OUTRA pessoa      → morre sem `actor_user_id`
   */
  it('recibo que não existe responde 404, e não estoura', async () => {
    const resposta = await chamar(h.app, 'POST', '/me/removals/999999/undo', {
      token: paciente.token,
    });
    expect(resposta.status).toBe(404);
    expect(resposta.body.error?.message ?? resposta.body.message).toMatch(/não encontrado/i);
  });

  it('recibo de OUTRO paciente não se desfaz nem quando fui eu quem removeu', async () => {
    const id = await registrar(outroPaciente);
    const refeicao = await findMealLog(h.db, id);
    // O estado que a rota tem de recusar: a linha é do outro paciente, mas o
    // ator do recibo sou eu. Só a condição do `patient_id` segura isto.
    const recibo = await removerRefeicao(h.db, {
      refeicao: refeicao!,
      actorUserId: paciente.userId,
      actorRole: 'patient',
    });

    const tentativa = await chamar(h.app, 'POST', `/me/removals/${recibo.id}/undo`, {
      token: paciente.token,
    });
    expect(tentativa.status).toBe(404);

    // E a refeição do outro continua removida — não ressuscitou pelas minhas mãos.
    const depois = await findMealLog(h.db, id);
    expect(depois?.deleted_at).not.toBeNull();
    const diarioDoOutro = await chamar(h.app, 'GET', '/me/diary', {
      token: outroPaciente.token,
    });
    expect(diarioDoOutro.body.meals.map((m: { id: number }) => m.id)).not.toContain(id);
  });

  it('recibo MEU removido por OUTRA pessoa não se desfaz pela minha mão', async () => {
    const id = await registrar(paciente);
    const refeicao = await findMealLog(h.db, id);
    // O estado simétrico: a linha é minha, mas quem removeu foi a
    // nutricionista. Só a condição do `actor_user_id` segura isto.
    const recibo = await removerRefeicao(h.db, {
      refeicao: refeicao!,
      actorUserId: nutri.id,
      actorRole: 'nutritionist',
    });

    // O recibo aparece na MINHA lista (é do meu prontuário)...
    const lista = await chamar(h.app, 'GET', '/me/removals', { token: paciente.token });
    expect(lista.body.recibos.map((r: { id: number }) => r.id)).toContain(recibo.id);

    // ...mas desfazer o que não fui eu que fiz, não.
    const tentativa = await chamar(h.app, 'POST', `/me/removals/${recibo.id}/undo`, {
      token: paciente.token,
    });
    expect(tentativa.status).toBe(404);

    const depois = await findMealLog(h.db, id);
    expect(depois?.deleted_at).not.toBeNull();
    const diario = await chamar(h.app, 'GET', '/me/diary', { token: paciente.token });
    expect(diario.body.meals.map((m: { id: number }) => m.id)).not.toContain(id);
  });
});

describe('remover o peso', () => {
  let h: Harness;
  let nutri: Nutricionista;
  let paciente: Paciente;

  beforeAll(async () => {
    h = await criarApp();
    nutri = await criarNutricionista(h.app, 'ana.peso@exemplo.com');
    paciente = await criarPaciente(h.app, nutri, { email: 'peso.desfazer@exemplo.com' });
  });

  afterAll(async () => {
    await h.close();
  });

  it('remove, some do progresso, e desfazer traz de volta', async () => {
    const dia = diasAtras(1);
    await chamar(h.app, 'POST', '/me/weight', {
      token: paciente.token,
      body: { date: dia, weightKg: 88.4 },
    });

    const removida = await chamar(h.app, 'DELETE', `/me/weights/${dia}`, {
      token: paciente.token,
    });
    expect(removida.status).toBe(200);
    expect(removida.body.recibo.tipo).toBe('peso');
    // O recibo da pesagem não carrega o número: quem removeu pode ser
    // exatamente quem não deve ver peso na tela.
    expect(removida.body.recibo.descricao).not.toContain('88');

    const progresso = await chamar(h.app, 'GET', '/me/progress?days=30', {
      token: paciente.token,
    });
    expect(progresso.body.weights.map((p: { date: string }) => p.date)).not.toContain(dia);

    const desfeita = await chamar(
      h.app,
      'POST',
      `/me/removals/${removida.body.recibo.id}/undo`,
      { token: paciente.token },
    );
    expect(desfeita.status).toBe(200);
    const depois = await chamar(h.app, 'GET', '/me/progress?days=30', { token: paciente.token });
    expect(depois.body.weights.map((p: { date: string }) => p.date)).toContain(dia);
  });

  it('registrar outro peso no mesmo dia fecha o recibo como substituído', async () => {
    const dia = diasAtras(3);
    await chamar(h.app, 'POST', '/me/weight', {
      token: paciente.token,
      body: { date: dia, weightKg: 90 },
    });
    const removida = await chamar(h.app, 'DELETE', `/me/weights/${dia}`, {
      token: paciente.token,
    });

    // A pessoa remove e, em seguida, registra de novo: o valor novo é o que
    // vale, e desfazer não pode trazer o antigo por cima dele.
    const denovo = await chamar(h.app, 'POST', '/me/weight', {
      token: paciente.token,
      body: { date: dia, weightKg: 89.1 },
    });
    expect(denovo.status).toBe(200);

    const progresso = await chamar(h.app, 'GET', '/me/progress?days=30', {
      token: paciente.token,
    });
    const ponto = progresso.body.weights.find((p: { date: string }) => p.date === dia);
    // Sem o `deleted_at = NULL` no upsert, este peso nasceria invisível.
    expect(ponto?.weightKg).toBe(89.1);

    const tentativa = await chamar(
      h.app,
      'POST',
      `/me/removals/${removida.body.recibo.id}/undo`,
      { token: paciente.token },
    );
    expect(tentativa.status).toBe(400);
    expect(tentativa.body.message).toContain('outro valor');
  });

  it('dia sem pesagem responde 404', async () => {
    const r = await chamar(h.app, 'DELETE', `/me/weights/${diasAtras(40)}`, {
      token: paciente.token,
    });
    expect(r.status).toBe(404);
  });

  it('com a chave de peso desligada, não remove peso nenhum', async () => {
    const dia = diasAtras(5);
    await chamar(h.app, 'POST', '/me/weight', {
      token: paciente.token,
      body: { date: dia, weightKg: 87 },
    });
    await chamar(h.app, 'PATCH', `/patients/${paciente.id}/settings`, {
      token: nutri.token,
      body: { showWeight: false },
    });
    try {
      const r = await chamar(h.app, 'DELETE', `/me/weights/${dia}`, { token: paciente.token });
      expect(r.status).toBe(403);
    } finally {
      await chamar(h.app, 'PATCH', `/patients/${paciente.id}/settings`, {
        token: nutri.token,
        body: { showWeight: true },
      });
    }
  });
});

describe('o expurgo', () => {
  let h: Harness;
  let nutri: Nutricionista;
  let paciente: Paciente;

  beforeAll(async () => {
    h = await criarApp();
    nutri = await criarNutricionista(h.app, 'ana.expurgo@exemplo.com');
    paciente = await criarPaciente(h.app, nutri, { email: 'expurgo@exemplo.com' });
  });

  afterAll(async () => {
    await h.close();
  });

  it('apaga de verdade o que venceu — a linha, o recibo e a foto', async () => {
    const analise = await chamar(h.app, 'POST', '/me/analyze-photo', {
      token: paciente.token,
      body: { imageBase64: PNG_1X1, mediaType: 'image/png' },
    });
    expect(analise.status).toBe(200);
    const foto = analise.body.photoFile;

    const criada = await chamar(h.app, 'POST', '/me/meals/from-analysis', {
      token: paciente.token,
      body: { title: 'Café', photoFile: foto, estimatedItems: [], items: [] },
    });
    const id = criada.body.meal.id;

    const removida = await chamar(h.app, 'DELETE', `/me/meals/${id}`, { token: paciente.token });
    // Durante o prazo a foto CONTINUA guardada: sem ela, desfazer devolveria
    // uma refeição sem imagem.
    expect(await h.app.photos.get(foto)).not.toBeNull();

    await h.db.run(
      `UPDATE removal_receipts SET undo_until = now() - interval '1 minute' WHERE id = @id`,
      { id: removida.body.recibo.id },
    );

    const corrida = await chamar(h.app, 'POST', '/automations/run', { token: nutri.token });
    expect(corrida.status).toBe(200);
    expect(corrida.body.expurgo.refeicoes).toBe(1);

    const linha = await h.db.get('SELECT id FROM meal_logs WHERE id = @id', { id });
    expect(linha).toBeUndefined();
    expect(await h.app.photos.get(foto)).toBeNull();

    const recibos = await chamar(h.app, 'GET', '/me/removals', { token: paciente.token });
    const fechado = recibos.body.recibos.find(
      (r: { id: number }) => r.id === removida.body.recibo.id,
    );
    expect(fechado.estado).toBe('vencido');
  });

  it('não toca no que ainda está dentro do prazo', async () => {
    const criada = await chamar(h.app, 'POST', '/me/meals', {
      token: paciente.token,
      body: { title: 'Lanche', items: [] },
    });
    await chamar(h.app, 'DELETE', `/me/meals/${criada.body.meal.id}`, { token: paciente.token });

    const resultado = await expurgarRemocoesVencidas(h.db);
    expect(resultado.refeicoes).toBe(0);

    const linha = await h.db.get('SELECT id FROM meal_logs WHERE id = @id', {
      id: criada.body.meal.id,
    });
    expect(linha).toBeDefined();
  });

  it('o expurgo de um consultório não alcança o paciente do outro', async () => {
    const outraNutri = await criarNutricionista(h.app, 'bia.expurgo@exemplo.com');
    const dela = await criarPaciente(h.app, outraNutri, { email: 'p.bia.expurgo@exemplo.com' });
    const criada = await chamar(h.app, 'POST', '/me/meals', {
      token: dela.token,
      body: { title: 'Jantar', items: [] },
    });
    const removida = await chamar(h.app, 'DELETE', `/me/meals/${criada.body.meal.id}`, {
      token: dela.token,
    });
    await h.db.run(
      `UPDATE removal_receipts SET undo_until = now() - interval '1 minute' WHERE id = @id`,
      { id: removida.body.recibo.id },
    );

    // A corrida da OUTRA nutricionista não pode apagar o dado desta.
    const corrida = await chamar(h.app, 'POST', '/automations/run', { token: nutri.token });
    expect(corrida.body.expurgo.refeicoes).toBe(0);

    const linha = await h.db.get('SELECT id FROM meal_logs WHERE id = @id', {
      id: criada.body.meal.id,
    });
    expect(linha).toBeDefined();
  });
});

describe('a foto da refeição removida', () => {
  let h: Harness;
  let nutri: Nutricionista;
  let paciente: Paciente;

  beforeAll(async () => {
    h = await criarApp();
    nutri = await criarNutricionista(h.app, 'ana.foto.desfazer@exemplo.com');
    paciente = await criarPaciente(h.app, nutri, { email: 'foto.desfazer@exemplo.com' });
  });

  afterAll(async () => {
    await h.close();
  });

  it('fica inalcançável para os dois lados, e volta com o desfazer', async () => {
    const analise = await chamar(h.app, 'POST', '/me/analyze-photo', {
      token: paciente.token,
      body: { imageBase64: PNG_1X1, mediaType: 'image/png' },
    });
    const foto = analise.body.photoFile;
    const criada = await chamar(h.app, 'POST', '/me/meals/from-analysis', {
      token: paciente.token,
      body: { title: 'Almoço', photoFile: foto, estimatedItems: [], items: [] },
    });

    expect(
      (await chamar(h.app, 'GET', `/photos/${foto}`, { token: paciente.token })).status,
    ).toBe(200);
    expect((await chamar(h.app, 'GET', `/photos/${foto}`, { token: nutri.token })).status).toBe(
      200,
    );

    const removida = await chamar(h.app, 'DELETE', `/me/meals/${criada.body.meal.id}`, {
      token: paciente.token,
    });
    // Removido é removido: nem a dona lê, embora os bytes continuem
    // guardados para o desfazer.
    expect(
      (await chamar(h.app, 'GET', `/photos/${foto}`, { token: paciente.token })).status,
    ).toBe(404);
    expect((await chamar(h.app, 'GET', `/photos/${foto}`, { token: nutri.token })).status).toBe(
      404,
    );

    await chamar(h.app, 'POST', `/me/removals/${removida.body.recibo.id}/undo`, {
      token: paciente.token,
    });
    expect(
      (await chamar(h.app, 'GET', `/photos/${foto}`, { token: paciente.token })).status,
    ).toBe(200);
  });
});
