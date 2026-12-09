import { config } from '../config.js';
import type { Db } from '../db/index.js';
import { normalize, similarity, tokenize } from '../lib/text.js';
import type { FoodRow, MealItem } from './types.js';

export interface FoodInput {
  source: 'taco' | 'tbca';
  sourceCode?: string | null;
  name: string;
  groupName?: string | null;
  kcal: number;
  proteinG: number;
  carbG: number;
  fatG: number;
  fiberG?: number | null;
  /** Como as pessoas realmente chamam o alimento ("feijão carioca", "arroz"). */
  synonyms?: string[];
}

export async function upsertFoods(db: Db, foods: FoodInput[]): Promise<number> {
  let written = 0;
  await db.tx(async (tx) => {
    for (const food of foods) {
      const synonyms = (food.synonyms ?? []).map(normalize).filter(Boolean).join('|');
      await tx.run(
        `INSERT INTO foods (
           source, source_code, name, name_normalized, synonyms, group_name,
           kcal, protein_g, carb_g, fat_g, fiber_g
         ) VALUES (
           @source, @sourceCode, @name, @nameNormalized, @synonyms, @groupName,
           @kcal, @proteinG, @carbG, @fatG, @fiberG
         )
         ON CONFLICT (source, name) DO UPDATE SET
           source_code = excluded.source_code,
           name_normalized = excluded.name_normalized,
           synonyms = excluded.synonyms,
           group_name = excluded.group_name,
           kcal = excluded.kcal,
           protein_g = excluded.protein_g,
           carb_g = excluded.carb_g,
           fat_g = excluded.fat_g,
           fiber_g = excluded.fiber_g`,
        {
          source: food.source,
          sourceCode: food.sourceCode ?? null,
          name: food.name.trim(),
          nameNormalized: normalize(food.name),
          synonyms,
          groupName: food.groupName ?? null,
          kcal: food.kcal,
          proteinG: food.proteinG,
          carbG: food.carbG,
          fatG: food.fatG,
          fiberG: food.fiberG ?? null,
        },
      );
      written += 1;
    }
  });
  return written;
}

export async function allFoods(db: Db): Promise<FoodRow[]> {
  return db.all<FoodRow>('SELECT * FROM foods ORDER BY name');
}

export async function findFoodById(db: Db, id: number): Promise<FoodRow | undefined> {
  return db.get<FoodRow>('SELECT * FROM foods WHERE id = @id', { id });
}

export async function countFoods(db: Db): Promise<number> {
  const row = await db.get<{ total: number }>('SELECT COUNT(*)::int AS total FROM foods');
  return row?.total ?? 0;
}

export interface FoodMatch {
  food: FoodRow;
  score: number;
}

/**
 * Busca tolerante na base de alimentos.
 *
 * A pontuação é calculada em memória, não no banco, por um motivo prático: a
 * base da TACO tem centenas de linhas, não milhões, e a semelhança que
 * queremos (sem acento, no plural, palavras fora de ordem, sinônimos
 * populares) não sai de um LIKE. Uma pré-filtragem no banco por palavra
 * reduz o conjunto antes disso.
 */
export async function searchFoods(
  db: Db,
  query: string,
  options: { limit?: number; minScore?: number } = {},
): Promise<FoodMatch[]> {
  const limit = options.limit ?? 10;
  const minScore = options.minScore ?? 0;
  const normalized = normalize(query);
  if (normalized.length === 0) return [];

  /**
   * Pré-filtro: linhas que contêm ALGUMA das palavras da consulta, no nome ou
   * nos sinônimos. Se nada casar, cai para a base inteira — ela é pequena, e
   * é melhor pontuar tudo do que devolver vazio por causa de uma palavra.
   *
   * As palavras vão SINGULARIZADAS, e isso não é detalhe: com o plural cru,
   * "ovos fritos" procurava por "ovos" e "fritos", não achava
   * "ovo galinha inteiro frito", e o único candidato que sobrava era o ovo
   * COZIDO (que tem "ovos" entre os sinônimos). O resultado errado vinha em
   * silêncio, porque o caminho de reserva só dispara quando o filtro não acha
   * NADA. O singular é substring do plural ("ovo" ⊂ "ovos"), então procurar
   * pelo singular acha as duas formas.
   */
  const words = tokenize(query).filter((word) => word.length >= 3);
  let candidates: FoodRow[] = [];
  if (words.length > 0) {
    candidates = await db.all<FoodRow>(
      `SELECT * FROM foods
       WHERE EXISTS (
         SELECT 1 FROM unnest(@words::text[]) AS w
         WHERE foods.name_normalized LIKE '%' || w || '%'
            OR foods.synonyms LIKE '%' || w || '%'
       )`,
      { words },
    );
  }
  if (candidates.length === 0) candidates = await allFoods(db);

  const scored = candidates.map((food) => {
    const names = [food.name, ...food.synonyms.split('|').filter(Boolean)];
    const score = Math.max(...names.map((name) => similarity(query, name)));
    return { food, score };
  });

  return scored
    // Score 0 é "nenhuma palavra em comum": nunca é resposta útil, e deixá-lo
    // passar fazia a busca por "picanha" devolver o primeiro alimento em
    // ordem alfabética. Um chamador que esquecesse de conferir o escore
    // colaria nutrientes de abacate numa carne.
    .filter((match) => match.score > 0 && match.score >= minScore)
    .sort((a, b) => b.score - a.score || a.food.name.localeCompare(b.food.name))
    .slice(0, limit);
}

/**
 * Nutrientes de um alimento da base para uma quantidade em gramas.
 *
 * Os valores da base são por 100 g; esta é a conta que torna a análise de
 * foto defensável — a IA diz QUANTOS GRAMAS, e a caloria vem da tabela
 * oficial, não do modelo.
 */
export function nutrientsFor(food: FoodRow, grams: number): Omit<MealItem, 'name' | 'source'> {
  const factor = grams / 100;
  const round = (value: number): number => Math.round(value * 10) / 10;
  return {
    grams,
    kcal: Math.round(food.kcal * factor),
    protein_g: round(food.protein_g * factor),
    carb_g: round(food.carb_g * factor),
    fat_g: round(food.fat_g * factor),
    fiber_g: food.fiber_g === null ? null : round(food.fiber_g * factor),
    food_id: food.id,
  };
}

/** Monta o item a partir de um alimento da base. */
export function itemsFromBase(food: FoodRow, grams: number, name?: string): MealItem {
  return {
    name: name ?? food.name,
    source: food.source,
    ...nutrientsFor(food, grams),
  };
}

/** Limiar de casamento, num lugar só, para o teste poder afirmá-lo. */
export function minMatchScore(): number {
  return config.analysis.minFoodMatchScore;
}
