/**
 * Normalização de texto para a busca de alimentos.
 *
 * A busca precisa ser tolerante ao jeito que as pessoas escrevem: sem acento,
 * no plural, com as palavras em outra ordem, com vírgula no meio ("Arroz,
 * tipo 1, cozido"). Tudo aqui serve a isso.
 */

/** Minúsculas, sem acento, sem pontuação, espaços colapsados. */
export function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Singular aproximado do português. Não é um lematizador: resolve os casos
 * que aparecem em nome de alimento ("feijões" → "feijao", "pasteis" →
 * "pastel", "ovos" → "ovo") e deixa o resto em paz.
 */
export function singularize(word: string): string {
  if (word.length <= 3) return word;
  if (word.endsWith('oes') || word.endsWith('aes')) return `${word.slice(0, -3)}ao`;
  if (word.endsWith('ais')) return `${word.slice(0, -3)}al`;
  if (word.endsWith('eis')) return `${word.slice(0, -3)}el`;
  if (word.endsWith('ois')) return `${word.slice(0, -3)}ol`;
  if (word.endsWith('uis')) return `${word.slice(0, -3)}ul`;
  if (word.endsWith('ns')) return `${word.slice(0, -2)}m`;
  if (word.endsWith('res') || word.endsWith('zes') || word.endsWith('ses')) {
    return word.slice(0, -2);
  }
  if (word.endsWith('s')) return word.slice(0, -1);
  return word;
}

/** Palavras que não ajudam a distinguir um alimento de outro. */
const STOPWORDS = new Set([
  'de', 'da', 'do', 'das', 'dos', 'e', 'com', 'sem', 'a', 'o', 'as', 'os', 'em',
  'no', 'na', 'nos', 'nas', 'um', 'uma', 'ao', 'tipo',
]);

/** Palavras significativas, normalizadas e no singular. */
export function tokenize(value: string): string[] {
  return normalize(value)
    .split(' ')
    .filter((word) => word.length > 0 && !STOPWORDS.has(word))
    .map(singularize);
}

/**
 * Semelhança entre dois textos, de 0 a 1.
 *
 * É um Jaccard ponderado sobre as palavras, com um bônus quando a consulta é
 * um prefixo do nome. A ordem das palavras não conta, de propósito: "frango
 * grelhado" e "grelhado frango" devem casar igual.
 */
export function similarity(query: string, candidate: string): number {
  const queryTokens = tokenize(query);
  const candidateTokens = tokenize(candidate);
  if (queryTokens.length === 0 || candidateTokens.length === 0) return 0;

  const candidateSet = new Set(candidateTokens);
  let matched = 0;
  for (const token of new Set(queryTokens)) {
    if (candidateSet.has(token)) {
      matched += 1;
      continue;
    }
    // Casamento parcial: "integral" casa com "integrais" já singularizado,
    // mas "arroz" também deve casar com "arrozina" por prefixo longo.
    for (const other of candidateSet) {
      if (token.length >= 4 && (other.startsWith(token) || token.startsWith(other))) {
        matched += 0.6;
        break;
      }
    }
  }

  const union = new Set([...queryTokens, ...candidateTokens]).size;
  const jaccard = matched / union;
  // Recompensa quem cobre a consulta inteira, para "arroz" não perder de um
  // nome enorme que por acaso contém "arroz" entre dez outras palavras.
  const coverage = matched / new Set(queryTokens).size;
  return Math.min(1, jaccard * 0.45 + coverage * 0.55);
}
