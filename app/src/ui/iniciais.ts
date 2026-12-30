/**
 * As duas decisões de texto do `Avatar`, sem React e sem React Native — por
 * isso têm teste (`iniciais.test.ts`).
 *
 * Separadas do componente porque são exatamente o que quebra em silêncio: nome
 * composto, nome único, partícula no meio, espaço a mais, nome vazio. Nenhuma
 * delas aparece em desenvolvimento, onde o paciente de teste se chama "Ana".
 */

/**
 * Os quatro pares de cor que o avatar pode usar.
 *
 * Nunca `alerta`: vermelho não identifica pessoa (The No-Blame Red Rule). Os
 * quatro estão na tabela de contraste medido de `docs/DESIGN.md` — o hash
 * escolhe entre eles, nunca inventa um quinto.
 */
export const TINTAS = ['principal', 'acento', 'aviso', 'neutro'] as const;
export type Tinta = (typeof TINTAS)[number];

/**
 * A mesma pessoa recebe sempre a mesma cor, em qualquer tela e em qualquer
 * sessão — é isso que faz as iniciais servirem para reconhecer.
 *
 * Soma de pontos de código, e não `hashCode` de Java: nomes brasileiros têm
 * acento, e `charCodeAt` em par substituto quebraria a soma em dois.
 */
export function tintaDoNome(nome: string): Tinta {
  let soma = 0;
  for (const letra of nome.trim().toLocaleLowerCase('pt-BR')) {
    soma += letra.codePointAt(0) ?? 0;
  }
  return TINTAS[soma % TINTAS.length] ?? 'principal';
}

const PARTICULAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);

/**
 * Até duas letras: a primeira do primeiro nome e a primeira do último.
 *
 * Partículas ("de", "da", "dos") não contam — "Ana de Souza" é "AS", não "AD".
 * Nome único devolve uma letra só, e nunca duas da mesma palavra: "AN" para
 * "Ana" sugeriria um sobrenome que a pessoa não deu.
 */
export function iniciaisDoNome(nome: string): string {
  const partes = nome
    .trim()
    .split(/\s+/)
    .filter((parte) => parte.length > 0 && !PARTICULAS.has(parte.toLocaleLowerCase('pt-BR')));

  if (partes.length === 0) return '';
  const primeira = partes[0]?.[0] ?? '';
  const ultima = partes.length > 1 ? (partes[partes.length - 1]?.[0] ?? '') : '';
  return (primeira + ultima).toLocaleUpperCase('pt-BR');
}
