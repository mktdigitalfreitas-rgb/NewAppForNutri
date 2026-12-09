import { config } from '../config.js';
import type { ActivityLevel, Sex } from '../data/types.js';

/**
 * Calculadora de gasto energético.
 *
 * Três decisões que governam este arquivo:
 *
 *  1. Cada fórmula traz a PUBLICAÇÃO de onde vieram os coeficientes, acima da
 *     função. Quem for conferir não precisa confiar em mim.
 *  2. O resultado nunca é apresentado como prescrição. A API devolve a
 *     estimativa e o nutricionista decide — é ele quem assina.
 *  3. Fórmula cujos coeficientes eu NÃO consegui conferir contra a
 *     publicação original fica desativada por padrão, atrás de
 *     ENERGY_ALLOW_UNVERIFIED. Errar uma tabela de BMR muda a prescrição de
 *     um paciente real; "provavelmente certo" não serve.
 */

export type EnergyFormula = 'mifflin' | 'harris_benedict' | 'cunningham' | 'schofield';

export interface EnergyInput {
  weightKg: number;
  heightCm?: number | null;
  ageYears?: number | null;
  sex?: Sex | null;
  activityLevel?: ActivityLevel | null;
  /** Massa livre de gordura, em kg. Só a Cunningham usa. */
  fatFreeMassKg?: number | null;
  /** Percentual de gordura, de 0 a 100 — alternativa para obter a massa magra. */
  bodyFatPct?: number | null;
}

/**
 * Fatores de atividade física, aplicados sobre a taxa metabólica basal para
 * chegar ao gasto total. São os multiplicadores de uso corrente na prática
 * clínica, descritos junto das equações de predição.
 */
export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  sedentary: 'Sedentário (pouco ou nenhum exercício)',
  light: 'Leve (exercício 1 a 3 dias por semana)',
  moderate: 'Moderado (exercício 3 a 5 dias por semana)',
  active: 'Ativo (exercício 6 a 7 dias por semana)',
  very_active: 'Muito ativo (trabalho físico ou treino intenso diário)',
};

/**
 * Mifflin-St Jeor.
 *
 * Mifflin MD, St Jeor ST, Hill LA, Scott BJ, Daugherty SA, Koh YO.
 * "A new predictive equation for resting energy expenditure in healthy
 * individuals." Am J Clin Nutr. 1990;51(2):241-247.
 *
 *   homens:    TMB = 10·peso + 6,25·altura − 5·idade + 5
 *   mulheres:  TMB = 10·peso + 6,25·altura − 5·idade − 161
 *
 * É a de erro médio menor em adultos saudáveis, e por isso o padrão aqui.
 */
export function mifflinStJeor(
  weightKg: number,
  heightCm: number,
  ageYears: number,
  sex: Sex,
): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * ageYears;
  return sex === 'male' ? base + 5 : base - 161;
}

/**
 * Harris-Benedict revisada por Roza e Shizgal.
 *
 * Roza AM, Shizgal HM. "The Harris Benedict equation reevaluated: resting
 * energy requirements and the body cell mass." Am J Clin Nutr.
 * 1984;40(1):168-182.
 *
 *   homens:    TMB = 88,362 + 13,397·peso + 4,799·altura − 5,677·idade
 *   mulheres:  TMB = 447,593 +  9,247·peso + 3,098·altura − 4,330·idade
 *
 * É a revisão de 1984, não a tabela original de 1919 — que superestima.
 */
export function harrisBenedict(
  weightKg: number,
  heightCm: number,
  ageYears: number,
  sex: Sex,
): number {
  return sex === 'male'
    ? 88.362 + 13.397 * weightKg + 4.799 * heightCm - 5.677 * ageYears
    : 447.593 + 9.247 * weightKg + 3.098 * heightCm - 4.33 * ageYears;
}

/**
 * Cunningham.
 *
 * Cunningham JJ. "A reanalysis of the factors influencing basal metabolic
 * rate in normal adults." Am J Clin Nutr. 1980;33(11):2372-2374.
 *
 *   TMR = 500 + 22·massa livre de gordura (kg)
 *
 * Não usa sexo nem idade: a massa magra já carrega essa informação. É a
 * preferida quando há medida de composição corporal — e inútil sem ela.
 */
export function cunningham(fatFreeMassKg: number): number {
  return 500 + 22 * fatFreeMassKg;
}

/**
 * Schofield / FAO-OMS-UNU — DESATIVADA.
 *
 * Os coeficientes variam entre publicações que reproduzem a tabela, e eu
 * encontrei DOIS conjuntos divergentes sem conseguir decidir qual
 * corresponde ao relatório original (FAO/WHO/UNU, 1985). Como um
 * coeficiente errado aqui muda a prescrição de um paciente de verdade,
 * a fórmula fica fora até alguém conferir a tabela publicada.
 *
 * Para habilitar depois de conferir: ENERGY_ALLOW_UNVERIFIED=true, e
 * preencher data/energy/schofield-fao-1985.json.
 */
export function schofieldEnabled(): boolean {
  return config.energy.allowUnverifiedFormulas;
}

/** Massa livre de gordura a partir do peso e do percentual de gordura. */
export function fatFreeMass(weightKg: number, bodyFatPct: number): number {
  return Math.round(weightKg * (1 - bodyFatPct / 100) * 10) / 10;
}

export interface FormulaResult {
  formula: EnergyFormula;
  label: string;
  /** Taxa metabólica basal (ou de repouso), em kcal/dia. */
  bmr: number;
  /** Gasto energético total: TMB × fator de atividade. */
  tdee: number | null;
  /** O que ainda falta para esta fórmula poder ser calculada. */
  missing: string[];
  /** Por que esta fórmula não está disponível, quando for o caso. */
  unavailable?: string;
  reference: string;
}

const LABELS: Record<EnergyFormula, string> = {
  mifflin: 'Mifflin-St Jeor',
  harris_benedict: 'Harris-Benedict (revisada)',
  cunningham: 'Cunningham',
  schofield: 'Schofield (FAO/OMS/UNU)',
};

const REFERENCES: Record<EnergyFormula, string> = {
  mifflin: 'Mifflin MD et al. Am J Clin Nutr. 1990;51(2):241-247.',
  harris_benedict: 'Roza AM, Shizgal HM. Am J Clin Nutr. 1984;40(1):168-182.',
  cunningham: 'Cunningham JJ. Am J Clin Nutr. 1980;33(11):2372-2374.',
  schofield: 'FAO/WHO/UNU. Energy and protein requirements. 1985.',
};

/** Faixas que recusam um dado obviamente errado antes de calcular. */
function validate(input: EnergyInput): string[] {
  const problems: string[] = [];
  if (!(input.weightKg > 20 && input.weightKg < 400)) {
    problems.push('peso entre 20 e 400 kg');
  }
  if (input.heightCm !== null && input.heightCm !== undefined) {
    if (!(input.heightCm > 100 && input.heightCm < 250)) problems.push('altura entre 100 e 250 cm');
  }
  if (input.ageYears !== null && input.ageYears !== undefined) {
    if (!(input.ageYears >= 0 && input.ageYears < 120)) problems.push('idade abaixo de 120 anos');
  }
  if (input.bodyFatPct !== null && input.bodyFatPct !== undefined) {
    if (!(input.bodyFatPct > 2 && input.bodyFatPct < 70)) {
      problems.push('percentual de gordura entre 2 e 70');
    }
  }
  return problems;
}

/**
 * Calcula todas as fórmulas que os dados disponíveis permitem, e diz o que
 * falta para as outras. A tela mostra a lista inteira: o profissional vê o
 * que daria para calcular se medisse mais uma coisa.
 */
export function estimateEnergy(input: EnergyInput): {
  results: FormulaResult[];
  recommended: EnergyFormula | null;
  activityFactor: number | null;
  invalid: string[];
} {
  const invalid = validate(input);
  const factor = input.activityLevel ? ACTIVITY_FACTORS[input.activityLevel] : null;
  const round = (value: number): number => Math.round(value);
  const withTdee = (bmr: number): { bmr: number; tdee: number | null } => ({
    bmr: round(bmr),
    tdee: factor === null ? null : round(bmr * factor),
  });

  const results: FormulaResult[] = [];

  const needsHeightAgeSex: string[] = [];
  if (!input.heightCm) needsHeightAgeSex.push('altura');
  if (input.ageYears === null || input.ageYears === undefined) needsHeightAgeSex.push('idade');
  if (!input.sex) needsHeightAgeSex.push('sexo');

  for (const formula of ['mifflin', 'harris_benedict'] as const) {
    if (needsHeightAgeSex.length > 0 || invalid.length > 0) {
      results.push({
        formula,
        label: LABELS[formula],
        bmr: 0,
        tdee: null,
        missing: needsHeightAgeSex,
        reference: REFERENCES[formula],
      });
      continue;
    }
    const bmr =
      formula === 'mifflin'
        ? mifflinStJeor(input.weightKg, input.heightCm!, input.ageYears!, input.sex!)
        : harrisBenedict(input.weightKg, input.heightCm!, input.ageYears!, input.sex!);
    results.push({
      formula,
      label: LABELS[formula],
      ...withTdee(bmr),
      missing: [],
      reference: REFERENCES[formula],
    });
  }

  const ffm =
    input.fatFreeMassKg ??
    (input.bodyFatPct ? fatFreeMass(input.weightKg, input.bodyFatPct) : null);
  if (ffm !== null && invalid.length === 0) {
    results.push({
      formula: 'cunningham',
      label: LABELS.cunningham,
      ...withTdee(cunningham(ffm)),
      missing: [],
      reference: REFERENCES.cunningham,
    });
  } else {
    results.push({
      formula: 'cunningham',
      label: LABELS.cunningham,
      bmr: 0,
      tdee: null,
      missing: ['massa livre de gordura (ou percentual de gordura)'],
      reference: REFERENCES.cunningham,
    });
  }

  if (!schofieldEnabled()) {
    results.push({
      formula: 'schofield',
      label: LABELS.schofield,
      bmr: 0,
      tdee: null,
      missing: [],
      unavailable:
        'Desativada: os coeficientes desta tabela não foram conferidos contra a publicação ' +
        'original. Veja data/energy/schofield-fao-1985.json.',
      reference: REFERENCES.schofield,
    });
  }

  // A recomendada é a Cunningham quando há composição corporal medida, senão
  // a Mifflin-St Jeor — nessa ordem, e só entre as que deram para calcular.
  const usable = results.filter((result) => result.bmr > 0);
  const recommended =
    usable.find((result) => result.formula === 'cunningham')?.formula ??
    usable.find((result) => result.formula === 'mifflin')?.formula ??
    usable[0]?.formula ??
    null;

  return { results, recommended, activityFactor: factor, invalid };
}
