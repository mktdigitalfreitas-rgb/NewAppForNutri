import { describe, expect, it } from 'vitest';
import {
  ALTURA_DA_BARRA_DE_ABAS,
  ALTURA_DA_PILULA,
  ALTURA_DA_PILULA_ENCOLHIDA,
  FOLGA_ABAIXO_DA_PILULA,
  FOLGA_ACIMA_DA_BARRA,
  LARGURA_DA_PILULA_ENCOLHIDA,
  ALVO_MINIMO_DE_TOQUE,
  larguraEncolhidaDaPilula,
  LARGURA_MAXIMA_DA_PILULA,
  MARGEM_LATERAL_DA_PILULA,
  RESPIRO_DA_PILULA,
  larguraDaPilula,
  respiroDaTela,
} from './respiro';

/**
 * O respiro de `Screen`. Uma conta de uma linha que vale para as 31 telas: se
 * ela encolher, o último cartão de toda lista termina debaixo da barra de
 * abas, que flutua por cima do conteúdo.
 */

const base = 16; // espaco.lg

describe('respiroDaTela', () => {
  it('reserva a barra de abas inteira, mais folga, mais a área segura', () => {
    const r = respiroDaTela({ areaSeguraEmbaixo: 34, base });
    expect(r.paddingBottom).toBe(ALTURA_DA_BARRA_DE_ABAS + FOLGA_ACIMA_DA_BARRA + 34);
  });

  it('o respiro de baixo NUNCA é menor que a barra que flutua por cima', () => {
    for (const inset of [0, 16, 34, 48]) {
      const r = respiroDaTela({ areaSeguraEmbaixo: inset, base });
      expect(r.paddingBottom).toBeGreaterThan(ALTURA_DA_BARRA_DE_ABAS + inset);
    }
  });

  it('a área segura entra UMA vez só (a barra já a inclui na própria altura)', () => {
    const semInset = respiroDaTela({ areaSeguraEmbaixo: 0, base }).paddingBottom;
    const comInset = respiroDaTela({ areaSeguraEmbaixo: 34, base }).paddingBottom;
    expect(comInset - semInset).toBe(34);
  });

  it('tela fora das abas não reserva a barra, mas respeita a área segura', () => {
    const r = respiroDaTela({ areaSeguraEmbaixo: 34, base, comBarraDeAbas: false });
    expect(r.paddingBottom).toBe(34);
    const semNada = respiroDaTela({ areaSeguraEmbaixo: 0, base, comBarraDeAbas: false });
    expect(semNada.paddingBottom).toBe(base);
  });

  it('inset negativo (aparelho que mente) não encolhe o respiro', () => {
    const r = respiroDaTela({ areaSeguraEmbaixo: -20, base });
    expect(r.paddingBottom).toBe(ALTURA_DA_BARRA_DE_ABAS + FOLGA_ACIMA_DA_BARRA);
  });

  it('o espaçamento das bordas e o espaço entre filhos são o valor base', () => {
    const r = respiroDaTela({ areaSeguraEmbaixo: 0, base });
    expect(r.padding).toBe(base);
    expect(r.gap).toBe(base);
  });
});

describe('a geometria da pílula', () => {
  it('o espaço reservado é a pílula ABERTA mais o chão dela', () => {
    expect(ALTURA_DA_BARRA_DE_ABAS).toBe(ALTURA_DA_PILULA + FOLGA_ABAIXO_DA_PILULA);
  });

  it('o respiro da tela segue a pílula aberta, não a encolhida', () => {
    // Se seguisse a encolhida, o fim de toda lista daria um salto a cada vez
    // que a barra mudasse de tamanho.
    const r = respiroDaTela({ areaSeguraEmbaixo: 0, base });
    expect(r.paddingBottom).toBeGreaterThan(ALTURA_DA_PILULA_ENCOLHIDA + FOLGA_ABAIXO_DA_PILULA);
  });

  it('a encolhida é menor que a aberta nas duas dimensões', () => {
    expect(ALTURA_DA_PILULA_ENCOLHIDA).toBeLessThan(ALTURA_DA_PILULA);
    expect(LARGURA_DA_PILULA_ENCOLHIDA).toBeLessThan(LARGURA_MAXIMA_DA_PILULA);
  });

  it('num celular comum, a pílula aberta é a tela menos as duas margens', () => {
    expect(larguraDaPilula(390)).toBe(390 - MARGEM_LATERAL_DA_PILULA * 2);
  });

  it('em tela ampla ela para de crescer: pílula não vira régua', () => {
    expect(larguraDaPilula(1440)).toBe(LARGURA_MAXIMA_DA_PILULA);
  });

  it('em aparelho estreito a aberta nunca fica menor que a encolhida', () => {
    for (const largura of [200, 240, 320]) {
      expect(larguraDaPilula(largura)).toBeGreaterThanOrEqual(LARGURA_DA_PILULA_ENCOLHIDA);
    }
  });

  it('os itens encolhidos ficam no piso de 44 px de alvo, nunca abaixo', () => {
    // Largura: a pílula cresce se houver mais destinos (Rodada 8).
    for (const destinos of [2, 3, 4, 5, 6]) {
      const porItem =
        (larguraEncolhidaDaPilula(destinos) - RESPIRO_DA_PILULA * 2) / destinos;
      expect(porItem, `${destinos} destinos`).toBeGreaterThanOrEqual(ALVO_MINIMO_DE_TOQUE);
    }
    // Altura: era 42 px (54 − 12) e furava o piso em 2 px — achado do fiscal.
    expect(ALTURA_DA_PILULA_ENCOLHIDA - RESPIRO_DA_PILULA * 2).toBeGreaterThanOrEqual(
      ALVO_MINIMO_DE_TOQUE,
    );
  });

  /**
   * `medidas.ts` declara `toque.minimo = 44` mas importa `react-native`, que
   * este runner não resolve. Então o valor é comparado com a literal, e o
   * comentário diz de onde ela vem — é a trava possível sem puxar o RN para o
   * nó.
   */
  it('o piso copiado aqui é o 44 que `medidas.ts` declara', () => {
    expect(ALVO_MINIMO_DE_TOQUE).toBe(44);
  });
});
