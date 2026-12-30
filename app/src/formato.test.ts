import { describe, expect, it } from 'vitest';
import { dataCurta, dataLonga, dataRelativa, hoje, somarDias } from './formato';

/**
 * Datas na tela.
 *
 * O caso que gerou este arquivo: a API devolve dois formatos — o DIA
 * (`2026-12-30`, que é o dia do aparelho do paciente) e o INSTANTE
 * (`2026-12-30T03:31:35.108Z`, de quando algo foi gravado). As telas usavam a
 * mesma função para os dois, e o instante virava `, NaN dez`:
 * "Respondido em , NaN dez" na ficha do paciente e "Termos aceitos em , NaN
 * dez" nos dois perfis. Ninguém viu porque nenhuma dessas telas tinha dado
 * real antes.
 */
describe('datas que vêm da API em dois formatos', () => {
  it('o dia puro continua como era', () => {
    expect(dataCurta('2026-12-30')).toMatch(/, 30 dez$/);
    expect(dataLonga('2026-12-30')).toContain('30 de dezembro');
  });

  it('o instante ISO vira o dia do aparelho, e não NaN', () => {
    const instante = new Date(2026, 11, 30, 10, 31).toISOString();
    expect(dataCurta(instante)).toMatch(/, 30 dez$/);
    expect(dataCurta(instante)).not.toContain('NaN');
    expect(dataLonga(instante)).toContain('30 de dezembro');
  });

  it('instante de hoje é "Hoje", como o dia de hoje', () => {
    expect(dataRelativa(hoje())).toBe('Hoje');
    expect(dataRelativa(new Date().toISOString())).toBe('Hoje');
  });

  it('texto que não é data nenhuma não vira NaN na tela', () => {
    expect(dataCurta('')).toBe('');
    expect(dataCurta('nao-e-data-Tnada')).toBe('');
  });

  it('somar dias atravessa a virada do ano', () => {
    expect(somarDias('2026-12-30', 3)).toBe('2027-01-02');
  });
});
