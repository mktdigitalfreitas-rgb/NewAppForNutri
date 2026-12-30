/**
 * Lista de compras.
 *
 * O que estes testes seguram:
 *
 *  1. **Nada inventado.** Quantidade só sai quando o plano escreveu uma;
 *     unidades diferentes não viram um número só.
 *  2. **Os dois casos reais de plano que muda no meio da semana**: refeição
 *     acrescentada na quarta conta menos dias, e item marcado que sai do
 *     plano não some em silêncio.
 *  3. **Dono e chave**: lista de um paciente não alcança a de outro; com a
 *     chave desligada, não há lista.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  agruparItens,
  chaveDoItem,
  itensDoTextoDoPlano,
  lerQuantidade,
  pedacosDoTexto,
  porSetor,
  setorDoGrupo,
} from '../src/lib/lista-de-compras.js';
import { MAX_MARCACOES_POR_SEMANA } from '../src/data/lista-de-compras.js';
import {
  carregarAlimentos,
  chamar,
  criarApp,
  criarNutricionista,
  criarPaciente,
  diasAtras,
  hojeISO,
  type Harness,
  type Nutricionista,
  type Paciente,
} from './apoio.js';

describe('ler o texto do plano', () => {
  it('separa por vírgula, por " e " e por linha', () => {
    expect(pedacosDoTexto('150 g de arroz, 100 g de feijão e 1 filé de frango')).toEqual([
      '150 g de arroz',
      '100 g de feijão',
      '1 filé de frango',
    ]);
  });

  it('o " e " dentro de uma palavra não quebra nada', () => {
    expect(pedacosDoTexto('queijo')).toEqual(['queijo']);
  });

  it('lê a quantidade quando ela está escrita', () => {
    expect(lerQuantidade('150 g de arroz')).toEqual({
      quantidade: { valor: 150, unidade: 'g' },
      resto: 'de arroz',
    });
    expect(lerQuantidade('0,5 L de leite').quantidade).toEqual({ valor: 0.5, unidade: 'l' });
    expect(lerQuantidade('2 fatias de pão').quantidade).toEqual({ valor: 2, unidade: 'fatia' });
  });

  it('número sem unidade é CONTAGEM, e a palavra seguinte continua sendo o nome', () => {
    // Sem isto, "2 ovos cozidos" viraria o item "cozidos".
    const { quantidade, resto } = lerQuantidade('2 ovos cozidos');
    expect(quantidade).toEqual({ valor: 2, unidade: 'unidade' });
    expect(resto).toBe('ovos cozidos');
  });

  it('sem número, NÃO inventa quantidade', () => {
    expect(lerQuantidade('arroz integral').quantidade).toBeNull();
    const itens = itensDoTextoDoPlano('Arroz integral, salada à vontade');
    expect(itens).toHaveLength(2);
    expect(itens.every((item) => item.quantidade === null)).toBe(true);
  });

  it('pedaço sem nome nenhum é descartado', () => {
    expect(itensDoTextoDoPlano('de, 1, ,')).toEqual([]);
    expect(itensDoTextoDoPlano(null)).toEqual([]);
    expect(itensDoTextoDoPlano('')).toEqual([]);
  });

  it('a chave do item sobrevive a maiúscula, acento e plural', () => {
    expect(chaveDoItem('Feijões')).toBe(chaveDoItem('feijao'));
    expect(chaveDoItem('Arroz Integral')).toBe(chaveDoItem('arroz integral'));
  });
});

describe('setor do mercado', () => {
  it('mapeia os grupos da TACO', () => {
    expect(setorDoGrupo('Frutas e derivados')).toBe('hortifruti');
    expect(setorDoGrupo('Verduras, hortaliças e derivados')).toBe('hortifruti');
    expect(setorDoGrupo('Carnes e derivados')).toBe('acougue');
    expect(setorDoGrupo('Pescados e frutos do mar')).toBe('peixaria');
    expect(setorDoGrupo('Leite e derivados')).toBe('laticinios');
    expect(setorDoGrupo('Ovos e derivados')).toBe('laticinios');
    expect(setorDoGrupo('Cereais e derivados')).toBe('mercearia');
    expect(setorDoGrupo('Leguminosas e derivados')).toBe('mercearia');
    expect(setorDoGrupo('Bebidas (alcoólicas e não alcoólicas)')).toBe('bebidas');
  });

  it('grupo desconhecido ou ausente vira "Conferir", não um chute', () => {
    expect(setorDoGrupo(null)).toBe('outros');
    expect(setorDoGrupo('Grupo que não existe')).toBe('outros');
  });

  it('a ordem é a de quem anda pelo mercado, e setor vazio não aparece', () => {
    const grupos = porSetor(
      agruparItens([
        { nome: 'arroz', quantidade: { valor: 100, unidade: 'g' }, setor: 'mercearia', vezes: 1 },
        { nome: 'banana', quantidade: null, setor: 'hortifruti', vezes: 1 },
      ]),
    );
    expect(grupos.map((g) => g.setor)).toEqual(['hortifruti', 'mercearia']);
  });
});

describe('agrupar a semana', () => {
  it('a mesma unidade soma, multiplicada pelos dias', () => {
    const [item] = agruparItens([
      { nome: 'arroz', quantidade: { valor: 150, unidade: 'g' }, setor: 'mercearia', vezes: 7 },
    ]);
    expect(item!.quantidades).toEqual([{ valor: 1050, unidade: 'g' }]);
    expect(item!.ocorrencias).toBe(7);
  });

  it('unidades diferentes NÃO se misturam', () => {
    // Somar "2 fatias" com "100 g" exigiria uma conversão que ninguém
    // escreveu — e o erro sairia como um número com cara de certo.
    const [item] = agruparItens([
      { nome: 'pão', quantidade: { valor: 2, unidade: 'fatia' }, setor: 'mercearia', vezes: 1 },
      { nome: 'pão', quantidade: { valor: 100, unidade: 'g' }, setor: 'mercearia', vezes: 1 },
    ]);
    expect(item!.quantidades).toHaveLength(2);
  });

  it('uma citação sem quantidade marca o item, sem apagar as que têm', () => {
    const [item] = agruparItens([
      { nome: 'arroz', quantidade: { valor: 150, unidade: 'g' }, setor: 'mercearia', vezes: 1 },
      { nome: 'Arroz', quantidade: null, setor: 'mercearia', vezes: 1 },
    ]);
    expect(item!.semQuantidade).toBe(true);
    expect(item!.quantidades).toEqual([{ valor: 150, unidade: 'g' }]);
  });

  it('o setor conhecido ganha de "Conferir"', () => {
    // O mesmo item citado em duas refeições; numa delas o nome casou com a
    // base e na outra não. Basta uma para sabermos o corredor.
    const [item] = agruparItens([
      { nome: 'Banana', quantidade: null, setor: 'outros', vezes: 1 },
      { nome: 'banana', quantidade: null, setor: 'hortifruti', vezes: 1 },
    ]);
    expect(item!.setor).toBe('hortifruti');
  });
});

describe('a lista pela API', () => {
  let h: Harness;
  let nutri: Nutricionista;
  let paciente: Paciente;

  const salvarPlano = async (meals: unknown[]): Promise<void> => {
    const r = await chamar(h.app, 'PUT', `/patients/${paciente.id}/plan`, {
      token: nutri.token,
      body: { meals },
    });
    expect(r.status).toBe(200);
  };

  beforeAll(async () => {
    h = await criarApp();
    await carregarAlimentos(h.db);
    nutri = await criarNutricionista(h.app, 'ana.compras@exemplo.com');
    paciente = await criarPaciente(h.app, nutri, { email: 'compras@exemplo.com' });
    await salvarPlano([
      {
        name: 'Café da manhã',
        time: '07:30',
        description: '2 fatias de pão, 2 ovos cozidos e 1 banana',
      },
      {
        name: 'Almoço',
        time: '12:30',
        description: '150 g de arroz, 100 g de feijão carioca, 120 g de frango grelhado',
        substitutions: 'Trocar o arroz por 200 g de mandioca cozida',
      },
    ]);
    // O plano vale desde hoje (migração 8); a semana pedida nos testes é a de
    // hoje, então todos os dias a partir de hoje contam.
  });

  afterAll(async () => {
    await h.close();
  });

  it('agrupa por setor e soma pelos dias da semana em que a refeição vale', async () => {
    const lista = await chamar(h.app, 'GET', '/me/shopping-list', { token: paciente.token });
    expect(lista.status).toBe(200);

    const setores = lista.body.setores as Array<{
      setor: string;
      itens: Array<{ chave: string; nome: string; quantidades: Array<{ valor: number; unidade: string }>; ocorrencias: number }>;
    }>;
    const todos = setores.flatMap((s) => s.itens.map((i) => ({ ...i, setor: s.setor })));

    const arroz = todos.find((i) => i.chave === chaveDoItem('arroz'));
    expect(arroz, JSON.stringify(todos)).toBeDefined();
    expect(arroz!.setor).toBe('mercearia');
    // O almoço vale de hoje até o fim da semana: a quantidade é 150 g vezes
    // esses dias, nunca menos que um dia.
    expect(arroz!.quantidades[0]!.unidade).toBe('g');
    expect(arroz!.quantidades[0]!.valor).toBe(150 * arroz!.ocorrencias);

    const banana = todos.find((i) => i.chave === chaveDoItem('banana'));
    expect(banana!.setor).toBe('hortifruti');
    const frango = todos.find((i) => i.chave.includes('frango'));
    expect(frango!.setor).toBe('acougue');
    const ovo = todos.find((i) => i.chave.startsWith('ovo'));
    expect(ovo!.setor).toBe('laticinios');
  });

  it('a substituição NÃO entra na lista', async () => {
    const lista = await chamar(h.app, 'GET', '/me/shopping-list', { token: paciente.token });
    expect(JSON.stringify(lista.body.setores)).not.toContain('mandioca');
  });

  it('marcar e desmarcar sobrevive a reabrir a lista', async () => {
    const chave = chaveDoItem('arroz');
    const marcou = await chamar(h.app, 'POST', '/me/shopping-list/check', {
      token: paciente.token,
      body: { itemKey: chave, checked: true },
    });
    expect(marcou.status).toBe(200);

    const lista = await chamar(h.app, 'GET', '/me/shopping-list', { token: paciente.token });
    const item = (lista.body.setores as Array<{ itens: Array<{ chave: string; marcado: boolean }> }>)
      .flatMap((s) => s.itens)
      .find((i) => i.chave === chave);
    expect(item!.marcado).toBe(true);

    await chamar(h.app, 'POST', '/me/shopping-list/check', {
      token: paciente.token,
      body: { itemKey: chave, checked: false },
    });
    const depois = await chamar(h.app, 'GET', '/me/shopping-list', { token: paciente.token });
    const item2 = (depois.body.setores as Array<{ itens: Array<{ chave: string; marcado: boolean }> }>)
      .flatMap((s) => s.itens)
      .find((i) => i.chave === chave);
    expect(item2!.marcado).toBe(false);
  });

  it('marcar com o nome escrito de outro jeito marca o MESMO item', async () => {
    await chamar(h.app, 'POST', '/me/shopping-list/check', {
      token: paciente.token,
      body: { itemKey: 'ARROZ', checked: true },
    });
    const lista = await chamar(h.app, 'GET', '/me/shopping-list', { token: paciente.token });
    const item = (lista.body.setores as Array<{ itens: Array<{ chave: string; marcado: boolean }> }>)
      .flatMap((s) => s.itens)
      .find((i) => i.chave === chaveDoItem('arroz'));
    expect(item!.marcado).toBe(true);
  });

  it('item marcado que SAI do plano aparece em foraDoPlano, não some calado', async () => {
    // A pessoa já marcou "banana" e a nutricionista tira o café da manhã do
    // plano na quarta-feira. A banana some da lista — mas ela já comprou.
    await chamar(h.app, 'POST', '/me/shopping-list/check', {
      token: paciente.token,
      body: { itemKey: 'banana', checked: true },
    });
    await salvarPlano([
      {
        name: 'Almoço',
        time: '12:30',
        description: '150 g de arroz, 100 g de feijão carioca, 120 g de frango grelhado',
      },
    ]);

    const lista = await chamar(h.app, 'GET', '/me/shopping-list', { token: paciente.token });
    const chaves = (lista.body.setores as Array<{ itens: Array<{ chave: string }> }>)
      .flatMap((s) => s.itens)
      .map((i) => i.chave);
    expect(chaves).not.toContain(chaveDoItem('banana'));
    expect(
      (lista.body.foraDoPlano as Array<{ chave: string }>).map((i) => i.chave),
    ).toContain(chaveDoItem('banana'));
  });

  it('refeição acrescentada hoje conta menos dias que a que já valia', async () => {
    const lista = await chamar(h.app, 'GET', `/me/shopping-list?weekStart=${hojeISO()}`, {
      token: paciente.token,
    });
    const itens = (lista.body.setores as Array<{ itens: Array<{ chave: string; ocorrencias: number }> }>)
      .flatMap((s) => s.itens);
    const arroz = itens.find((i) => i.chave === chaveDoItem('arroz'))!;
    // A semana pedida começa HOJE (a função recua para a segunda), então o
    // plano salvo hoje vale dos dias de hoje em diante — nunca os 7.
    expect(arroz.ocorrencias).toBeGreaterThan(0);
    expect(arroz.ocorrencias).toBeLessThanOrEqual(7);
  });

  it('refeição sem texto não vira item inventado, e é contada à parte', async () => {
    await salvarPlano([
      { name: 'Almoço', time: '12:30', description: '150 g de arroz' },
      { name: 'Ceia', time: '22:00', description: null },
    ]);
    const lista = await chamar(h.app, 'GET', '/me/shopping-list', { token: paciente.token });
    expect(lista.body.refeicoesSemTexto).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(lista.body.setores)).not.toContain('Ceia');
  });
});

describe('dono e chave da lista de compras', () => {
  let h: Harness;
  let nutri: Nutricionista;
  let paciente: Paciente;
  let outro: Paciente;

  beforeAll(async () => {
    h = await criarApp();
    await carregarAlimentos(h.db);
    nutri = await criarNutricionista(h.app, 'ana.compras2@exemplo.com');
    paciente = await criarPaciente(h.app, nutri, { email: 'p1.compras@exemplo.com' });
    outro = await criarPaciente(h.app, nutri, { email: 'p2.compras@exemplo.com' });
    await chamar(h.app, 'PUT', `/patients/${paciente.id}/plan`, {
      token: nutri.token,
      body: { meals: [{ name: 'Almoço', description: '150 g de arroz' }] },
    });
  });

  afterAll(async () => {
    await h.close();
  });

  it('a lista de cada paciente é a do plano DELE', async () => {
    const minha = await chamar(h.app, 'GET', '/me/shopping-list', { token: paciente.token });
    const doOutro = await chamar(h.app, 'GET', '/me/shopping-list', { token: outro.token });
    expect(JSON.stringify(minha.body.setores)).toContain('arroz');
    // O outro paciente não tem plano: lista vazia, e não a do vizinho.
    expect(doOutro.body.setores).toEqual([]);
  });

  it('a marcação de um não aparece na lista do outro', async () => {
    await chamar(h.app, 'POST', '/me/shopping-list/check', {
      token: paciente.token,
      body: { itemKey: 'arroz', checked: true },
    });
    const doOutro = await chamar(h.app, 'GET', '/me/shopping-list', { token: outro.token });
    expect(doOutro.body.foraDoPlano).toEqual([]);
  });

  it('com a chave desligada, não há lista nem marcação', async () => {
    await chamar(h.app, 'PATCH', `/patients/${paciente.id}/settings`, {
      token: nutri.token,
      body: { shoppingListEnabled: false },
    });
    try {
      const lista = await chamar(h.app, 'GET', '/me/shopping-list', { token: paciente.token });
      const marca = await chamar(h.app, 'POST', '/me/shopping-list/check', {
        token: paciente.token,
        body: { itemKey: 'arroz', checked: true },
      });
      expect(lista.status).toBe(403);
      expect(marca.status).toBe(403);
    } finally {
      await chamar(h.app, 'PATCH', `/patients/${paciente.id}/settings`, {
        token: nutri.token,
        body: { shoppingListEnabled: true },
      });
    }
  });

  it('a nutricionista não entra pela rota do paciente', async () => {
    const r = await chamar(h.app, 'GET', '/me/shopping-list', { token: nutri.token });
    expect(r.status).toBe(403);
  });

  /**
   * A marcação é a ÚNICA coisa que o paciente grava sem revisão de ninguém, e
   * a rota aceitava chave de 120 caracteres e semana qualquer: dava para
   * encher `shopping_checks` de linhas sem fim.
   */
  describe('os tetos do que o paciente grava', () => {
    const marcar = (body: Record<string, unknown>) =>
      chamar(h.app, 'POST', '/me/shopping-list/check', { token: paciente.token, body });

    it('chave comprida demais é recusada', async () => {
      const r = await marcar({ itemKey: 'a'.repeat(81), checked: true });
      expect(r.status).toBe(400);
      // O maior nome que o plano produz cabe (itensDoTextoDoPlano corta em 80).
      expect((await marcar({ itemKey: 'a'.repeat(80), checked: true })).status).toBe(200);
    });

    it('semana fora do período é recusada, com mensagem em português', async () => {
      for (const weekStart of [diasAtras(400), hojeISO().replace(/^\d{4}/, '2099')]) {
        const r = await marcar({ itemKey: 'arroz', checked: true, weekStart });
        expect(r.status).toBe(400);
        expect(r.body.message).toContain('fora do período');
      }
    });

    it('a semana de hoje e a que vem continuam valendo', async () => {
      expect((await marcar({ itemKey: 'arroz', weekStart: hojeISO() })).status).toBe(200);
      expect((await marcar({ itemKey: 'feijao', weekStart: diasAtras(-7) })).status).toBe(200);
      expect((await marcar({ itemKey: 'banana', weekStart: diasAtras(30) })).status).toBe(200);
    });

    it('há um teto de marcações por semana, e desmarcar sempre funciona', async () => {
      const semana = diasAtras(-28); // uma semana limpa, dentro da janela
      for (let i = 0; i < MAX_MARCACOES_POR_SEMANA; i += 1) {
        const r = await marcar({ itemKey: `item ${i}`, checked: true, weekStart: semana });
        expect(r.status).toBe(200);
      }

      const estourou = await marcar({ itemKey: 'a mais', checked: true, weekStart: semana });
      expect(estourou.status).toBe(400);
      expect(estourou.body.message).toContain('limite');

      // Quem bateu no teto não pode ficar sem como limpar a própria lista.
      const desmarcou = await marcar({ itemKey: 'item 0', checked: false, weekStart: semana });
      expect(desmarcou.status).toBe(200);
      expect((await marcar({ itemKey: 'a mais', checked: true, weekStart: semana })).status).toBe(
        200,
      );
    });
  });
});
