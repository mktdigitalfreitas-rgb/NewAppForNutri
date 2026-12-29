import { describe, expect, it } from 'vitest';
import type { ItemDaRefeicao } from '@/api/tipos';
import {
  ajustarGramas,
  emRevisao,
  itensSemQuantidade,
  lerGramas,
  somarRevisao,
} from './revisao';

/**
 * Achado B4: apagar o campo de gramas zerava as calorias PARA SEMPRE.
 *
 * O caso do testador, passo a passo: "Arroz branco cozido / 150 g / 192 kcal"
 * → apaga o campo → digita 150 de novo → "150 g / 0 kcal", e era isso que ia
 * para o banco e para a tela do nutricionista, sem erro nenhum.
 */
const arroz: ItemDaRefeicao = {
  name: 'Arroz branco cozido',
  grams: 150,
  source: 'taco',
  kcal: 192,
  protein_g: 3.8,
  carb_g: 42.2,
  fat_g: 0.3,
};

const umaLinha = () => emRevisao([arroz])[0]!;

describe('ajustarGramas', () => {
  it('a regra de três vale: 300 g é o dobro de 150 g', () => {
    const dobro = ajustarGramas(umaLinha(), '300');
    expect(dobro.item.grams).toBe(300);
    expect(dobro.item.kcal).toBe(384);
    expect(dobro.item.protein_g).toBe(7.6);
  });

  it('apagar o campo e digitar o mesmo número devolve as calorias', () => {
    const vazio = ajustarGramas(umaLinha(), '');
    expect(vazio.item.grams).toBe(0);
    expect(vazio.item.kcal).toBe(0);

    const devolta = ajustarGramas(vazio, '150');
    expect(devolta.item.grams).toBe(150);
    expect(devolta.item.kcal).toBe(192);
    expect(devolta.item.protein_g).toBe(3.8);
  });

  it('nenhuma sequência de edições degrada o valor', () => {
    const passos = ['', '1', '', '12', 'abc', '', '0', '150'];
    const fim = passos.reduce((linha, texto) => ajustarGramas(linha, texto), umaLinha());
    expect(fim.item.grams).toBe(150);
    expect(fim.item.kcal).toBe(192);
  });

  it('edição em cima de edição continua vindo da base, não do valor anterior', () => {
    const linha = ajustarGramas(ajustarGramas(ajustarGramas(umaLinha(), '300'), '75'), '150');
    expect(linha.item.kcal).toBe(192);
  });

  it('vírgula decimal é aceita', () => {
    expect(ajustarGramas(umaLinha(), '7,5').item.grams).toBe(7.5);
  });

  it('item sem calorias (exibição desligada) continua sem calorias', () => {
    const semKcal = emRevisao([{ name: 'Arroz', grams: 100, source: 'taco' }])[0]!;
    const ajustado = ajustarGramas(semKcal, '200');
    expect(ajustado.item.grams).toBe(200);
    expect(ajustado.item.kcal).toBeUndefined();
  });

  it('o texto do campo fica exatamente como foi digitado', () => {
    expect(ajustarGramas(umaLinha(), '').texto).toBe('');
    expect(ajustarGramas(umaLinha(), 'abc').texto).toBe('abc');
  });
});

describe('lerGramas', () => {
  it('recusa o que não é quantidade', () => {
    for (const texto of ['', '   ', 'abc', '0', '-10', '1e999', '99999']) {
      expect(lerGramas(texto)).toBeNull();
    }
  });

  it('aceita número com ponto e com vírgula', () => {
    expect(lerGramas('150')).toBe(150);
    expect(lerGramas(' 150,5 ')).toBe(150.5);
    expect(lerGramas('150.5')).toBe(150.5);
  });
});

describe('itensSemQuantidade', () => {
  it('aponta quem está por preencher, pelo nome', () => {
    const linhas = emRevisao([arroz, { ...arroz, name: 'Feijão' }]);
    const comUmVazio = [ajustarGramas(linhas[0]!, ''), linhas[1]!];
    expect(itensSemQuantidade(comUmVazio)).toEqual(['Arroz branco cozido']);
  });

  it('plano cheio não tem pendência', () => {
    expect(itensSemQuantidade(emRevisao([arroz]))).toEqual([]);
  });
});

describe('somarRevisao', () => {
  it('soma o que vai ser salvo', () => {
    const linhas = emRevisao([arroz, { ...arroz, name: 'Feijão', kcal: 76, protein_g: 4.8 }]);
    expect(somarRevisao(linhas)?.kcal).toBe(268);
    expect(somarRevisao(linhas)?.protein_g).toBe(8.6);
  });

  it('sem itens, nada a somar', () => {
    expect(somarRevisao([])).toBeUndefined();
  });

  it('com as calorias desligadas, não inventa total', () => {
    expect(somarRevisao(emRevisao([{ name: 'Arroz', grams: 100, source: 'taco' }]))).toBeUndefined();
  });
});
