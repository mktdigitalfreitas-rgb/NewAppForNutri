import { describe, expect, it } from 'vitest';
import { decidirFaixaDeAniversario, diaEMes, ehAniversario, ehBissexto } from './regra';

describe('diaEMes', () => {
  it('lê a data ISO', () => {
    expect(diaEMes('1990-03-07')).toEqual({ dia: 7, mes: 3 });
  });

  it('recusa o que não é data, em vez de virar NaN na comparação', () => {
    for (const ruim of [null, undefined, '', '07/03/1990', '1990-13-01', '1990-03-45']) {
      expect(diaEMes(ruim)).toBeNull();
    }
  });
});

describe('ehAniversario', () => {
  it('casa dia e mês, e ignora o ano', () => {
    expect(ehAniversario('1990-03-07', '2026-03-07')).toBe(true);
    expect(ehAniversario('1990-03-07', '2026-03-08')).toBe(false);
    expect(ehAniversario('1990-07-03', '2026-03-07')).toBe(false);
  });

  it('quem nasceu em 29 de fevereiro comemora no dia 28 em ano comum', () => {
    expect(ehAniversario('2000-02-29', '2027-02-28')).toBe(true);
    // Em ano bissexto o dia 29 existe, então o 28 NÃO é o aniversário.
    expect(ehAniversario('2000-02-29', '2028-02-28')).toBe(false);
    expect(ehAniversario('2000-02-29', '2028-02-29')).toBe(true);
  });

  it('sem data de nascimento não há aniversário', () => {
    expect(ehAniversario(null, '2026-03-07')).toBe(false);
  });
});

describe('ehBissexto', () => {
  it('a regra dos séculos', () => {
    expect(ehBissexto(2028)).toBe(true);
    expect(ehBissexto(2027)).toBe(false);
    expect(ehBissexto(1900)).toBe(false);
    expect(ehBissexto(2000)).toBe(true);
  });
});

describe('decidirFaixaDeAniversario', () => {
  const base = {
    nascimento: '1990-03-07',
    hoje: '2026-03-07',
    emTriagemDeRisco: false,
    incentivoLigado: true,
  };

  it('aparece no dia', () => {
    expect(decidirFaixaDeAniversario(base)).toEqual({ comemorar: true });
  });

  it('não aparece fora do dia', () => {
    expect(decidirFaixaDeAniversario({ ...base, hoje: '2026-03-08' })).toEqual({
      comemorar: false,
      motivo: 'nao_e_hoje',
    });
  });

  it('fechou, não volta no mesmo dia', () => {
    expect(decidirFaixaDeAniversario({ ...base, fechadaEm: '2026-03-07' })).toEqual({
      comemorar: false,
      motivo: 'ja_fechou',
    });
    // Mas volta no ano que vem, e um "fechadaEm" velho não cala nada.
    expect(decidirFaixaDeAniversario({ ...base, fechadaEm: '2025-03-07' })).toEqual({
      comemorar: true,
    });
  });

  /**
   * As duas chaves que calam TUDO o mais continuam não calando o aniversário.
   * É o que a régua de `comemoracao.ts` manda, e o motivo está escrito lá:
   * aniversário não é sobre comida, e não é prêmio por comportamento.
   */
  it('a triagem de risco não cala o aniversário', () => {
    expect(decidirFaixaDeAniversario({ ...base, emTriagemDeRisco: true })).toEqual({
      comemorar: true,
    });
  });

  it('o incentivo desligado não cala o aniversário', () => {
    expect(decidirFaixaDeAniversario({ ...base, incentivoLigado: false })).toEqual({
      comemorar: true,
    });
  });
});
