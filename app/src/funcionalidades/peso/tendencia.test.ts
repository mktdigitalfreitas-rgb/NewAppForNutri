import { describe, expect, it } from 'vitest';
import type { Peso } from '@/api/tipos';
import { leituraDePeso, trechosDaTendencia, variacaoDaTendencia } from './tendencia';

const ponto = (date: string, weightKg: number, trendKg: number | null, trendReset?: boolean): Peso =>
  trendReset ? { date, weightKg, trendKg, trendReset } : { date, weightKg, trendKg };

describe('a leitura principal da tela de progresso', () => {
  it('sem pesagem nenhuma não há nada para mostrar', () => {
    expect(leituraDePeso([])).toEqual({
      estado: 'sem_pesagem',
      tendenciaKg: null,
      ultimoPesoKg: null,
      ultimaData: null,
    });
  });

  it('com duas pesagens a tela ainda está calculando', () => {
    const leitura = leituraDePeso([
      ponto('2026-12-01', 90, null),
      ponto('2026-12-02', 90.8, null),
    ]);
    expect(leitura.estado).toBe('calculando');
    // O peso cru continua visível: o app não esconde o número real.
    expect(leitura.ultimoPesoKg).toBe(90.8);
    expect(leitura.tendenciaKg).toBeNull();
  });

  it('com tendência pronta, o destaque é a tendência e o cru fica embaixo', () => {
    const leitura = leituraDePeso([
      ponto('2026-12-01', 90, 90),
      ponto('2026-12-02', 90.8, 90.07),
      ponto('2026-12-03', 89.9, 90.05),
    ]);
    expect(leitura.estado).toBe('pronta');
    expect(leitura.tendenciaKg).toBe(90.05);
    expect(leitura.ultimoPesoKg).toBe(89.9);
    expect(leitura.ultimaData).toBe('2026-12-03');
  });

  it('a ordem de chegada dos pontos não importa', () => {
    const serie = [ponto('2026-12-03', 89.9, 90.05), ponto('2026-12-01', 90, 90)];
    expect(leituraDePeso(serie).ultimaData).toBe('2026-12-03');
  });
});

describe('a variação da tendência', () => {
  const serie: Peso[] = [
    ponto('2026-11-05', 92, 92),
    ponto('2026-11-20', 91, 91.5),
    ponto('2026-12-01', 90.5, 91),
    ponto('2026-12-08', 90, 90.5),
  ];

  it('em 30 dias compara com o primeiro ponto da janela', () => {
    // De 2026-11-08 em diante: 91,5 → 90,5.
    expect(variacaoDaTendencia(serie, 30)).toBe(-1);
  });

  it('em 7 dias usa só o trecho recente', () => {
    expect(variacaoDaTendencia(serie, 7)).toBe(-0.5);
  });

  it('sem dois pontos na janela devolve nulo, em vez de fingir zero', () => {
    expect(variacaoDaTendencia([ponto('2026-12-08', 90, 90.5)], 7)).toBeNull();
    expect(variacaoDaTendencia(serie, 1)).toBeNull();
  });

  it('ignora os pontos sem tendência', () => {
    expect(variacaoDaTendencia([ponto('2026-12-01', 90, null), ponto('2026-12-08', 89, null)], 30))
      .toBeNull();
  });
});

describe('os trechos da linha de tendência', () => {
  it('uma série contínua é um trecho só', () => {
    const trechos = trechosDaTendencia([
      ponto('2026-12-01', 90, 90, true),
      ponto('2026-12-02', 90.2, 90.02),
      ponto('2026-12-03', 89.9, 90.01),
    ]);
    expect(trechos).toHaveLength(1);
    expect(trechos[0]).toHaveLength(3);
  });

  it('o reinício depois da lacuna abre um trecho novo: a linha não atravessa o vazio', () => {
    const trechos = trechosDaTendencia([
      ponto('2026-10-01', 95, 95, true),
      ponto('2026-10-02', 94.8, 94.97),
      ponto('2026-11-20', 88, 88, true),
      ponto('2026-11-21', 88.2, 88.02),
    ]);
    expect(trechos.map((t) => t.length)).toEqual([2, 2]);
    expect(trechos[1]![0]!.date).toBe('2026-11-20');
  });

  it('pontos sem tendência ficam de fora da linha', () => {
    expect(trechosDaTendencia([ponto('2026-12-01', 90, null)])).toEqual([]);
  });
});
