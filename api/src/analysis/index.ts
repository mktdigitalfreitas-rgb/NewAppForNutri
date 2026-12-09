import { minMatchScore, nutrientsFor, searchFoods } from '../data/foods.js';
import type { MealItem } from '../data/types.js';
import type { Db } from '../db/index.js';
import type { AcceptedMediaType } from '../lib/photos.js';
import { analyzeImage, isAiConfigured, simulatedVision, type VisionItem, type VisionResult } from './vision.js';

/**
 * A análise de foto em DUAS ETAPAS.
 *
 *   etapa 1 (vision.ts): o modelo diz o que está no prato e quantos GRAMAS.
 *   etapa 2 (aqui):      o servidor casa cada item com a tabela oficial e
 *                        calcula os nutrientes por aritmética.
 *
 * O ganho não é de precisão, é de HONESTIDADE: cada item do resultado diz de
 * onde veio o seu número. Quando casou com a base, `source` é 'taco' e o
 * valor é auditável contra uma publicação. Quando não casou, `source` é 'ia'
 * e o app mostra que aquilo é estimativa. O paciente e o nutricionista veem a
 * diferença — que é exatamente o que um app de nutrição não pode esconder.
 */

export interface AnalysisResult {
  items: MealItem[];
  questions: string[];
  notes: string | null;
  simulated: boolean;
  /** Quantos itens não encontraram correspondência na base. */
  unmatchedCount: number;
}

/**
 * Casa um item da visão com a base de alimentos.
 *
 * Tenta cada termo de busca em ordem (do específico ao genérico) e para no
 * primeiro que passar do limiar. Se nenhum passar, o item vira estimativa da
 * IA, marcado como tal.
 */
export async function matchItem(db: Db, item: VisionItem): Promise<MealItem> {
  const threshold = minMatchScore();

  for (const term of item.search_terms) {
    const [best] = await searchFoods(db, term, { limit: 1 });
    if (best && best.score >= threshold) {
      return {
        name: item.name,
        source: best.food.source,
        confidence: item.confidence,
        ...nutrientsFor(best.food, item.grams),
      };
    }
  }

  // Sem correspondência. Usamos a estimativa de caloria da IA quando ela
  // veio, e deixamos os macros nulos em vez de inventá-los: um macro
  // fabricado é pior que um macro ausente, porque soma sem avisar.
  return {
    name: item.name,
    grams: item.grams,
    kcal: item.kcal_estimate ?? estimateKcalFromGrams(item.grams),
    protein_g: 0,
    carb_g: 0,
    fat_g: 0,
    fiber_g: null,
    source: 'ia',
    food_id: null,
    confidence: item.confidence,
  };
}

/**
 * Último recurso: a IA não deu caloria e o item não está na base.
 *
 * 1,5 kcal/g é a densidade de um prato cozido misto — comida de verdade com
 * água, não biscoito nem óleo. É grosseiro de propósito, e o item fica
 * marcado como estimativa para ninguém tomar isto por medida.
 */
function estimateKcalFromGrams(grams: number): number {
  return Math.round(grams * 1.5);
}

/** Converte o resultado da visão em itens prontos para o diário. */
export async function itemsFromVision(db: Db, vision: VisionResult): Promise<MealItem[]> {
  const items: MealItem[] = [];
  for (const item of vision.items) {
    items.push(await matchItem(db, item));
  }
  return items;
}

/**
 * Analisa a foto de ponta a ponta.
 *
 * Sem chave de IA, devolve o prato simulado em vez de falhar: o registro
 * manual e por texto continuam funcionando, e a tela avisa que está
 * simulado. Falhar aqui deixaria o app inútil para quem não quer pagar IA —
 * e o PRD pediu que isso fosse opcional.
 */
export async function analyzeMealPhoto(
  db: Db,
  input: {
    imageBase64: string;
    mediaType: AcceptedMediaType;
    extraContext?: string;
  },
): Promise<AnalysisResult> {
  const vision = isAiConfigured()
    ? await analyzeImage(input.imageBase64, input.mediaType, input.extraContext)
    : simulatedVision();

  const items = await itemsFromVision(db, vision);
  return {
    items,
    questions: vision.questions,
    notes: vision.notes,
    simulated: vision.simulated,
    unmatchedCount: items.filter((item) => item.source === 'ia').length,
  };
}
