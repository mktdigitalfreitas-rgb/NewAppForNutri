/**
 * Apoio aos testes.
 *
 * Cada arquivo de teste abre o SEU banco Postgres em memória (PGlite) e sobe
 * a sua própria instância do app. Nada é compartilhado entre arquivos: um
 * teste não pode quebrar por causa de dado que outro deixou para trás, e os
 * arquivos rodam em paralelo.
 *
 * É Postgres de verdade, não um arremedo: as mesmas migrações que vão para o
 * Supabase, as mesmas restrições, as mesmas cascatas. Um teste que passa aqui
 * passa em produção pelo mesmo motivo.
 */
import type { FastifyInstance } from 'fastify';
import { buildApp, type BuildOptions } from '../src/app.js';
import { upsertFoods } from '../src/data/foods.js';
import { createPgliteDb, runMigrations, type Db } from '../src/db/index.js';
import { addDays, todayUtc } from '../src/lib/dates.js';

process.env.JWT_SECRET ??= 'segredo-de-teste-com-tamanho-mais-que-suficiente';

export interface Harness {
  app: FastifyInstance;
  db: Db;
  close: () => Promise<void>;
}

/**
 * `opcoes` existe para o que precisa ser provado nos DOIS estados. Hoje: o
 * conjunto de perguntas da triagem — vazio, a função fica desligada de ponta a
 * ponta (decisão §23); escrito, cada rota responde.
 */
export async function criarApp(opcoes: Partial<BuildOptions> = {}): Promise<Harness> {
  const db = await createPgliteDb();
  await runMigrations(db);
  const app = await buildApp({ db, logger: false, ...opcoes });
  return {
    app,
    db,
    close: async () => {
      await app.close();
      await db.close();
    },
  };
}

/**
 * Datas de teste, SEMPRE relativas ao dia em que a suíte roda.
 *
 * As rotas de leitura usam janelas que terminam HOJE: `/patients/:id/diary`
 * assume `days=14`, `/me/progress` assume `days=30`, a aderência idem. Um
 * teste que grava numa data fixa passa na semana em que foi escrito e falha
 * semanas depois, quando aquele dia sai da janela — foi exatamente o que
 * aconteceu com `2026-12-09`. Por isso nenhum teste escreve data literal:
 * pede o dia a estas funções, que usam o mesmo calendário UTC de
 * `src/lib/dates.ts`, o mesmo que o servidor usa quando o app não informa o
 * dia. Assim a suíte não tem data de validade.
 */
export function diasAtras(n: number): string {
  return addDays(todayUtc(), -n);
}

/** O dia de hoje, `AAAA-MM-DD`. */
export const hojeISO = (): string => diasAtras(0);

/** Ontem: quando o teste precisa de um dia que não seja hoje. */
export const ontemISO = (): string => diasAtras(1);

export interface Resposta<T = any> {
  status: number;
  body: T;
}

/** Uma chamada HTTP ao app, sem rede: `inject` roda o ciclo inteiro do Fastify. */
export async function chamar<T = any>(
  app: FastifyInstance,
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  url: string,
  options: { token?: string; body?: unknown } = {},
): Promise<Resposta<T>> {
  const response = await app.inject({
    method,
    url,
    headers: options.token ? { authorization: `Bearer ${options.token}` } : {},
    ...(options.body === undefined ? {} : { payload: options.body as object }),
  });
  let body: unknown = null;
  try {
    body = response.json();
  } catch {
    body = response.body;
  }
  return { status: response.statusCode, body: body as T };
}

export interface Nutricionista {
  token: string;
  id: number;
  email: string;
  inviteCode: { code: string; pin: string };
}

export async function criarNutricionista(
  app: FastifyInstance,
  email = 'ana@exemplo.com',
): Promise<Nutricionista> {
  const resposta = await chamar(app, 'POST', '/auth/register', {
    body: { name: 'Dra. Ana Souza', email, password: 'senha-de-teste' },
  });
  if (resposta.status !== 201) {
    throw new Error(`não criou o nutricionista: ${JSON.stringify(resposta.body)}`);
  }
  return {
    token: resposta.body.token,
    id: resposta.body.user.id,
    email,
    inviteCode: resposta.body.inviteCode,
  };
}

export interface Paciente {
  token: string;
  /** id da FICHA (patients.id), que é o que as rotas usam. */
  id: number;
  userId: number;
  email: string;
  senhaTemporaria: string;
}

export async function criarPaciente(
  app: FastifyInstance,
  nutri: Nutricionista,
  dados: Record<string, unknown> = {},
): Promise<Paciente> {
  const email = (dados.email as string) ?? 'joao@exemplo.com';
  const criado = await chamar(app, 'POST', '/patients', {
    token: nutri.token,
    body: {
      name: 'João da Silva',
      email,
      heightCm: 178,
      startWeightKg: 92,
      targetWeightKg: 80,
      kcalGoal: 2100,
      proteinGoalG: 150,
      sex: 'male',
      birthDate: '1990-04-10',
      activityLevel: 'light',
      ...dados,
    },
  });
  if (criado.status !== 201) {
    throw new Error(`não criou o paciente: ${JSON.stringify(criado.body)}`);
  }
  const login = await chamar(app, 'POST', '/auth/login', {
    body: { email, password: criado.body.temporaryPassword },
  });
  return {
    token: login.body.token,
    id: criado.body.patient.id,
    userId: login.body.user.id,
    email,
    senhaTemporaria: criado.body.temporaryPassword,
  };
}

/** Um plano de três refeições, para os testes de aderência e de "Fiz ✓". */
export async function criarPlano(
  app: FastifyInstance,
  nutri: Nutricionista,
  pacienteId: number,
): Promise<Array<{ id: number; name: string }>> {
  const resposta = await chamar(app, 'PUT', `/patients/${pacienteId}/plan`, {
    token: nutri.token,
    body: {
      meals: [
        { name: 'Café da manhã', time: '07:30', kcal: 450 },
        { name: 'Almoço', time: '12:30', kcal: 800 },
        { name: 'Jantar', time: '19:30', kcal: 650 },
      ],
    },
  });
  if (resposta.status !== 200) {
    throw new Error(`não criou o plano: ${JSON.stringify(resposta.body)}`);
  }
  return resposta.body.meals;
}

/**
 * Faz o plano atual valer DESDE SEMPRE.
 *
 * Desde a migração 8 cada refeição sabe desde quando faz parte do plano, e um
 * plano salvo agora vale a partir de HOJE — é isso que impede o nutricionista
 * de reescrever o passado do paciente (achado N2). Um teste que julga dias
 * passados precisa, então, de um plano que já existia naqueles dias: é o que
 * esta função faz, e é o que acontece na vida real, onde o plano é de antes.
 */
export async function planoDesdeSempre(db: Db): Promise<void> {
  await db.run('UPDATE diet_meals SET effective_from = NULL WHERE archived_at IS NULL');
}

/** Carrega os alimentos que os testes de busca e de análise usam. */
export async function carregarAlimentos(db: Db): Promise<void> {
  await upsertFoods(db, [
    { source: 'taco', name: 'Arroz, tipo 1, cozido', groupName: 'Cereais e derivados', kcal: 128, proteinG: 2.5, carbG: 28.1, fatG: 0.2, fiberG: 1.6, synonyms: ['arroz', 'arroz branco'] },
    { source: 'taco', name: 'Feijão, carioca, cozido', groupName: 'Leguminosas e derivados', kcal: 76, proteinG: 4.8, carbG: 13.6, fatG: 0.5, fiberG: 8.5, synonyms: ['feijão', 'feijão carioca'] },
    { source: 'taco', name: 'Frango, peito, sem pele, grelhado', groupName: 'Carnes e derivados', kcal: 159, proteinG: 32, carbG: 0, fatG: 2.5, fiberG: null, synonyms: ['frango', 'peito de frango', 'frango grelhado'] },
    { source: 'taco', name: 'Ovo, galinha, inteiro, cozido', groupName: 'Ovos e derivados', kcal: 146, proteinG: 13.3, carbG: 0.6, fatG: 9.5, fiberG: null, synonyms: ['ovo', 'ovo cozido', 'ovos'] },
    { source: 'taco', name: 'Ovo, galinha, inteiro, frito', groupName: 'Ovos e derivados', kcal: 240, proteinG: 15.6, carbG: 1.2, fatG: 18.6, fiberG: null, synonyms: ['ovo frito'] },
    { source: 'taco', name: 'Mandioca, cozida', groupName: 'Verduras, hortaliças e derivados', kcal: 125, proteinG: 0.6, carbG: 30.1, fatG: 0.3, fiberG: 1.6, synonyms: ['mandioca', 'aipim', 'macaxeira'] },
    { source: 'taco', name: 'Banana, prata, crua', groupName: 'Frutas e derivados', kcal: 98, proteinG: 1.3, carbG: 26, fatG: 0.1, fiberG: 2, synonyms: ['banana'] },
    { source: 'taco', name: 'Pão, francês', groupName: 'Cereais e derivados', kcal: 300, proteinG: 8, carbG: 58.6, fatG: 3.1, fiberG: 2.3, synonyms: ['pao', 'pão francês', 'pãozinho'] },
  ]);
}

/** Um PNG 1x1 válido em base64, para as rotas que recebem foto. */
export const PNG_1X1 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==';
