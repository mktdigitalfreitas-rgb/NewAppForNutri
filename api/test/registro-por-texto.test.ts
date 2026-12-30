/**
 * Registro por texto livre.
 *
 * O que estes testes seguram, em ordem de importância:
 *
 *  1. **Nenhuma caloria inventada.** Todo número vem da TACO; o alimento que
 *     não está na base não vira item e não entra em conta nenhuma.
 *  2. **A quantidade é honesta sobre o que é.** Grama escrita pela pessoa vem
 *     como informada; porção sugerida vem marcada como sugerida, e a resposta
 *     conta quantas são.
 *  3. **Chaves e dono**, como em toda rota do paciente.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  PORCAO_PADRAO_GENERICA,
  gramasDoPedaco,
  pedacosDaRefeicao,
  porcaoPadrao,
  refeicaoDoTexto,
} from '../src/analysis/texto.js';
import {
  carregarAlimentos,
  chamar,
  criarApp,
  criarNutricionista,
  criarPaciente,
  hojeISO,
  type Harness,
  type Nutricionista,
  type Paciente,
} from './apoio.js';

describe('ler a frase', () => {
  it('separa os alimentos e tira o verbo', () => {
    const pedacos = pedacosDaRefeicao('almocei arroz, feijão e um filé de frango');
    expect(pedacos.map((p) => p.busca)).toEqual(['arroz', 'feijao', 'frango']);
  });

  it('o numeral por extenso vira contagem, e "filé" não vira alimento', () => {
    const [pedaco] = pedacosDaRefeicao('um filé de frango');
    expect(pedaco!.valor).toBe(1);
    expect(pedaco!.unidade).toBe('unidade');
    expect(pedaco!.busca).toBe('frango');
  });

  it('a grama escrita é lida como grama', () => {
    const [pedaco] = pedacosDaRefeicao('150 g de arroz integral');
    expect(pedaco).toMatchObject({ valor: 150, unidade: 'g' });
    expect(pedaco!.busca).toContain('arroz');
  });

  it('a refeição sai do verbo, e só dele', () => {
    expect(refeicaoDoTexto('almocei arroz')).toBe('Almoço');
    expect(refeicaoDoTexto('jantei uma sopa')).toBe('Jantar');
    // "comi" não diz qual refeição: quem decide é a pessoa, não o servidor.
    expect(refeicaoDoTexto('comi arroz')).toBeNull();
    expect(refeicaoDoTexto('arroz com feijão')).toBeNull();
  });
});

describe('de onde saem os gramas', () => {
  it('g e ml são tomados como escritos', () => {
    expect(gramasDoPedaco({ valor: 150, unidade: 'g' }, 'Cereais e derivados')).toEqual({
      valor: 150,
      informada: true,
    });
  });

  it('kg e L viram mil', () => {
    expect(gramasDoPedaco({ valor: 0.5, unidade: 'l' }, 'Leite e derivados').valor).toBe(500);
  });

  it('sem quantidade, a porção padrão do grupo — marcada como NÃO informada', () => {
    const r = gramasDoPedaco({ valor: null, unidade: null }, 'Carnes e derivados');
    expect(r).toEqual({ valor: porcaoPadrao('Carnes e derivados'), informada: false });
    expect(r.informada).toBe(false);
  });

  it('contagem multiplica a porção padrão e continua pedindo conferência', () => {
    // "2 ovos" = 2 × 50 g. Acerta o caso, e mesmo assim não se diz informada:
    // a porção é nossa convenção, não o que a pessoa escreveu.
    const r = gramasDoPedaco({ valor: 2, unidade: 'unidade' }, 'Ovos e derivados');
    expect(r).toEqual({ valor: 100, informada: false });
  });

  it('medida caseira NÃO é convertida em grama', () => {
    // Não existe conversão de colher para grama que sirva para arroz e para
    // azeite ao mesmo tempo. Cai na porção padrão, pedindo conferência.
    const r = gramasDoPedaco({ valor: 2, unidade: 'colher' }, 'Gorduras e óleos');
    expect(r.informada).toBe(false);
  });

  it('grupo desconhecido usa a porção genérica declarada', () => {
    expect(porcaoPadrao(null)).toBe(PORCAO_PADRAO_GENERICA);
    expect(porcaoPadrao('Grupo inexistente')).toBe(PORCAO_PADRAO_GENERICA);
  });
});

describe('a rota POST /me/analyze-text', () => {
  let h: Harness;
  let nutri: Nutricionista;
  let paciente: Paciente;

  beforeAll(async () => {
    h = await criarApp();
    await carregarAlimentos(h.db);
    nutri = await criarNutricionista(h.app, 'ana.texto@exemplo.com');
    paciente = await criarPaciente(h.app, nutri, { email: 'texto@exemplo.com' });
  });

  afterAll(async () => {
    await h.close();
  });

  const analisar = async (text: string, token = paciente.token) =>
    chamar(h.app, 'POST', '/me/analyze-text', { token, body: { text } });

  it('vira itens com nutrientes da TACO, nunca de um chute', async () => {
    const r = await analisar('almocei arroz, feijão e um filé de frango');
    expect(r.status).toBe(200);

    const nomes = r.body.items.map((i: { nomeNaBase: string }) => i.nomeNaBase);
    expect(nomes).toContain('Arroz, tipo 1, cozido');
    expect(nomes).toContain('Feijão, carioca, cozido');
    expect(nomes).toContain('Frango, peito, sem pele, grelhado');
    // Toda fonte é de tabela. 'ia' aqui seria um número inventado.
    expect(r.body.items.every((i: { source: string }) => i.source === 'taco')).toBe(true);

    const arroz = r.body.items.find((i: { nomeNaBase: string }) => i.nomeNaBase.startsWith('Arroz'));
    // 128 kcal por 100 g × a porção padrão de cereal (100 g).
    expect(arroz.kcal).toBe(128);
    expect(arroz.grams).toBe(100);
  });

  it('a grama escrita manda na conta', async () => {
    const r = await analisar('comi 200 g de arroz');
    const arroz = r.body.items[0];
    expect(arroz.grams).toBe(200);
    expect(arroz.kcal).toBe(256);
    expect(arroz.quantidadeInformada).toBe(true);
  });

  it('o que não está na base NÃO vira item, e o aviso diz isso', async () => {
    const r = await analisar('comi um sanduíche de pastrami com picles');
    expect(r.body.items).toHaveLength(0);
    expect(r.body.naoReconhecidos.length).toBeGreaterThan(0);
    // Nenhum número em lugar nenhum do que não foi reconhecido.
    expect(JSON.stringify(r.body.naoReconhecidos)).not.toMatch(/kcal|grams/);
    expect(r.body.aviso).toContain('Não reconhecemos');
  });

  it('mistura reconhecido e desconhecido sem contaminar a conta', async () => {
    const r = await analisar('almocei 100 g de arroz e um pastel de camarão da feira');
    expect(r.body.items).toHaveLength(1);
    expect(r.body.items[0].kcal).toBe(128);
    expect(r.body.naoReconhecidos).toHaveLength(1);
    expect(r.body.aviso).toContain('ficou de fora da conta');
  });

  it('conta quantos itens estão com porção sugerida', async () => {
    const r = await analisar('comi arroz e feijão');
    expect(r.body.precisamDeQuantidade).toBe(2);
    expect(r.body.aviso).toContain('confira');
    expect(r.body.items.every((i: { quantidadeInformada: boolean }) => !i.quantidadeInformada)).toBe(
      true,
    );
  });

  it('sugere a refeição pelo verbo, sem decidir por ninguém', async () => {
    expect((await analisar('jantei arroz')).body.refeicaoSugerida).toBe('Jantar');
    expect((await analisar('comi arroz')).body.refeicaoSugerida).toBeNull();
  });

  it('o texto vira refeição salva pelo caminho normal, e entra no dia', async () => {
    const analise = await analisar('almocei 150 g de arroz e 100 g de feijão');
    const salvar = await chamar(h.app, 'POST', '/me/meals', {
      token: paciente.token,
      body: {
        date: hojeISO(),
        title: analise.body.refeicaoSugerida ?? 'Refeição',
        origin: 'text_ai',
        items: analise.body.items.map((item: Record<string, unknown>) => ({
          name: item.name,
          grams: item.grams,
          kcal: item.kcal,
          protein_g: item.protein_g,
          carb_g: item.carb_g,
          fat_g: item.fat_g,
          source: item.source,
          food_id: item.food_id,
        })),
      },
    });
    expect(salvar.status).toBe(201);
    expect(salvar.body.meal.origin).toBe('text_ai');
    expect(salvar.body.meal.title).toBe('Almoço');

    const hoje = await chamar(h.app, 'GET', `/me/today?date=${hojeISO()}`, {
      token: paciente.token,
    });
    expect(hoje.body.totals.kcal).toBe(salvar.body.meal.kcal);
  });

  it('texto vazio ou curto demais é recusado com mensagem em português', async () => {
    const r = await analisar('a');
    expect(r.status).toBe(400);
    expect(r.body.message).toContain('Escreva');
  });

  it('texto gigante é cortado pelo zod, não pelo banco', async () => {
    const r = await analisar('arroz '.repeat(200));
    expect(r.status).toBe(400);
  });

  it('a nutricionista não registra por esta rota', async () => {
    const r = await analisar('almocei arroz', nutri.token);
    expect(r.status).toBe(403);
  });

  it('com o diário desligado, a rota recusa', async () => {
    await chamar(h.app, 'PATCH', `/patients/${paciente.id}/settings`, {
      token: nutri.token,
      body: { diaryEnabled: false },
    });
    try {
      const r = await analisar('almocei arroz');
      expect(r.status).toBe(403);
    } finally {
      await chamar(h.app, 'PATCH', `/patients/${paciente.id}/settings`, {
        token: nutri.token,
        body: { diaryEnabled: true },
      });
    }
  });

  it('com as calorias desligadas, o texto não devolve número nenhum', async () => {
    await chamar(h.app, 'PATCH', `/patients/${paciente.id}/settings`, {
      token: nutri.token,
      body: { showCalories: false },
    });
    try {
      const r = await analisar('almocei 150 g de arroz');
      expect(r.status).toBe(200);
      expect(r.body.items[0].grams).toBe(150);
      expect(r.body.items[0].kcal).toBeUndefined();
      expect(JSON.stringify(r.body.items)).not.toContain('kcal');
    } finally {
      await chamar(h.app, 'PATCH', `/patients/${paciente.id}/settings`, {
        token: nutri.token,
        body: { showCalories: true },
      });
    }
  });
});
