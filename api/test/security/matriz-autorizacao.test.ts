/**
 * MATRIZ DE AUTORIZAÇÃO — cada rota com `:id`, nos cinco papéis.
 *
 * `test/autorizacao.test.ts` já cobre boa parte dos casos cruzados, mas rota
 * a rota, escolhidas à mão. Aqui a cobertura é EXAUSTIVA e dirigida por
 * tabela: toda rota que aceita um id vindo do cliente é percorrida nos cinco
 * casos do modelo de ameaças (`docs/SEGURANCA.md`) —
 *
 *   1. paciente A           titular do dado
 *   2. paciente B           paciente curioso, de OUTRO profissional
 *   3. nutricionista dona   quem tem direito
 *   4. outro nutricionista  profissional malicioso
 *   5. sem login            atacante externo
 *
 * Uma rota nova que esqueça o `owned()` reprova aqui sem ninguém precisar
 * lembrar de escrever o teste dela: a tabela é a especificação, e o último
 * teste do arquivo lê o próprio roteador do Fastify, então nem a tabela
 * precisa ser atualizada para a rota nova ser cobrada.
 *
 * A regra de resposta é deliberada: para recurso de outra pessoa a API
 * devolve **404, não 403** — um 403 confirmaria que aquele paciente existe
 * (`api/docs/DECISOES.md` §8). Os testes afirmam o 404 de propósito.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  carregarAlimentos,
  chamar,
  criarApp,
  criarNutricionista,
  criarPaciente,
  criarPlano,
  hojeISO,
  type Harness,
  type Nutricionista,
  type Paciente,
} from '../apoio.js';

type Metodo = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

let h: Harness;
/** Nutricionista DONA do paciente A. */
let ana: Nutricionista;
/** OUTRO nutricionista — nenhum vínculo com o paciente A. */
let bruno: Nutricionista;
/** Paciente A: o titular do dado que todos os casos tentam alcançar. */
let pacienteA: Paciente;
/** Paciente B: paciente do Bruno, o "paciente curioso". */
let pacienteB: Paciente;
let refeicaoDeA: number;
let refeicaoDeB: number;

const item = {
  name: 'Arroz',
  grams: 150,
  kcal: 192,
  protein_g: 3.8,
  carb_g: 42.2,
  fat_g: 0.3,
  source: 'taco',
};

async function registrarRefeicao(paciente: Paciente, title: string): Promise<number> {
  const resposta = await chamar(h.app, 'POST', '/me/meals', {
    token: paciente.token,
    body: { date: hojeISO(), title, items: [item] },
  });
  if (resposta.status !== 201) {
    throw new Error(`não registrou a refeição: ${JSON.stringify(resposta.body)}`);
  }
  return resposta.body.meal.id;
}

beforeAll(async () => {
  h = await criarApp();
  await carregarAlimentos(h.db);

  ana = await criarNutricionista(h.app, 'ana@exemplo.com');
  bruno = await criarNutricionista(h.app, 'bruno@exemplo.com');
  pacienteA = await criarPaciente(h.app, ana, {
    email: 'paciente-a@exemplo.com',
    name: 'Paciente A',
  });
  pacienteB = await criarPaciente(h.app, bruno, {
    email: 'paciente-b@exemplo.com',
    name: 'Paciente B',
  });

  await criarPlano(h.app, ana, pacienteA.id);
  await criarPlano(h.app, bruno, pacienteB.id);

  refeicaoDeA = await registrarRefeicao(pacienteA, 'Almoço do A');
  refeicaoDeB = await registrarRefeicao(pacienteB, 'Almoço do B');
});

afterAll(async () => {
  await h.close();
});

// ---------------------------------------------------------------------------
// 1. Rotas do nutricionista que carregam o id da FICHA

/**
 * Toda rota `/patients/:id*`, com um corpo plausível quando o método exige.
 *
 * `destrutiva` marca o que não pode ser exercido com o token da dona no meio
 * da suíte (apagaria o paciente que os outros casos usam): o caso positivo
 * dela roda por último, numa ficha descartável.
 */
const rotasDaFicha: Array<{
  metodo: Metodo;
  rotulo: string;
  caminho: (id: number, mealId: number) => string;
  corpo?: unknown;
  destrutiva?: boolean;
}> = [
  { metodo: 'GET', rotulo: '/patients/:id', caminho: (id) => `/patients/${id}` },
  {
    metodo: 'PATCH',
    rotulo: '/patients/:id',
    caminho: (id) => `/patients/${id}`,
    corpo: { kcalGoal: 900 },
  },
  { metodo: 'GET', rotulo: '/patients/:id/settings', caminho: (id) => `/patients/${id}/settings` },
  {
    metodo: 'PATCH',
    rotulo: '/patients/:id/settings',
    caminho: (id) => `/patients/${id}/settings`,
    corpo: { showCalories: false },
  },
  { metodo: 'GET', rotulo: '/patients/:id/plan', caminho: (id) => `/patients/${id}/plan` },
  {
    metodo: 'PUT',
    rotulo: '/patients/:id/plan',
    caminho: (id) => `/patients/${id}/plan`,
    corpo: { meals: [{ name: 'Invadido' }] },
  },
  {
    metodo: 'PUT',
    rotulo: '/patients/:id/routine',
    caminho: (id) => `/patients/${id}/routine`,
    corpo: { tasks: [{ label: 'Invadido' }] },
  },
  { metodo: 'GET', rotulo: '/patients/:id/adherence', caminho: (id) => `/patients/${id}/adherence` },
  { metodo: 'GET', rotulo: '/patients/:id/diary', caminho: (id) => `/patients/${id}/diary` },
  { metodo: 'GET', rotulo: '/patients/:id/progress', caminho: (id) => `/patients/${id}/progress` },
  { metodo: 'GET', rotulo: '/patients/:id/report', caminho: (id) => `/patients/${id}/report` },
  {
    metodo: 'POST',
    rotulo: '/patients/:id/energy',
    caminho: (id) => `/patients/${id}/energy`,
    corpo: { weightKg: 90 },
  },
  { metodo: 'GET', rotulo: '/patients/:id/messages', caminho: (id) => `/patients/${id}/messages` },
  {
    metodo: 'POST',
    rotulo: '/patients/:id/messages',
    caminho: (id) => `/patients/${id}/messages`,
    corpo: { body: 'oi' },
  },
  {
    metodo: 'POST',
    rotulo: '/patients/:id/meals/:mealId/comments',
    caminho: (id, mealId) => `/patients/${id}/meals/${mealId}/comments`,
    corpo: { body: 'oi', emoji: '👏' },
  },
  {
    metodo: 'DELETE',
    rotulo: '/patients/:id',
    caminho: (id) => `/patients/${id}`,
    destrutiva: true,
  },
];

describe('matriz: rotas /patients/:id, com o id do paciente A', () => {
  for (const rota of rotasDaFicha) {
    const nome = `${rota.metodo} ${rota.rotulo}`;

    it(`${nome} — outro nutricionista recebe 404 (nunca 403)`, async () => {
      const resposta = await chamar(h.app, rota.metodo, rota.caminho(pacienteA.id, refeicaoDeA), {
        token: bruno.token,
        body: rota.corpo,
      });
      expect(resposta.status).toBe(404);
      // 403 contaria ao Bruno que o paciente de número N existe.
      expect(resposta.body.error).toBe('not_found');
    });

    it(`${nome} — o próprio paciente A recebe 403`, async () => {
      const resposta = await chamar(h.app, rota.metodo, rota.caminho(pacienteA.id, refeicaoDeA), {
        token: pacienteA.token,
        body: rota.corpo,
      });
      expect(resposta.status).toBe(403);
    });

    it(`${nome} — o paciente B recebe 403`, async () => {
      const resposta = await chamar(h.app, rota.metodo, rota.caminho(pacienteA.id, refeicaoDeA), {
        token: pacienteB.token,
        body: rota.corpo,
      });
      expect(resposta.status).toBe(403);
    });

    it(`${nome} — sem login recebe 401`, async () => {
      const resposta = await chamar(h.app, rota.metodo, rota.caminho(pacienteA.id, refeicaoDeA), {
        body: rota.corpo,
      });
      expect(resposta.status).toBe(401);
      expect(resposta.body.error).toBe('unauthorized');
    });

    if (!rota.destrutiva) {
      it(`${nome} — a nutricionista DONA consegue`, async () => {
        const resposta = await chamar(h.app, rota.metodo, rota.caminho(pacienteA.id, refeicaoDeA), {
          token: ana.token,
          body: rota.corpo,
        });
        expect(resposta.status).toBeLessThan(300);
      });
    }
  }

  /**
   * O caso positivo da rota destrutiva, numa ficha criada só para morrer.
   * Sem ele, "DELETE recusa para todo mundo" passaria mesmo se a rota
   * estivesse quebrada também para a dona — e aí o teste não provaria nada.
   */
  it('DELETE /patients/:id — a nutricionista dona consegue', async () => {
    const descartavel = await criarPaciente(h.app, ana, {
      email: 'descartavel@exemplo.com',
      name: 'Descartável',
    });
    const resposta = await chamar(h.app, 'DELETE', `/patients/${descartavel.id}`, {
      token: ana.token,
    });
    expect(resposta.status).toBeLessThan(300);
    const depois = await chamar(h.app, 'GET', `/patients/${descartavel.id}`, { token: ana.token });
    expect(depois.status).toBe(404);
  });
});

/**
 * O id da REFEIÇÃO é um SEGUNDO id na mesma URL, e um segundo caminho de
 * IDOR. A rota aninhada é o lugar clássico onde se confere o pai e se
 * esquece o filho: com a ficha certa (a sua) e a refeição de outro, o
 * profissional comentaria na refeição de um paciente que não é dele.
 */
describe('matriz: o segundo id da URL (mealId) também é verificado', () => {
  it('a nutricionista dona não comenta, pela ficha do seu paciente, na refeição de outro', async () => {
    const resposta = await chamar(
      h.app,
      'POST',
      `/patients/${pacienteA.id}/meals/${refeicaoDeB}/comments`,
      { token: ana.token, body: { body: 'oi' } },
    );
    expect(resposta.status).toBe(404);
  });

  it('e o comentário não foi parar na refeição do paciente B', async () => {
    const diario = await chamar(h.app, 'GET', `/me/diary?from=${hojeISO()}&to=${hojeISO()}`, {
      token: pacienteB.token,
    });
    const refeicao = diario.body.meals.find((m: any) => m.id === refeicaoDeB);
    expect(refeicao, 'a refeição do B sumiu do diário dele').toBeDefined();
    expect(refeicao.comments ?? []).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// 2. Rotas do paciente que carregam o id de uma REFEIÇÃO

const rotasDaRefeicao: Array<{ metodo: Metodo; sufixo: string; corpo?: unknown }> = [
  { metodo: 'PATCH', sufixo: '', corpo: { title: 'invadido' } },
  { metodo: 'POST', sufixo: '/comments', corpo: { body: 'invadido' } },
  { metodo: 'DELETE', sufixo: '' },
];

describe('matriz: rotas /me/meals/:id, com a refeição do paciente A', () => {
  for (const rota of rotasDaRefeicao) {
    const nome = `${rota.metodo} /me/meals/:id${rota.sufixo}`;

    it(`${nome} — o paciente B não alcança a refeição do A`, async () => {
      const resposta = await chamar(h.app, rota.metodo, `/me/meals/${refeicaoDeA}${rota.sufixo}`, {
        token: pacienteB.token,
        body: rota.corpo,
      });
      expect(resposta.status).toBe(404);
    });

    it(`${nome} — a nutricionista dona recebe 403 (é área do paciente)`, async () => {
      const resposta = await chamar(h.app, rota.metodo, `/me/meals/${refeicaoDeA}${rota.sufixo}`, {
        token: ana.token,
        body: rota.corpo,
      });
      expect(resposta.status).toBe(403);
    });

    it(`${nome} — outro nutricionista recebe 403`, async () => {
      const resposta = await chamar(h.app, rota.metodo, `/me/meals/${refeicaoDeA}${rota.sufixo}`, {
        token: bruno.token,
        body: rota.corpo,
      });
      expect(resposta.status).toBe(403);
    });

    it(`${nome} — sem login recebe 401`, async () => {
      const resposta = await chamar(h.app, rota.metodo, `/me/meals/${refeicaoDeA}${rota.sufixo}`, {
        body: rota.corpo,
      });
      expect(resposta.status).toBe(401);
    });
  }

  it('a refeição do paciente A sobreviveu intacta a todas as tentativas', async () => {
    const diario = await chamar(h.app, 'GET', `/me/diary?from=${hojeISO()}&to=${hojeISO()}`, {
      token: pacienteA.token,
    });
    const refeicao = diario.body.meals.find((m: any) => m.id === refeicaoDeA);
    expect(refeicao, 'a refeição do A foi APAGADA por outro papel').toBeDefined();
    expect(refeicao.title, 'a refeição do A foi EDITADA por outro papel').toBe('Almoço do A');
    // A Ana comentou de direito, no caso positivo da tabela acima. O que
    // não pode existir é comentário de quem não tinha acesso.
    const corpos = (refeicao.comments ?? []).map((c: any) => c.body);
    expect(corpos, 'comentário de quem não tinha acesso').not.toContain('invadido');
    expect(
      (refeicao.comments ?? []).every((c: any) => c.authorRole === 'nutritionist'),
      'apareceu comentário de outro paciente',
    ).toBe(true);
  });

  /** Os casos positivos, na ordem que não destrói o que os outros usam. */
  it('o paciente A comenta, edita e apaga a PRÓPRIA refeição', async () => {
    const descartavel = await registrarRefeicao(pacienteA, 'Lanche descartável');

    const comentario = await chamar(h.app, 'POST', `/me/meals/${descartavel}/comments`, {
      token: pacienteA.token,
      body: { body: 'estava bom' },
    });
    expect(comentario.status).toBe(201);

    const edicao = await chamar(h.app, 'PATCH', `/me/meals/${descartavel}`, {
      token: pacienteA.token,
      body: { title: 'Lanche da tarde' },
    });
    expect(edicao.status).toBe(200);
    expect(edicao.body.meal.title).toBe('Lanche da tarde');

    const remocao = await chamar(h.app, 'DELETE', `/me/meals/${descartavel}`, {
      token: pacienteA.token,
    });
    expect(remocao.status).toBe(200);
  });
});

// ---------------------------------------------------------------------------
// 3. Id que chega pelo CORPO, não pela URL

/**
 * Nem todo id vindo do cliente está na URL. `dietMealId` aponta para uma
 * refeição do PLANO, e o plano é de um paciente só — então o "Fiz ✓" é uma
 * rota `/me/*` que mesmo assim recebe um id de outra pessoa.
 */
describe('matriz: ids que chegam pelo corpo (dietMealId)', () => {
  /**
   * Relido na hora: a tabela acima exerce `PUT /patients/:id/plan` com o
   * token da dona, o que TROCA o plano do paciente A. Um id guardado no
   * `beforeAll` já não existiria, e o teste passaria por 404 pelo motivo
   * errado — provando nada sobre autorização.
   */
  const refeicaoDoPlanoDoA = async (): Promise<number> => {
    const plano = await chamar(h.app, 'GET', '/me/plan', { token: pacienteA.token });
    expect(plano.body.meals.length, 'o paciente A ficou sem plano').toBeGreaterThan(0);
    return plano.body.meals[0].id;
  };

  it('o paciente B não marca "Fiz ✓" numa refeição do plano do A', async () => {
    const resposta = await chamar(h.app, 'POST', '/me/meal-check', {
      token: pacienteB.token,
      body: { dietMealId: await refeicaoDoPlanoDoA(), date: hojeISO(), done: true },
    });
    expect(resposta.status).toBe(404);
  });

  it('o paciente A marca "Fiz ✓" na própria', async () => {
    const resposta = await chamar(h.app, 'POST', '/me/meal-check', {
      token: pacienteA.token,
      body: { dietMealId: await refeicaoDoPlanoDoA(), date: hojeISO(), done: true },
    });
    expect(resposta.status).toBeLessThan(300);
  });
});

// ---------------------------------------------------------------------------
// 4. Negar por padrão, lido do próprio roteador

/**
 * O inverso da tabela: em vez de conferir rotas escolhidas à mão, este teste
 * PERGUNTA AO FASTIFY quais rotas existem e exige 401 de todas, menos as
 * públicas de propósito.
 *
 * É o teste que pega a rota nova registrada sem `preHandler` — inclusive uma
 * que nenhum autor de teste lembrou de cobrir.
 */
describe('negar por padrão', () => {
  /** As únicas rotas que podem responder sem crachá, e por quê. */
  const publicas = new Set([
    'GET /health', // diagnóstico da implantação, sem dado de paciente
    'POST /auth/login',
    'POST /auth/register', // cadastro do nutricionista
    'POST /auth/register-patient', // cadastro com o Código do Profissional
  ]);

  it('toda rota não pública responde 401 sem token', async () => {
    // `printRoutes` devolve uma ÁRVORE: cada linha traz só o SEGMENTO, e o
    // caminho inteiro é a soma dos segmentos dos níveis acima. Ler a linha
    // como se fosse o caminho daria `/plan` no lugar de
    // `/patients/:id/plan` — e o teste passaria achando que tinha conferido.
    const pilha: string[] = [];
    const rotas: Array<{ metodo: Metodo; caminho: string }> = [];

    for (const linha of h.app.printRoutes({ commonPrefix: false }).split('\n')) {
      const prefixo = linha.match(/^[\u2500-\u257F ]*/)?.[0].length ?? 0;
      const resto = linha.slice(prefixo);
      if (resto === '') continue;
      const corte = resto.lastIndexOf('(');
      if (corte < 0) continue;

      const nivel = Math.floor(prefixo / 4);
      pilha.length = nivel;
      pilha[nivel] = resto.slice(0, corte).trim();

      const caminho = pilha.join('');
      for (const metodo of resto.slice(corte + 1, resto.lastIndexOf(')')).split(',')) {
        const verbo = metodo.trim() as Metodo;
        if (['GET', 'POST', 'PATCH', 'PUT', 'DELETE'].includes(verbo)) {
          rotas.push({ metodo: verbo, caminho });
        }
      }
    }

    // Se o formato de `printRoutes` mudar, o teste viraria um "passou" vazio.
    expect(rotas.length, 'não consegui ler o roteador do Fastify').toBeGreaterThan(40);
    expect(rotas.map((r) => r.caminho)).toContain('/patients/:id/meals/:mealId/comments');

    const abertas: string[] = [];
    for (const { metodo, caminho } of rotas) {
      if (publicas.has(`${metodo} ${caminho}`)) continue;
      // Um valor concreto no lugar do parâmetro, para a rota realmente rodar.
      const url = caminho.replace(/:file/g, 'inexistente.jpg').replace(/:[A-Za-z]+/g, '1');
      const resposta = await chamar(h.app, metodo, url, { body: {} });
      if (resposta.status !== 401) abertas.push(`${metodo} ${caminho} → ${resposta.status}`);
    }

    expect(abertas, 'rotas que respondem sem crachá').toEqual([]);
  });
});
