import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { countFoods, findFoodById, nutrientsFor, searchFoods } from '../data/foods.js';
import { notFound } from '../lib/errors.js';
import { requireAuth } from './guards.js';

/**
 * Consulta à base de alimentos. Exige sessão, mas serve aos dois papéis: o
 * paciente usa no registro manual, o nutricionista na montagem do plano.
 */
export async function foodRoutes(app: FastifyInstance): Promise<void> {
  app.get('/foods', { preHandler: requireAuth }, async (request) => {
    const query = z
      .object({
        q: z.string().trim().max(120).optional(),
        limit: z.coerce.number().int().min(1).max(50).default(15),
      })
      .parse(request.query);

    if (!query.q) {
      return { total: await countFoods(app.db), foods: [], source: 'TACO' };
    }

    const matches = await searchFoods(app.db, query.q, { limit: query.limit });
    return {
      total: await countFoods(app.db),
      source: 'TACO',
      foods: matches.map(({ food, score }) => ({
        id: food.id,
        name: food.name,
        groupName: food.group_name,
        source: food.source,
        // Todos os valores da base são por 100 g — o app mostra isso.
        per100g: {
          kcal: food.kcal,
          proteinG: food.protein_g,
          carbG: food.carb_g,
          fatG: food.fat_g,
          fiberG: food.fiber_g,
        },
        score: Math.round(score * 100) / 100,
      })),
    };
  });

  /** Nutrientes de um alimento para uma quantidade. É a conta do registro manual. */
  app.get('/foods/:id', { preHandler: requireAuth }, async (request) => {
    const params = z.object({ id: z.coerce.number().int().positive() }).parse(request.params);
    const query = z
      .object({ grams: z.coerce.number().positive().max(5000).default(100) })
      .parse(request.query);

    const food = await findFoodById(app.db, params.id);
    if (!food) throw notFound('Alimento não encontrado na base.');

    return {
      id: food.id,
      name: food.name,
      groupName: food.group_name,
      source: food.source,
      grams: query.grams,
      nutrients: nutrientsFor(food, query.grams),
    };
  });
}
