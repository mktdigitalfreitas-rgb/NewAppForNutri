import { describe, expect, it } from 'vitest';
import {
  ALTURA_DA_BARRA_DE_ABAS,
  FOLGA_ACIMA_DA_BARRA,
  respiroDaTela,
} from './respiro';

/**
 * O respiro de `Screen`. Uma conta de uma linha que vale para as 31 telas: se
 * ela encolher, o último cartão de toda lista termina debaixo da barra de abas
 * de vidro, que flutua por cima do conteúdo.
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
