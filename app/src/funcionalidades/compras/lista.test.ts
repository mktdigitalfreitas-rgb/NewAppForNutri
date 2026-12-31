import { describe, expect, it } from 'vitest';
import type { ItemDaCompra, ListaDeCompras } from '@/api/tipos';
import {
  comItemMarcado,
  contagemDeMarcados,
  listaVazia,
  segundaDaSemana,
  somarSemanas,
  textoDaQuantidade,
} from './lista';

function item(parcial: Partial<ItemDaCompra>): ItemDaCompra {
  return {
    chave: 'arroz',
    nome: 'Arroz',
    quantidades: [],
    setor: 'mercearia',
    ocorrencias: 1,
    semQuantidade: false,
    marcado: false,
    ...parcial,
  };
}

function lista(itens: ItemDaCompra[]): ListaDeCompras {
  return {
    weekStart: '2026-12-28',
    weekEnd: '2027-01-03',
    setores: [{ setor: 'mercearia', rotulo: 'Mercearia', itens }],
    foraDoPlano: [],
    refeicoesSemTexto: 0,
  };
}

describe('textoDaQuantidade', () => {
  it('escreve a unidade no plural certo', () => {
    expect(textoDaQuantidade(item({ quantidades: [{ unidade: 'unidade', valor: 1 }] }))).toBe(
      '1 unidade',
    );
    expect(textoDaQuantidade(item({ quantidades: [{ unidade: 'unidade', valor: 4 }] }))).toBe(
      '4 unidades',
    );
    expect(textoDaQuantidade(item({ quantidades: [{ unidade: 'colher', valor: 3 }] }))).toBe(
      '3 colheres',
    );
  });

  it('não soma unidades diferentes: mostra as duas', () => {
    const texto = textoDaQuantidade(
      item({
        quantidades: [
          { unidade: 'g', valor: 300 },
          { unidade: 'unidade', valor: 2 },
        ],
      }),
    );
    expect(texto).toBe('300 g · 2 unidades');
  });

  it('devolve nulo quando não há quantidade nenhuma', () => {
    expect(textoDaQuantidade(item({ quantidades: [] }))).toBeNull();
    expect(textoDaQuantidade(item({ quantidades: [{ unidade: 'g', valor: 0 }] }))).toBeNull();
  });

  it('não inventa rótulo para unidade que não conhece', () => {
    expect(textoDaQuantidade(item({ quantidades: [{ unidade: 'punhado', valor: 2 }] }))).toBe(
      '2 punhado',
    );
  });

  it('nunca fala de caloria', () => {
    const texto = textoDaQuantidade(item({ quantidades: [{ unidade: 'g', valor: 300 }] }));
    expect(texto).not.toMatch(/kcal|caloria/i);
  });
});

describe('contagem', () => {
  it('conta o que já foi para o carrinho', () => {
    expect(
      contagemDeMarcados(lista([item({ marcado: true }), item({ chave: 'feijao' })])),
    ).toEqual({ marcados: 1, total: 2 });
  });

  it('lista sem item nenhum é lista vazia', () => {
    expect(listaVazia(lista([]))).toBe(true);
    expect(listaVazia(null)).toBe(true);
    expect(listaVazia(lista([item({})]))).toBe(false);
  });
});

describe('comItemMarcado', () => {
  it('marca só o item pedido, sem mexer nos outros', () => {
    const antes = lista([item({}), item({ chave: 'feijao', nome: 'Feijão' })]);
    const depois = comItemMarcado(antes, 'feijao', true);
    expect(depois.setores[0]!.itens[0]!.marcado).toBe(false);
    expect(depois.setores[0]!.itens[1]!.marcado).toBe(true);
    // E não altera o objeto de origem: a tela desfaz a marcação quando o
    // servidor recusa, e para isso precisa do estado anterior intacto.
    expect(antes.setores[0]!.itens[1]!.marcado).toBe(false);
  });
});

describe('semanas', () => {
  it('cai sempre na segunda-feira', () => {
    // 2026-12-31 é uma quinta; a segunda daquela semana é 28/12.
    expect(segundaDaSemana('2026-12-31')).toBe('2026-12-28');
    expect(segundaDaSemana('2026-12-28')).toBe('2026-12-28');
  });

  it('domingo pertence à semana que começou seis dias antes', () => {
    // 2027-01-03 é domingo. Com a conta ingênua (`dia - 1`) cairia em 04/01,
    // que é a semana SEGUINTE — e a lista da pessoa pularia uma semana.
    expect(segundaDaSemana('2027-01-03')).toBe('2026-12-28');
  });

  it('anda semana a semana sem sair da segunda', () => {
    expect(somarSemanas('2026-12-31', -1)).toBe('2026-12-21');
    expect(somarSemanas('2026-12-31', 1)).toBe('2027-01-04');
  });

  it('data sem sentido não derruba a tela', () => {
    expect(segundaDaSemana('amanhã')).toBe('amanhã');
    expect(somarSemanas('amanhã', 1)).toBe('amanhã');
  });
});
