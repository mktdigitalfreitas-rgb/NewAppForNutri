/**
 * i18n do app (PRD §2.1: "textos da interface em arquivo de i18n, começando só
 * com pt-BR, nunca espalhados no código").
 *
 * Por que escrito à mão e não `i18next`: a necessidade de hoje é um catálogo,
 * uma busca com interpolação, plural e tipagem que impeça chave inventada —
 * as 70 linhas abaixo. Uma biblioteca traria detecção de idioma, regra de
 * plural por língua e carregamento sob demanda, que só valem quando houver um
 * segundo idioma; aí sim vale o pedido de dependência (BOARD §6).
 *
 * Pronto para o segundo idioma:
 * - `IDIOMAS`: registrar `'es-ES': esES` e nenhuma tela muda;
 * - `Catalogo`: um idioma novo que esqueça uma chave não compila;
 * - `definirIdioma()`: a troca num lugar só.
 *
 * Ainda falta (registrado no BOARD):
 * - detectar o idioma do aparelho (pede `expo-localization`);
 * - `tn` usa a regra de plural do português (1 / resto); línguas com mais
 *   formas precisarão de `Intl.PluralRules`;
 * - os nomes de mês e dia da semana, hoje em `src/formato.ts`.
 */
import { ptBR } from './pt-BR';

type Plural = { readonly um: string; readonly outros: string };

/** Todo caminho de chave de texto simples: 'entrar.titulo' e nenhum outro. */
type Caminhos<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${Caminhos<T[K]>}`;
}[keyof T & string];

/** Todo caminho de grupo `{ um, outros }`, que é o que `tn` aceita. */
type CaminhosPlurais<T> = {
  [K in keyof T & string]: T[K] extends string
    ? never
    : T[K] extends Plural
      ? K
      : `${K}.${CaminhosPlurais<T[K]>}`;
}[keyof T & string];

export type Chave = Caminhos<typeof ptBR>;
export type ChavePlural = CaminhosPlurais<typeof ptBR>;

/** Um idioma novo tem exatamente as mesmas chaves do pt-BR. */
export type Catalogo = typeof ptBR;

export const IDIOMAS: Record<string, Catalogo> = { 'pt-BR': ptBR };
export type Idioma = keyof typeof IDIOMAS;

export const IDIOMA_PADRAO = 'pt-BR';

let atual: Idioma = IDIOMA_PADRAO;

export const idioma = (): Idioma => atual;

export function definirIdioma(novo: Idioma): void {
  atual = novo in IDIOMAS ? novo : IDIOMA_PADRAO;
}

function buscar(catalogo: unknown, chave: string): unknown {
  let no: unknown = catalogo;
  for (const parte of chave.split('.')) {
    if (typeof no !== 'object' || no === null) return undefined;
    no = (no as Record<string, unknown>)[parte];
  }
  return no;
}

function interpolar(texto: string, variaveis?: Record<string, string | number>): string {
  if (!variaveis) return texto;
  return texto.replace(/\{(\w+)\}/g, (inteiro, nome: string) =>
    nome in variaveis ? String(variaveis[nome]) : inteiro,
  );
}

/**
 * O texto da chave, com `{variavel}` trocada pelos valores informados.
 *
 * Chave ausente devolve a própria chave em vez de quebrar a tela: num idioma
 * incompleto é melhor o usuário ver `hoje.titulo` do que uma tela em branco, e
 * a chave crua salta aos olhos na revisão.
 */
export function t(chave: Chave, variaveis?: Record<string, string | number>): string {
  const achado = buscar(IDIOMAS[atual], chave) ?? buscar(ptBR, chave);
  return interpolar(typeof achado === 'string' ? achado : chave, variaveis);
}

/**
 * O texto que varia com a quantidade. `n` já entra como `{n}`.
 *
 * `tn('pacientes.semResposta', 1)` → "1 paciente com mensagem sem resposta."
 */
export function tn(
  chave: ChavePlural,
  n: number,
  variaveis?: Record<string, string | number>,
): string {
  const grupo = (buscar(IDIOMAS[atual], chave) ?? buscar(ptBR, chave)) as Plural | undefined;
  const forma = n === 1 ? grupo?.um : grupo?.outros;
  return interpolar(forma ?? chave, { n, ...variaveis });
}
