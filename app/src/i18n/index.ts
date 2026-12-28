/**
 * i18n do app (PRD §2.1).
 *
 * Por que escrito à mão e não `i18next`: a necessidade de hoje é um catálogo
 * único, uma função de busca e interpolação, e tipagem que impeça chave
 * inventada. São 40 linhas. Uma biblioteca traria detecção de idioma, plural
 * por língua e carregamento sob demanda — úteis quando houver um segundo
 * idioma, e só aí vale o pedido de dependência (BOARD §6).
 *
 * O que já está pronto para o segundo idioma:
 * - `IDIOMAS`: basta registrar `'es-ES': esES` e o resto do app não muda;
 * - `definirIdioma()`/`idioma()`: a troca em um lugar só;
 * - o tipo `Chave`: um catálogo novo que esqueça uma chave não compila.
 *
 * O que FALTA para o segundo idioma, e está registrado no BOARD:
 * - detectar o idioma do aparelho (precisa de `expo-localization`);
 * - plural ('1 refeição' / '2 refeições');
 * - os nomes de mês e de dia da semana, hoje em `src/formato.ts`.
 */
import { ptBR } from './pt-BR';

/** Todo caminho de chave do catálogo: 'entrada.entrar.titulo' e nenhum outro. */
type Caminhos<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${Caminhos<T[K]>}`;
}[keyof T & string];

export type Chave = Caminhos<typeof ptBR>;

/** Um catálogo de idioma tem exatamente as mesmas chaves do pt-BR. */
export type Catalogo = { [C in Chave]: string };

export const IDIOMAS = { 'pt-BR': ptBR } as const;
export type Idioma = keyof typeof IDIOMAS;

export const IDIOMA_PADRAO: Idioma = 'pt-BR';

let idiomaAtual: Idioma = IDIOMA_PADRAO;

export const idioma = (): Idioma => idiomaAtual;

export function definirIdioma(novo: Idioma): void {
  idiomaAtual = novo;
}

function buscar(catalogo: unknown, chave: string): string | undefined {
  let no: unknown = catalogo;
  for (const parte of chave.split('.')) {
    if (typeof no !== 'object' || no === null) return undefined;
    no = (no as Record<string, unknown>)[parte];
  }
  return typeof no === 'string' ? no : undefined;
}

/**
 * O texto da chave, com `{variavel}` trocada pelos valores informados.
 *
 * Chave ausente devolve a própria chave em vez de quebrar a tela: numa língua
 * incompleta é melhor o usuário ver `paciente.hoje.titulo` do que um app em
 * branco, e a chave crua aparece no teste e na revisão.
 */
export function t(chave: Chave, variaveis?: Record<string, string | number>): string {
  const texto = buscar(IDIOMAS[idiomaAtual], chave) ?? buscar(ptBR, chave) ?? chave;
  if (!variaveis) return texto;
  return texto.replace(/\{(\w+)\}/g, (inteiro, nome: string) =>
    nome in variaveis ? String(variaveis[nome]) : inteiro,
  );
}
