import { describe, expect, it } from 'vitest';
import { formaDaJanela } from '@/tema/computador';
import { devePorSobreposta } from './forma-do-painel';

const janela = (largura: number) => formaDaJanela({ largura });

describe('devePorSobreposta', () => {
  /**
   * A promessa do projeto inteiro, repetida aqui porque o painel é a mudança
   * mais cara da rodada: **abaixo de 1024 px nada muda**. Sem painel, sem
   * sobreposição, sem coluna — a página empilhada de sempre.
   */
  it('no celular nunca há sobreposição, com ou sem ficha aberta', () => {
    for (const largura of [320, 390, 412, 768, 1023]) {
      expect(devePorSobreposta(janela(largura), true)).toBe(false);
      expect(devePorSobreposta(janela(largura), false)).toBe(false);
      expect(janela(largura).computador).toBe(false);
    }
  });

  it('na faixa estreita do computador a ficha entra sobre a lista', () => {
    for (const largura of [1024, 1100, 1199]) {
      expect(devePorSobreposta(janela(largura), true)).toBe(true);
    }
  });

  it('a partir de 1200 as duas colunas cabem, e a ficha para de sobrepor', () => {
    for (const largura of [1200, 1440, 1920]) {
      expect(devePorSobreposta(janela(largura), true)).toBe(false);
      expect(janela(largura).computador).toBe(true);
    }
  });

  it('sem ficha aberta nada sobrepõe a lista', () => {
    expect(devePorSobreposta(janela(1100), false)).toBe(false);
  });

  /**
   * O modo telefone (o botão do topo) é tratado como celular, e não como
   * janela larga: a pré-visualização tem de mostrar o que o celular mostra.
   */
  it('no modo telefone não há painel nenhum', () => {
    const forma = formaDaJanela({ largura: 1440, visao: 'telefone', naWeb: true });
    expect(devePorSobreposta(forma, true)).toBe(false);
    expect(forma.computador).toBe(false);
  });
});
