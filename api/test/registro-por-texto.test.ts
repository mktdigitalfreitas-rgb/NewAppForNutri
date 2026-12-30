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

  /**
   * O ACHADO P7: errar o alimento é esperado numa busca por texto; errar
   * CALADO não é. Cada caso abaixo é um dos que o fiscal encontrou.
   */
  describe('nada some em silêncio', () => {
    it('"com" separa alimentos — a manteiga não evapora', async () => {
      const r = await analisar('pão com manteiga');
      // "pão" está na base de teste; "manteiga" não.
      expect(r.body.items.map((i: { nomeNaBase: string }) => i.nomeNaBase)).toEqual([
        'Pão, francês',
      ]);
      expect(r.body.naoReconhecidos).toEqual([
        { texto: 'manteiga', motivo: 'sem_correspondencia' },
      ]);
    });

    it('a frase inteira do achado: cada alimento aparece, item ou não reconhecido', async () => {
      const r = await analisar('pão com manteiga e café com leite');
      const citados =
        r.body.items.length + r.body.naoReconhecidos.length;
      // Quatro alimentos escritos, quatro destinos. Antes: UM item, e o resto
      // sumia sem aparecer em lugar nenhum.
      expect(citados).toBe(4);
      expect(
        JSON.stringify(r.body.naoReconhecidos).toLowerCase(),
      ).toContain('manteiga');
    });

    it('"café" sozinho não é engolido pelo verbo', async () => {
      // "café" é um dos verbos que indicam a refeição E um alimento. Tirar o
      // verbo esvaziava o pedaço, que era descartado calado.
      const r = await analisar('tomei café');
      expect(r.body.items.length + r.body.naoReconhecidos.length).toBeGreaterThan(0);
    });

    it('a quantidade DEPOIS do alimento é lida, igual à de antes', async () => {
      const depois = await analisar('arroz 250g');
      const antes = await analisar('250 g de arroz');
      for (const r of [depois, antes]) {
        expect(r.body.items).toHaveLength(1);
        expect(r.body.items[0].grams).toBe(250);
        expect(r.body.items[0].quantidadeInformada).toBe(true);
        // E o número NÃO fica no nome do item.
        expect(r.body.items[0].name).not.toContain('250');
      }
      expect(depois.body.items[0].kcal).toBe(antes.body.items[0].kcal);
    });

    it('quantidade absurda não é cortada em silêncio', async () => {
      const r = await analisar('arroz 10000g');
      const item = r.body.items[0];
      // O teto por item continua valendo (5 kg num prato já é absurdo)...
      expect(item.grams).toBe(5000);
      // ...mas a pessoa fica sabendo que o número dela não foi o usado.
      expect(item.incerto).toBe(true);
      expect(item.motivoDaIncerteza).toContain('10000');
      expect(item.motivoDaIncerteza).toContain('5000');
      expect(item.confidence).toBe('low');
      expect(r.body.incertos).toBe(1);
    });

    it('o que sobrou do pedaço sem casar aparece, e o item vem incerto', async () => {
      const r = await analisar('arroz branco integral');
      expect(r.body.items).toHaveLength(1);
      expect(r.body.items[0].incerto).toBe(true);
      expect(r.body.items[0].motivoDaIncerteza).toContain('integral');
      expect(r.body.naoReconhecidos).toEqual([
        { texto: 'integral', motivo: 'sobrou_do_pedaco' },
      ]);
      expect(r.body.aviso).toContain('casou por pouco');
    });

    it('casamento inteiro NÃO vira alarme: o caminho normal segue limpo', async () => {
      const r = await analisar('almocei arroz, feijão e um filé de frango');
      expect(r.body.items).toHaveLength(3);
      expect(r.body.items.every((i: { incerto: boolean }) => !i.incerto)).toBe(true);
      expect(r.body.incertos).toBe(0);
      expect(r.body.naoReconhecidos).toEqual([]);
      expect(r.body.aviso).not.toContain('casou por pouco');
    });

    it('o escore do casamento aparece na resposta, sem mágica', async () => {
      const r = await analisar('comi arroz');
      expect(r.body.items[0].escore).toBeGreaterThan(0.5);
      expect(r.body.items[0].escore).toBeLessThanOrEqual(1);
    });

    /**
     * A regra que não pode afrouxar: honestidade sobre o ALIMENTO não abriu
     * porta para número inventado. O que é incerto continua vindo da TACO.
     */
    it('item incerto continua com nutriente de tabela, nunca de chute', async () => {
      const r = await analisar('arroz branco integral');
      expect(r.body.items[0].source).toBe('taco');
      expect(r.body.items[0].food_id).toBeGreaterThan(0);
      expect(r.body.items[0].kcal).toBe(128);
    });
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
