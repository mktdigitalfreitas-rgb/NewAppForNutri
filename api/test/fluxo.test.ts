/**
 * O caminho inteiro, como acontece na vida real: o paciente entra com o
 * Código do Profissional, o nutricionista aceita, monta o plano, o paciente
 * registra o dia, os dois conversam, e no fim alguém apaga a conta.
 *
 * O teste de exclusão é o mais importante do arquivo: é o direito da LGPD, e
 * ele só vale se o dado realmente sumir — inclusive o que está nas tabelas
 * filhas, que é o que se esquece.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  carregarAlimentos,
  chamar,
  criarApp,
  criarNutricionista,
  diasAtras,
  hojeISO,
  ontemISO,
  type Harness,
  type Nutricionista,
} from './apoio.js';

let h: Harness;
let ana: Nutricionista;

beforeAll(async () => {
  h = await criarApp();
  await carregarAlimentos(h.db);
  ana = await criarNutricionista(h.app);
});

afterAll(async () => {
  await h.close();
});

describe('entrada pelo Código do Profissional', () => {
  it('o paciente se cadastra e entra como pendente', async () => {
    const resposta = await chamar(h.app, 'POST', '/auth/register-patient', {
      body: {
        name: 'Carla Dias',
        email: 'carla@exemplo.com',
        password: 'senha-da-carla',
        code: ana.inviteCode.code,
        pin: ana.inviteCode.pin,
      },
    });
    expect(resposta.status).toBe(201);

    // Pendente, não ativo: quem tem o código não cai direto na agenda do
    // profissional como paciente aceito.
    const lista = await chamar(h.app, 'GET', '/patients', { token: ana.token });
    const carla = lista.body.patients.find((p: any) => p.name === 'Carla Dias');
    expect(carla.status).toBe('pending');
    expect(lista.body.alerts.pending).toContain(carla.id);
  });

  it('código certo com PIN errado recusa, com a mesma mensagem de código errado', async () => {
    const pinErrado = await chamar(h.app, 'POST', '/auth/register-patient', {
      body: {
        name: 'Fulano', email: 'f@exemplo.com', password: 'senha123-do-fulano',
        // Seis dígitos: o PIN passou de 4 para 6 (R17). Um PIN com outro
        // tamanho é recusado pelo formato, que é outra mensagem.
        code: ana.inviteCode.code, pin: '000000',
      },
    });
    const codigoErrado = await chamar(h.app, 'POST', '/auth/register-patient', {
      body: {
        name: 'Fulano', email: 'f2@exemplo.com', password: 'senha123-do-fulano',
        code: 'ZZZZZZ', pin: ana.inviteCode.pin,
      },
    });
    expect(pinErrado.status).toBe(400);
    expect(codigoErrado.status).toBe(400);
    // Mensagem idêntica de propósito: contar a diferença ajudaria quem está
    // tentando adivinhar um dos dois.
    expect(pinErrado.body.message).toBe(codigoErrado.body.message);
  });

  it('o profissional aceita o paciente', async () => {
    const lista = await chamar(h.app, 'GET', '/patients', { token: ana.token });
    const carla = lista.body.patients.find((p: any) => p.name === 'Carla Dias');
    const aceito = await chamar(h.app, 'PATCH', `/patients/${carla.id}`, {
      token: ana.token,
      body: { status: 'active', kcalGoal: 1800, goal: 'Reduzir 6 kg em 4 meses' },
    });
    expect(aceito.status).toBe(200);
    expect(aceito.body.patient.status).toBe('active');
  });

  it('girar o código invalida o antigo sem afetar quem já entrou', async () => {
    const novo = await chamar(h.app, 'POST', '/invite-code/rotate', { token: ana.token });
    expect(novo.body.code).not.toBe(ana.inviteCode.code);

    const comOAntigo = await chamar(h.app, 'POST', '/auth/register-patient', {
      body: {
        name: 'Tarde demais', email: 'tarde@exemplo.com', password: 'senha123-do-fulano',
        code: ana.inviteCode.code, pin: ana.inviteCode.pin,
      },
    });
    expect(comOAntigo.status).toBe(400);

    // A Carla, que já entrou, continua lá.
    const lista = await chamar(h.app, 'GET', '/patients', { token: ana.token });
    expect(lista.body.patients.some((p: any) => p.name === 'Carla Dias')).toBe(true);
  });
});

describe('o dia do paciente', () => {
  let carla: { token: string; id: number };

  beforeAll(async () => {
    const login = await chamar(h.app, 'POST', '/auth/login', {
      body: { email: 'carla@exemplo.com', password: 'senha-da-carla' },
    });
    const lista = await chamar(h.app, 'GET', '/patients', { token: ana.token });
    const ficha = lista.body.patients.find((p: any) => p.name === 'Carla Dias');
    carla = { token: login.body.token, id: ficha.id };

    await chamar(h.app, 'PUT', `/patients/${carla.id}/plan`, {
      token: ana.token,
      body: {
        meals: [
          { name: 'Café da manhã', time: '07:00', kcal: 400 },
          { name: 'Almoço', time: '12:00', kcal: 700 },
          { name: 'Jantar', time: '19:00', kcal: 600 },
        ],
      },
    });
    await chamar(h.app, 'PUT', `/patients/${carla.id}/routine`, {
      token: ana.token,
      body: { tasks: [{ kind: 'water', label: 'Beber 2 L de água', target: 2000, unit: 'ml' }] },
    });
  });

  it('a tela "Hoje" traz o plano, a rotina e o resumo numa chamada', async () => {
    const hoje = await chamar(h.app, 'GET', `/me/today?date=${hojeISO()}`, { token: carla.token });
    expect(hoje.status).toBe(200);
    expect(hoje.body.plan).toHaveLength(3);
    expect(hoje.body.routine).toHaveLength(1);
    expect(hoje.body.goals.kcal).toBe(1800);
    expect(hoje.body.plan.every((m: any) => m.done === false)).toBe(true);
  });

  it('"Fiz ✓" é idempotente: tocar duas vezes não cria dois registros', async () => {
    const hoje = await chamar(h.app, 'GET', `/me/today?date=${hojeISO()}`, { token: carla.token });
    const cafe = hoje.body.plan[0];

    await chamar(h.app, 'POST', '/me/meal-check', {
      token: carla.token,
      body: { dietMealId: cafe.id, date: hojeISO(), done: true },
    });
    await chamar(h.app, 'POST', '/me/meal-check', {
      token: carla.token,
      body: { dietMealId: cafe.id, date: hojeISO(), done: true },
    });

    const depois = await chamar(h.app, 'GET', `/me/today?date=${hojeISO()}`, { token: carla.token });
    expect(depois.body.plan[0].done).toBe(true);
    const marcados = await h.db.all<{ total: number }>(
      'SELECT COUNT(*)::int AS total FROM meal_checks WHERE patient_id = @id AND date = @date',
      { id: carla.id, date: hojeISO() },
    );
    expect(marcados[0]!.total).toBe(1);
  });

  it('desmarcar desfaz', async () => {
    const hoje = await chamar(h.app, 'GET', `/me/today?date=${hojeISO()}`, { token: carla.token });
    const cafe = hoje.body.plan[0];
    await chamar(h.app, 'POST', '/me/meal-check', {
      token: carla.token,
      body: { dietMealId: cafe.id, date: hojeISO(), done: false },
    });
    const depois = await chamar(h.app, 'GET', `/me/today?date=${hojeISO()}`, { token: carla.token });
    expect(depois.body.plan[0].done).toBe(false);
  });

  it('registrar a refeição do plano já a marca como cumprida', async () => {
    const hoje = await chamar(h.app, 'GET', `/me/today?date=${hojeISO()}`, { token: carla.token });
    const almoco = hoje.body.plan[1];

    await chamar(h.app, 'POST', '/me/meals', {
      token: carla.token,
      body: {
        date: hojeISO(),
        title: 'Almoço',
        dietMealId: almoco.id,
        items: [
          { name: 'Arroz', grams: 100, kcal: 128, protein_g: 2.5, carb_g: 28.1, fat_g: 0.2, source: 'taco' },
          { name: 'Frango', grams: 120, kcal: 191, protein_g: 38.4, carb_g: 0, fat_g: 3, source: 'taco' },
        ],
      },
    });

    const depois = await chamar(h.app, 'GET', `/me/today?date=${hojeISO()}`, { token: carla.token });
    // Não precisou tocar em "Fiz ✓": quem registrou cumpriu.
    expect(depois.body.plan[1].done).toBe(true);
    expect(depois.body.totals.kcal).toBe(319);
  });

  it('a soma dos itens é calculada pelo servidor, não aceita do cliente', async () => {
    const criada = await chamar(h.app, 'POST', '/me/meals', {
      token: carla.token,
      body: {
        date: ontemISO(),
        title: 'Jantar',
        kcal: 10, // o cliente tenta dizer que o jantar teve 10 kcal
        items: [
          { name: 'Arroz', grams: 200, kcal: 256, protein_g: 5, carb_g: 56.2, fat_g: 0.4, source: 'taco' },
        ],
      },
    });
    expect(criada.status).toBe(201);
    // O servidor soma os itens e ignora o total enviado.
    expect(criada.body.meal.kcal).toBe(256);
  });

  it('a tarefa de rotina guarda o valor informado', async () => {
    const hoje = await chamar(h.app, 'GET', `/me/today?date=${hojeISO()}`, { token: carla.token });
    const agua = hoje.body.routine[0];
    await chamar(h.app, 'POST', '/me/routine-check', {
      token: carla.token,
      body: { taskId: agua.id, date: hojeISO(), done: true, value: 1500 },
    });
    const depois = await chamar(h.app, 'GET', `/me/today?date=${hojeISO()}`, { token: carla.token });
    expect(depois.body.routine[0].done).toBe(true);
    expect(depois.body.routine[0].value).toBe(1500);
  });

  it('a data vem do aparelho, e o servidor não a troca', async () => {
    // O dia é o do paciente. Registrar ontem de madrugada não pode cair hoje
    // porque o servidor está em outro fuso.
    await chamar(h.app, 'POST', '/me/weight', {
      token: carla.token,
      body: { date: diasAtras(300), weightKg: 70.5 },
    });
    const progresso = await chamar(h.app, 'GET', `/me/progress?days=365&to=${hojeISO()}`, {
      token: carla.token,
    });
    expect(progresso.body.weights.some((w: any) => w.date === diasAtras(300))).toBe(true);
  });

  it('o peso do mesmo dia é substituído, não duplicado', async () => {
    await chamar(h.app, 'POST', '/me/weight', {
      token: carla.token,
      body: { date: hojeISO(), weightKg: 80 },
    });
    await chamar(h.app, 'POST', '/me/weight', {
      token: carla.token,
      body: { date: hojeISO(), weightKg: 79.5 },
    });
    const progresso = await chamar(h.app, 'GET', `/me/progress?days=30&to=${hojeISO()}`, {
      token: carla.token,
    });
    const doDia = progresso.body.weights.filter((w: any) => w.date === hojeISO());
    expect(doDia).toHaveLength(1);
    expect(doDia[0].weightKg).toBe(79.5);
  });
});

describe('a conversa', () => {
  let carla: { token: string; id: number };

  beforeAll(async () => {
    const login = await chamar(h.app, 'POST', '/auth/login', {
      body: { email: 'carla@exemplo.com', password: 'senha-da-carla' },
    });
    const lista = await chamar(h.app, 'GET', '/patients', { token: ana.token });
    carla = {
      token: login.body.token,
      id: lista.body.patients.find((p: any) => p.name === 'Carla Dias').id,
    };
  });

  it('o não lido conta o que o OUTRO mandou', async () => {
    // Antes, para não confundir com o que vier depois: um teste anterior
    // deste arquivo salva o plano, e a automação `plano_atualizado` manda
    // uma mensagem do sistema — que É não lida para a paciente, e com razão.
    const antes = await chamar(h.app, 'GET', '/me/unread', { token: carla.token });

    await chamar(h.app, 'POST', '/me/messages', {
      token: carla.token,
      body: { body: 'Posso trocar o arroz por batata-doce?' },
    });

    // A paciente não fica com a PRÓPRIA mensagem como não lida: o contador
    // dela não mexeu.
    const dela = await chamar(h.app, 'GET', '/me/unread', { token: carla.token });
    expect(dela.body.unread).toBe(antes.body.unread);

    // A profissional sim.
    const lista = await chamar(h.app, 'GET', '/patients', { token: ana.token });
    const linha = lista.body.patients.find((p: any) => p.id === carla.id);
    expect(linha.unreadMessages).toBe(1);
    expect(lista.body.alerts.unanswered).toContain(carla.id);
  });

  it('ler zera o contador', async () => {
    await chamar(h.app, 'GET', `/patients/${carla.id}/messages`, { token: ana.token });
    const lista = await chamar(h.app, 'GET', '/patients', { token: ana.token });
    const linha = lista.body.patients.find((p: any) => p.id === carla.id);
    expect(linha.unreadMessages).toBe(0);
  });

  it('o comentário do profissional aparece junto da refeição', async () => {
    const diario = await chamar(h.app, 'GET', `/patients/${carla.id}/diary`, { token: ana.token });
    const refeicao = diario.body.meals[0];

    const comentario = await chamar(
      h.app,
      'POST',
      `/patients/${carla.id}/meals/${refeicao.id}/comments`,
      { token: ana.token, body: { emoji: '👏', body: 'Boa porção de proteína!' } },
    );
    expect(comentario.status).toBe(201);

    const doPaciente = await chamar(h.app, 'GET', '/me/diary', { token: carla.token });
    const comentada = doPaciente.body.meals.find((m: any) => m.id === refeicao.id);
    expect(comentada.comments).toHaveLength(1);
    expect(comentada.comments[0].authorRole).toBe('nutritionist');
    expect(comentada.comments[0].emoji).toBe('👏');
  });

  it('comentário vazio é recusado', async () => {
    const diario = await chamar(h.app, 'GET', `/patients/${carla.id}/diary`, { token: ana.token });
    const resposta = await chamar(
      h.app,
      'POST',
      `/patients/${carla.id}/meals/${diario.body.meals[0].id}/comments`,
      { token: ana.token, body: {} },
    );
    expect(resposta.status).toBe(400);
  });
});

describe('exclusão da conta (LGPD)', () => {
  it('apaga o paciente e todo o histórico, nas tabelas filhas também', async () => {
    const lista = await chamar(h.app, 'GET', '/patients', { token: ana.token });
    const carla = lista.body.patients.find((p: any) => p.name === 'Carla Dias');

    // Antes: havia dado em várias tabelas.
    const contar = async (tabela: string, coluna = 'patient_id') => {
      const linhas = await h.db.all<{ total: number }>(
        `SELECT COUNT(*)::int AS total FROM ${tabela} WHERE ${coluna} = @id`,
        { id: carla.id },
      );
      return linhas[0]!.total;
    };
    expect(await contar('meal_logs')).toBeGreaterThan(0);
    expect(await contar('weight_logs')).toBeGreaterThan(0);
    expect(await contar('messages')).toBeGreaterThan(0);
    expect(await contar('diet_meals')).toBeGreaterThan(0);
    expect(await contar('routine_checks')).toBeGreaterThan(0);

    const apagado = await chamar(h.app, 'DELETE', `/patients/${carla.id}`, { token: ana.token });
    expect(apagado.status).toBe(200);

    // Depois: nada, em nenhuma tabela. É a cascata do esquema fazendo o
    // trabalho — não há "arquivo morto" com o dado de quem pediu para sair.
    for (const tabela of [
      'meal_logs',
      'weight_logs',
      'messages',
      'diet_meals',
      'routine_tasks',
      'routine_checks',
      'meal_checks',
      'measurements',
      'patient_settings',
      'patients',
    ]) {
      expect(await contar(tabela, tabela === 'patients' ? 'id' : 'patient_id'), tabela).toBe(0);
    }

    // E o usuário também sumiu: não dá para entrar com a senha antiga.
    const login = await chamar(h.app, 'POST', '/auth/login', {
      body: { email: 'carla@exemplo.com', password: 'senha-da-carla' },
    });
    expect(login.status).toBe(401);
  });

  it('o paciente pode apagar a própria conta sem passar pelo profissional', async () => {
    const criado = await chamar(h.app, 'POST', '/auth/register-patient', {
      body: {
        name: 'Quem Vai Sair',
        email: 'sair@exemplo.com',
        password: 'senha123-do-fulano',
        code: (await chamar(h.app, 'GET', '/invite-code', { token: ana.token })).body.code,
        pin: (await chamar(h.app, 'GET', '/invite-code', { token: ana.token })).body.pin,
      },
    });
    expect(criado.status).toBe(201);

    // Com a senha errada, não apaga: a exclusão é definitiva, então exigir a
    // senha é o que impede um aparelho desbloqueado na mão de outra pessoa de
    // destruir o histórico de alguém.
    const comSenhaErrada = await chamar(h.app, 'DELETE', '/auth/me', {
      token: criado.body.token,
      body: { password: 'nao-e-essa' },
    });
    expect(comSenhaErrada.status).toBe(400);

    const aindaEntra = await chamar(h.app, 'POST', '/auth/login', {
      body: { email: 'sair@exemplo.com', password: 'senha123-do-fulano' },
    });
    expect(aindaEntra.status).toBe(200);

    const apagado = await chamar(h.app, 'DELETE', '/auth/me', {
      token: criado.body.token,
      body: { password: 'senha123-do-fulano' },
    });
    expect(apagado.status).toBe(200);

    const login = await chamar(h.app, 'POST', '/auth/login', {
      body: { email: 'sair@exemplo.com', password: 'senha123-do-fulano' },
    });
    expect(login.status).toBe(401);
  });
});
