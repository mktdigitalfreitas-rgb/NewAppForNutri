/**
 * Calculadora de gasto energético.
 *
 * Cada fórmula é conferida contra uma conta feita à mão a partir da
 * publicação original, com os coeficientes escritos aqui no teste. É o que
 * impede uma "melhoria" futura de trocar um coeficiente em silêncio: o número
 * esperado está escrito, e vem de um artigo, não deste código.
 */
import { describe, expect, it } from 'vitest';
import {
  ACTIVITY_FACTORS,
  cunningham,
  estimateEnergy,
  fatFreeMass,
  harrisBenedict,
  mifflinStJeor,
  schofieldEnabled,
} from '../src/lib/energy.js';

describe('Mifflin-St Jeor (1990)', () => {
  // 10·peso + 6,25·altura − 5·idade + 5 (homem) / − 161 (mulher)
  it('homem de 80 kg, 180 cm, 30 anos', () => {
    // 800 + 1125 − 150 + 5 = 1780
    expect(mifflinStJeor(80, 180, 30, 'male')).toBeCloseTo(1780, 2);
  });

  it('mulher de 65 kg, 165 cm, 35 anos', () => {
    // 650 + 1031,25 − 175 − 161 = 1345,25
    expect(mifflinStJeor(65, 165, 35, 'female')).toBeCloseTo(1345.25, 2);
  });

  it('a diferença entre os sexos é exatamente 166 kcal', () => {
    const homem = mifflinStJeor(70, 170, 40, 'male');
    const mulher = mifflinStJeor(70, 170, 40, 'female');
    expect(homem - mulher).toBeCloseTo(166, 6);
  });
});

describe('Harris-Benedict revisada (Roza e Shizgal, 1984)', () => {
  it('homem de 80 kg, 180 cm, 30 anos', () => {
    // 88,362 + 13,397·80 + 4,799·180 − 5,677·30 = 1853,6
    expect(harrisBenedict(80, 180, 30, 'male')).toBeCloseTo(1853.6, 1);
  });

  it('mulher de 65 kg, 165 cm, 35 anos', () => {
    // 447,593 + 9,247·65 + 3,098·165 − 4,330·35 = 1408,3
    expect(harrisBenedict(65, 165, 35, 'female')).toBeCloseTo(1408.3, 1);
  });
});

describe('Cunningham (1980)', () => {
  it('500 + 22 × massa magra', () => {
    expect(cunningham(60)).toBe(1820); // 500 + 1320
    expect(cunningham(45)).toBe(1490); // 500 + 990
  });

  it('massa magra sai do peso e do percentual de gordura', () => {
    expect(fatFreeMass(80, 25)).toBeCloseTo(60, 6);
    expect(fatFreeMass(100, 10)).toBeCloseTo(90, 6);
  });
});

describe('fatores de atividade', () => {
  it('são os cinco níveis usuais', () => {
    expect(ACTIVITY_FACTORS).toEqual({
      sedentary: 1.2,
      light: 1.375,
      moderate: 1.55,
      active: 1.725,
      very_active: 1.9,
    });
  });
});

describe('Schofield (FAO/OMS/UNU, 1985)', () => {
  it('vem desligada, porque os coeficientes não foram conferidos', () => {
    // Encontrei dois conjuntos de coeficientes conflitantes publicados como
    // "Schofield". Entregar a fórmula funcionando seria entregar um número
    // que eu não consigo defender, num app que calcula dieta de gente.
    expect(schofieldEnabled()).toBe(false);
  });

  it('aparece na lista, mas dizendo por que não calcula', () => {
    const { results } = estimateEnergy({
      weightKg: 80,
      heightCm: 180,
      ageYears: 30,
      sex: 'male',
      activityLevel: 'moderate',
    });
    const schofield = results.find((r) => r.formula === 'schofield');
    expect(schofield).toBeDefined();
    expect(schofield!.bmr).toBe(0);
    expect(schofield!.unavailable).toBeTruthy();
  });
});

describe('estimateEnergy', () => {
  it('aplica o fator de atividade ao gasto total', () => {
    const { results, activityFactor } = estimateEnergy({
      weightKg: 80,
      heightCm: 180,
      ageYears: 30,
      sex: 'male',
      activityLevel: 'moderate',
    });
    expect(activityFactor).toBe(1.55);
    const mifflin = results.find((r) => r.formula === 'mifflin')!;
    expect(mifflin.bmr).toBe(1780);
    expect(mifflin.tdee).toBe(Math.round(1780 * 1.55)); // 2759
  });

  it('sem nível de atividade, devolve o basal e deixa o total nulo', () => {
    const { results, activityFactor } = estimateEnergy({
      weightKg: 80,
      heightCm: 180,
      ageYears: 30,
      sex: 'male',
    });
    expect(activityFactor).toBeNull();
    const mifflin = results.find((r) => r.formula === 'mifflin')!;
    expect(mifflin.bmr).toBe(1780);
    // Nulo, não o basal disfarçado de total: são coisas diferentes.
    expect(mifflin.tdee).toBeNull();
  });

  it('diz o que falta em vez de inventar um número', () => {
    const { results } = estimateEnergy({ weightKg: 80 });
    const mifflin = results.find((r) => r.formula === 'mifflin')!;
    expect(mifflin.bmr).toBe(0);
    expect(mifflin.missing).toEqual(expect.arrayContaining(['altura', 'idade', 'sexo']));
  });

  it('recusa peso impossível', () => {
    const { invalid } = estimateEnergy({ weightKg: 600 });
    expect(invalid.length).toBeGreaterThan(0);
    expect(invalid[0]).toContain('peso');
  });

  it('recomenda Cunningham quando há massa magra medida', () => {
    // Com composição corporal medida, Cunningham é a mais defensável: é a
    // única das três que usa massa magra em vez de estimar pelo peso total.
    const { recommended } = estimateEnergy({
      weightKg: 80,
      heightCm: 180,
      ageYears: 30,
      sex: 'male',
      bodyFatPct: 20,
      fatFreeMassKg: 64,
    });
    expect(recommended).toBe('cunningham');
  });

  it('sem massa magra, recomenda Mifflin-St Jeor', () => {
    const { recommended } = estimateEnergy({
      weightKg: 80,
      heightCm: 180,
      ageYears: 30,
      sex: 'male',
    });
    expect(recommended).toBe('mifflin');
  });

  it('cada resultado cita a publicação de onde veio', () => {
    const { results } = estimateEnergy({
      weightKg: 80,
      heightCm: 180,
      ageYears: 30,
      sex: 'male',
    });
    for (const resultado of results) {
      expect(resultado.reference.length).toBeGreaterThan(10);
    }
    expect(results.find((r) => r.formula === 'mifflin')!.reference).toContain('1990');
  });
});
