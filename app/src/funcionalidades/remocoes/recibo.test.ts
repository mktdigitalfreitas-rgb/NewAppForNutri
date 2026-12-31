import { describe, expect, it } from 'vitest';
import type { Recibo } from '@/api/tipos';
import {
  horasRestantes,
  maisRecenteDesfazivel,
  ordenarRecibos,
  podeDesfazer,
  recadoDoEstado,
} from './recibo';

function recibo(parcial: Partial<Recibo>): Recibo {
  return {
    id: 1,
    tipo: 'refeicao',
    descricao: 'Almoço de 12/12',
    data: '2026-12-12',
    removidoEm: '2026-12-12T10:00:00.000Z',
    podeDesfazerAte: '2026-12-15T10:00:00.000Z',
    estado: 'pode_desfazer',
    ...parcial,
  };
}

describe('podeDesfazer', () => {
  it('só o estado que o servidor chama de desfazível', () => {
    expect(podeDesfazer(recibo({}))).toBe(true);
    for (const estado of ['desfeito', 'vencido', 'substituido'] as const) {
      expect(podeDesfazer(recibo({ estado }))).toBe(false);
    }
  });
});

describe('horasRestantes', () => {
  it('arredonda para baixo', () => {
    const agora = new Date('2026-12-13T11:30:00.000Z');
    expect(horasRestantes(recibo({}), agora)).toBe(46);
  });

  it('não devolve número negativo quando o prazo acabou', () => {
    const agora = new Date('2026-12-20T00:00:00.000Z');
    expect(horasRestantes(recibo({}), agora)).toBe(0);
  });

  it('data inválida vale zero em vez de NaN na tela', () => {
    expect(horasRestantes(recibo({ podeDesfazerAte: 'nunca' }))).toBe(0);
  });
});

describe('maisRecenteDesfazivel', () => {
  it('escolhe o último que ainda dá para trazer de volta', () => {
    const achado = maisRecenteDesfazivel([
      recibo({ id: 1, removidoEm: '2026-12-12T10:00:00.000Z' }),
      recibo({ id: 2, removidoEm: '2026-12-12T18:00:00.000Z' }),
      recibo({ id: 3, removidoEm: '2026-12-13T08:00:00.000Z', estado: 'vencido' }),
    ]);
    expect(achado?.id).toBe(2);
  });

  it('nenhum desfazível é nulo, e não o primeiro da lista', () => {
    expect(maisRecenteDesfazivel([recibo({ estado: 'desfeito' })])).toBeNull();
    expect(maisRecenteDesfazivel([])).toBeNull();
  });
});

describe('ordenarRecibos', () => {
  it('põe o que dá para desfazer na frente, e o mais novo primeiro', () => {
    const ordem = ordenarRecibos([
      recibo({ id: 1, removidoEm: '2026-12-10T10:00:00.000Z', estado: 'vencido' }),
      recibo({ id: 2, removidoEm: '2026-12-11T10:00:00.000Z' }),
      recibo({ id: 3, removidoEm: '2026-12-12T10:00:00.000Z' }),
    ]).map((r) => r.id);
    expect(ordem).toEqual([3, 2, 1]);
  });
});

describe('recadoDoEstado', () => {
  it('não tem recado nenhum para o recibo que ainda vale', () => {
    expect(recadoDoEstado(recibo({}))).toBeNull();
  });

  it('cada desfecho tem a sua frase', () => {
    expect(recadoDoEstado(recibo({ estado: 'desfeito' }))).toBe('removidos.desfeito');
    expect(recadoDoEstado(recibo({ estado: 'vencido' }))).toBe('removidos.vencido');
    expect(recadoDoEstado(recibo({ estado: 'substituido' }))).toBe('removidos.substituido');
  });
});
