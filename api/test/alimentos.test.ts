/**
 * Base de alimentos e análise de foto em duas etapas.
 *
 * A promessa do app é que a caloria vem da tabela oficial, e não do modelo:
 * a IA diz QUANTOS GRAMAS, o servidor multiplica pelo valor da base. Quando
 * não há correspondência, o item é marcado como estimativa. Os testes aqui
 * são o que mantém essa promessa verificável.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { itemsFromBase, minMatchScore, nutrientsFor, searchFoods } from '../src/data/foods.js';
import { analyzeMealPhoto } from '../src/analysis/index.js';
import { isAiConfigured } from '../src/analysis/vision.js';
import {
  carregarAlimentos,
  chamar,
  criarApp,
  criarNutricionista,
  criarPaciente,
  hojeISO,
  PNG_1X1,
  type Harness,
  type Nutricionista,
  type Paciente,
} from './apoio.js';

let h: Harness;
let ana: Nutricionista;
let joao: Paciente;

beforeAll(async () => {
  h = await criarApp();
  await carregarAlimentos(h.db);
  ana = await criarNutricionista(h.app);
  joao = await criarPaciente(h.app, ana);
});

afterAll(async () => {
  await h.close();
});

describe('busca de alimentos', () => {
  const melhor = async (consulta: string) => {
    const resultados = await searchFoods(h.db, consulta, { limit: 3 });
    const acima = resultados.filter((m) => m.score >= minMatchScore());
    return acima[0]?.food.name ?? null;
  };

  it('casa o nome exato', async () => {
    expect(await melhor('Arroz, tipo 1, cozido')).toBe('Arroz, tipo 1, cozido');
  });

  it('casa sem acento', async () => {
    expect(await melhor('feijao carioca')).toBe('Feijão, carioca, cozido');
  });

  it('casa no plural', async () => {
    // Houve um defeito real: o pré-filtro procurava a palavra no plural
    // contra o texto já no singular, e "ovos fritos" devolvia o ovo COZIDO.
    expect(await melhor('ovos fritos')).toBe('Ovo, galinha, inteiro, frito');
    expect(await melhor('ovos')).toBe('Ovo, galinha, inteiro, cozido');
  });

  it('casa pelo nome regional', async () => {
    expect(await melhor('macaxeira')).toBe('Mandioca, cozida');
    expect(await melhor('aipim')).toBe('Mandioca, cozida');
  });

  it('casa com as palavras fora de ordem', async () => {
    expect(await melhor('grelhado frango')).toBe('Frango, peito, sem pele, grelhado');
  });

  it('o que não está na base não casa com nada', async () => {
    // O ponto não é achar: é NÃO achar errado. Devolver abacate para
    // "picanha" colaria nutrientes de fruta numa carne.
    expect(await melhor('picanha na brasa')).toBeNull();
    expect(await melhor('sushi')).toBeNull();
    expect(await searchFoods(h.db, 'picanha na brasa')).toHaveLength(0);
  });

  it('a rota devolve os valores por 100 g', async () => {
    const resposta = await chamar(h.app, 'GET', '/foods?q=arroz', { token: joao.token });
    expect(resposta.status).toBe(200);
    expect(resposta.body.source).toBe('TACO');
    expect(resposta.body.foods[0].per100g.kcal).toBe(128);
  });
});

describe('nutrientes por grama', () => {
  it('são o valor da base vezes a quantidade', async () => {
    const { food } = (await searchFoods(h.db, 'arroz', { limit: 1 }))[0]!;
    const nutrientes = nutrientsFor(food, 150);
    // 128 kcal por 100 g × 1,5
    expect(nutrientes.kcal).toBe(192);
    expect(nutrientes.protein_g).toBeCloseTo(3.8, 1);
    expect(nutrientes.carb_g).toBeCloseTo(42.2, 1);
    expect(nutrientes.grams).toBe(150);
    expect(nutrientes.food_id).toBe(food.id);
  });

  it('100 g devolve o valor da base sem alteração', async () => {
    const { food } = (await searchFoods(h.db, 'frango grelhado', { limit: 1 }))[0]!;
    expect(nutrientsFor(food, 100).kcal).toBe(159);
  });

  it('o item montado diz de qual fonte veio', async () => {
    const { food } = (await searchFoods(h.db, 'banana', { limit: 1 }))[0]!;
    const item = itemsFromBase(food, 120);
    expect(item.source).toBe('taco');
    expect(item.food_id).toBe(food.id);
  });
});

describe('análise de foto em duas etapas', () => {
  it('sem chave de IA, a análise é simulada e diz que é', async () => {
    expect(isAiConfigured()).toBe(false);
    const resultado = await analyzeMealPhoto(h.db, {
      imageBase64: PNG_1X1,
      mediaType: 'image/png',
    });
    expect(resultado.simulated).toBe(true);
    expect(resultado.notes).toContain('simulada');
  });

  it('os itens que casaram trazem o valor da BASE, não o do modelo', async () => {
    const resultado = await analyzeMealPhoto(h.db, {
      imageBase64: PNG_1X1,
      mediaType: 'image/png',
    });

    const arroz = resultado.items.find((item) => item.name.toLowerCase().includes('arroz'))!;
    expect(arroz.source).toBe('taco');
    expect(arroz.grams).toBe(150);
    // 128 kcal/100 g × 150 g = 192. É aritmética sobre a tabela, e é por isso
    // que o número é defensável.
    expect(arroz.kcal).toBe(192);
    expect(arroz.food_id).not.toBeNull();
  });

  it('todos os itens da simulação casaram com a base', async () => {
    const resultado = await analyzeMealPhoto(h.db, {
      imageBase64: PNG_1X1,
      mediaType: 'image/png',
    });
    expect(resultado.items).toHaveLength(3);
    expect(resultado.items.every((item) => item.source === 'taco')).toBe(true);
  });

  it('conta quantos itens ficaram sem correspondência', async () => {
    const resultado = await analyzeMealPhoto(h.db, {
      imageBase64: PNG_1X1,
      mediaType: 'image/png',
    });
    // O resultado da análise não traz total: somar é da rota. O que ele traz
    // é quantos itens NÃO casaram, que é o número que o app precisa para
    // avisar que parte daquilo é estimativa.
    expect(resultado.unmatchedCount).toBe(0);
    expect(resultado.items.reduce((total, item) => total + item.kcal, 0)).toBeGreaterThan(0);
  });

  it('traz perguntas para o paciente conferir, em vez de afirmar', async () => {
    const resultado = await analyzeMealPhoto(h.db, {
      imageBase64: PNG_1X1,
      mediaType: 'image/png',
    });
    expect(resultado.questions.length).toBeGreaterThan(0);
  });
});

describe('a rota de análise', () => {
  it('analisa, guarda a foto e devolve os itens para confirmação', async () => {
    const resposta = await chamar(h.app, 'POST', '/me/analyze-photo', {
      token: joao.token,
      body: { imageBase64: PNG_1X1, mediaType: 'image/png' },
    });
    expect(resposta.status).toBe(200);
    expect(resposta.body.photoFile).toMatch(/\.png$/);
    expect(resposta.body.items).toHaveLength(3);
    // Nada foi gravado no diário ainda: o paciente confirma primeiro.
    const diario = await chamar(h.app, 'GET', '/me/diary', { token: joao.token });
    expect(diario.body.meals).toHaveLength(0);
  });

  it('exige as duas versões dos itens na confirmação', async () => {
    const analise = await chamar(h.app, 'POST', '/me/analyze-photo', {
      token: joao.token,
      body: { imageBase64: PNG_1X1, mediaType: 'image/png' },
    });
    const semEstimativa = await chamar(h.app, 'POST', '/me/meals/from-analysis', {
      token: joao.token,
      body: { date: hojeISO(), title: 'Almoço', items: analise.body.items },
    });
    expect(semEstimativa.status).toBe(400);
  });

  it('recusa formato de imagem que não aceita', async () => {
    const resposta = await chamar(h.app, 'POST', '/me/analyze-photo', {
      token: joao.token,
      body: { imageBase64: PNG_1X1, mediaType: 'application/pdf' },
    });
    expect(resposta.status).toBe(400);
  });

  it('a confirmação grava a refeição com os itens corrigidos', async () => {
    const analise = await chamar(h.app, 'POST', '/me/analyze-photo', {
      token: joao.token,
      body: { imageBase64: PNG_1X1, mediaType: 'image/png' },
    });

    // O paciente corrige a porção de arroz de 150 g para 200 g.
    const itens = analise.body.items.map((item: any) =>
      item.name.toLowerCase().includes('arroz') ? { ...item, grams: 200, kcal: 256 } : item,
    );

    const criada = await chamar(h.app, 'POST', '/me/meals/from-analysis', {
      token: joao.token,
      body: {
        date: hojeISO(),
        title: 'Almoço',
        photoFile: analise.body.photoFile,
        // As duas versões são obrigatórias: é o par estimado/corrigido que
        // permite medir onde a IA erra.
        estimatedItems: analise.body.items,
        items: itens,
      },
    });
    expect(criada.status).toBe(201);
    expect(criada.body.meal.origin).toBe('photo_ai');
    const arroz = criada.body.meal.items.find((i: any) => i.name.toLowerCase().includes('arroz'));
    expect(arroz.grams).toBe(200);
  });

  /**
   * Achado N6: escolher "Jantar" na revisão da foto vinculava o registro à
   * refeição do plano, mas o diário guardava o título genérico "Refeição", e
   * era assim que ele aparecia para o paciente e para o nutricionista.
   */
  it('sem título digitado, o registro leva o nome da refeição do plano', async () => {
    const plano = await chamar(h.app, 'PUT', `/patients/${joao.id}/plan`, {
      token: ana.token,
      body: { meals: [{ name: 'Jantar', time: '19:30', kcal: 650 }] },
    });
    const jantar = plano.body.meals[0];

    const analise = await chamar(h.app, 'POST', '/me/analyze-photo', {
      token: joao.token,
      body: { imageBase64: PNG_1X1, mediaType: 'image/png' },
    });
    const criada = await chamar(h.app, 'POST', '/me/meals/from-analysis', {
      token: joao.token,
      body: {
        date: hojeISO(),
        dietMealId: jantar.id,
        photoFile: analise.body.photoFile,
        estimatedItems: analise.body.items,
        items: analise.body.items,
      },
    });
    expect(criada.status).toBe(201);
    expect(criada.body.meal.title).toBe('Jantar');

    const diario = await chamar(h.app, 'GET', '/me/diary?days=1', { token: joao.token });
    expect(diario.body.meals.map((m: any) => m.title)).toContain('Jantar');
  });

  it('o título digitado pelo paciente ganha do nome do plano', async () => {
    const analise = await chamar(h.app, 'POST', '/me/analyze-photo', {
      token: joao.token,
      body: { imageBase64: PNG_1X1, mediaType: 'image/png' },
    });
    const criada = await chamar(h.app, 'POST', '/me/meals/from-analysis', {
      token: joao.token,
      body: {
        date: hojeISO(),
        title: 'Jantar na casa da minha mãe',
        photoFile: analise.body.photoFile,
        estimatedItems: analise.body.items,
        items: analise.body.items,
      },
    });
    expect(criada.body.meal.title).toBe('Jantar na casa da minha mãe');
  });

  it('a correção do paciente é registrada para avaliar a IA', async () => {
    const correcoes = await chamar(h.app, 'GET', '/analysis-feedback', { token: ana.token });
    expect(correcoes.status).toBe(200);
    expect(correcoes.body.items.length).toBeGreaterThan(0);
    const primeira = correcoes.body.items[0];
    expect(primeira.correctedByRole).toBe('patient');
    // Guarda as duas versões: é isso que permite medir onde a IA erra.
    expect(primeira.estimated.length).toBeGreaterThan(0);
    expect(primeira.corrected.length).toBeGreaterThan(0);
  });
});
