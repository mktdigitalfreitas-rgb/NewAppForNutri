import { describe, expect, it } from 'vitest';
import { LIMIAR_DE_TOPO, PASSO_DE_ROLAGEM, proximoEstadoDaBarra } from './recolher';

/**
 * A regra que decide se a pílula de navegação está aberta ou encolhida. Ela
 * roda a cada quadro de rolagem, na thread de UI: um erro aqui não aparece num
 * print, aparece como uma barra que pisca na mão de quem usa.
 */
describe('proximoEstadoDaBarra', () => {
  it('encolhe quando a rolagem desce o suficiente', () => {
    const y = 200;
    expect(proximoEstadoDaBarra({ y, yAnterior: y - PASSO_DE_ROLAGEM - 1, recolhida: false })).toBe(
      true,
    );
  });

  it('abre de novo quando a rolagem sobe o suficiente', () => {
    const y = 200;
    expect(proximoEstadoDaBarra({ y, yAnterior: y + PASSO_DE_ROLAGEM + 1, recolhida: true })).toBe(
      false,
    );
  });

  it('não muda de estado com tremor de mão (movimento abaixo do passo)', () => {
    for (const delta of [-PASSO_DE_ROLAGEM, -2, 0, 2, PASSO_DE_ROLAGEM]) {
      expect(proximoEstadoDaBarra({ y: 300, yAnterior: 300 - delta, recolhida: true })).toBe(true);
      expect(proximoEstadoDaBarra({ y: 300, yAnterior: 300 - delta, recolhida: false })).toBe(false);
    }
  });

  it('perto do topo a barra está sempre aberta, mesmo descendo', () => {
    for (const y of [0, 10, LIMIAR_DE_TOPO]) {
      expect(proximoEstadoDaBarra({ y, yAnterior: y - 100, recolhida: true })).toBe(false);
    }
  });

  it('o repique de "puxar para atualizar" (y negativo) não encolhe a barra', () => {
    expect(proximoEstadoDaBarra({ y: -80, yAnterior: 0, recolhida: true })).toBe(false);
  });

  it('descer muito de uma vez (salto de rolagem) encolhe', () => {
    expect(proximoEstadoDaBarra({ y: 2000, yAnterior: 100, recolhida: false })).toBe(true);
  });
});
