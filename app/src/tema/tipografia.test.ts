import { describe, expect, it } from 'vitest';
import {
  deveEmpilhar,
  ESCALA_QUE_EMPILHA,
  fonte,
  tetoDeAmpliacao,
  tetoDeFonte,
  tetoDeMoldura,
  type NomeDeFonte,
} from './tipografia';

/**
 * Os tetos de ampliação de fonte.
 *
 * A promessa que estes testes guardam é a frase da HIG (*Typography*): "Be sure
 * to maintain the relative hierarchy and visual distinction of text elements
 * when people adjust text sizes." Um teto escolhido no olho pode inverter a
 * hierarquia — corpo ampliado a 200% passando o número herói travado em 1.2 —, e
 * esse é o tipo de defeito que ninguém vê sem ampliar a fonte no aparelho.
 */

const papeis = Object.keys(fonte) as NomeDeFonte[];

describe('tetoDeAmpliacao', () => {
  it('todo papel de texto tem teto', () => {
    for (const papel of papeis) {
      expect(tetoDeAmpliacao[papel], papel).toBeGreaterThan(0);
      expect(tetoDeFonte(papel)).toBe(tetoDeAmpliacao[papel]);
    }
  });

  it('nenhum teto encolhe o texto', () => {
    for (const papel of papeis) expect(tetoDeAmpliacao[papel], papel).toBeGreaterThanOrEqual(1);
  });

  it('o conteúdo chega aos 200% que a HIG de acessibilidade pede', () => {
    // "Ideally, give people the option to enlarge text by at least 200 percent."
    // Vale para onde o conteúdo mora: corpo e legenda.
    expect(tetoDeAmpliacao.corpo).toBeGreaterThanOrEqual(2);
    expect(tetoDeAmpliacao.corpoForte).toBeGreaterThanOrEqual(2);
    expect(tetoDeAmpliacao.legenda).toBeGreaterThanOrEqual(2);
  });

  it('número herói e sobretítulo ampliam MENOS que o corpo', () => {
    // "They don't always want to increase the size of every word on the screen."
    expect(tetoDeAmpliacao.heroi).toBeLessThan(tetoDeAmpliacao.corpo);
    expect(tetoDeAmpliacao.micro).toBeLessThan(tetoDeAmpliacao.corpo);
  });

  it('a hierarquia no teto é a MESMA da hierarquia em repouso', () => {
    const emRepouso = [...papeis].sort((a, b) => fonte[b].fontSize - fonte[a].fontSize);
    const ampliado = (p: NomeDeFonte) => fonte[p].fontSize * tetoDeAmpliacao[p];

    for (let i = 1; i < emRepouso.length; i += 1) {
      const maior = emRepouso[i - 1] as NomeDeFonte;
      const menor = emRepouso[i] as NomeDeFonte;
      // Empate em repouso (corpo e corpoForte têm 16) continua empate ou maior.
      expect(ampliado(maior), `${maior} vs ${menor}`).toBeGreaterThanOrEqual(ampliado(menor));
    }
  });

  it('nenhum papel passa de 80 px no teto (não cabe em 320 px de largura)', () => {
    for (const papel of papeis) {
      expect(fonte[papel].fontSize * tetoDeAmpliacao[papel], papel).toBeLessThanOrEqual(80);
    }
  });
});

describe('tetoDeMoldura', () => {
  it('rótulo de aba amplia menos que qualquer texto de conteúdo', () => {
    // A própria HIG dá este exemplo: "when people increase text size to read the
    // content in a tabbed window, they don't expect the tab titles to increase".
    expect(tetoDeMoldura.aba).toBeLessThan(tetoDeAmpliacao.corpo);
    expect(tetoDeMoldura.aba).toBeGreaterThanOrEqual(1.3);
  });

  it('a folha é conteúdo, então amplia mais que a barra de abas', () => {
    expect(tetoDeMoldura.folha).toBeGreaterThan(tetoDeMoldura.aba);
  });
});

describe('deveEmpilhar — lado a lado vira empilhado', () => {
  it('não empilha no tamanho padrão', () => {
    expect(deveEmpilhar(1)).toBe(false);
    expect(deveEmpilhar(1.15)).toBe(false);
  });

  it('empilha a partir do limiar, e daí para cima', () => {
    expect(deveEmpilhar(ESCALA_QUE_EMPILHA)).toBe(true);
    expect(deveEmpilhar(2)).toBe(true);
    expect(deveEmpilhar(3.1)).toBe(true);
  });

  it('o limiar vem antes do teto do corpo: empilha-se antes de truncar', () => {
    expect(ESCALA_QUE_EMPILHA).toBeLessThan(tetoDeAmpliacao.corpo);
  });
});
