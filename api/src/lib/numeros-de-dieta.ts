/**
 * Os números de caloria e de macro ESCRITOS DENTRO DO TEXTO, escondidos de
 * quem não deve vê-los.
 *
 * ===========================================================================
 * Por que este arquivo existe
 * ===========================================================================
 *
 * A chave `show_calories` é aplicada no servidor, campo a campo: com ela
 * desligada a API nem envia `kcal`, `proteinG` e companhia. Só que o número
 * não mora só nos campos. Ele também está escrito no CORPO de todo texto que
 * veio de um PDF ou do teclado da nutricionista:
 *
 *   notas da refeição   → "TOTAL DO DIA: 2450 kcal, 165 g de proteina."
 *   descrição do plano  → "Almoço de 820 kcal"
 *   substituições       → "pode trocar por 2 ovos (14 g de proteína)"
 *   texto do item cru   → "1 pão francês (50 g) — 140 kcal"
 *
 * Esconder os campos e devolver o texto inteiro entrega pela porta dos fundos
 * exatamente o número que a nutricionista decidiu não mostrar àquela pessoa —
 * e essa decisão costuma ter nome clínico: transtorno alimentar, contagem
 * obsessiva, ansiedade com número. O PRD §8 não deixa margem: "o paciente não
 * vê números de kcal/macros em nenhuma tela".
 *
 * ===========================================================================
 * O que sai, e o que FICA — que é a parte difícil
 * ===========================================================================
 *
 * Duas correções sobre a primeira versão desta regra, e as duas doem:
 *
 * **1. Cai o NÚMERO, não o parágrafo.** A primeira versão jogava fora o
 * parágrafo inteiro que citasse número. Num texto real de explicação, isso
 * apaga toda a justificativa do déficit — justamente o que a pessoa abre a
 * tela para ler — por causa de um "700 kcal" no meio dela. Aqui o número
 * vira `—` e a frase continua de pé: "CALCULADA A DIETA COM UM DEFICIT
 * CALORICO DE —".
 *
 * **2. Número SEM unidade também é número.** "Valor energético: 2450" passava
 * inteiro, porque a regra exigia `kcal` ou `g` colado. Quando há um RÓTULO de
 * energia ou de macro antes, o valor cai mesmo sem unidade nenhuma.
 *
 * **E as GRAMAS DE COMIDA ficam.** "60 gramas de cuscuz" é a porção que a
 * pessoa precisa para montar o prato: não é macro, e tirá-la quebraria o
 * plano em vez de proteger alguém. Por isso grama só cai quando está amarrada
 * a um nome de macronutriente ("165 g de proteína", "Proteínas: 165.0g"), e
 * caloria cai sempre — caloria de comida não serve para cozinhar.
 */

/** O que entra no lugar do número. */
const OCULTO = '—';

const ENERGIA = String.raw`kcal|kj|quilocalorias?|calorias?|cal`;
const MASSA = String.raw`gramas?|g|gr|mg`;

/** Nomes de macronutriente, como aparecem em plano e em explicação. */
const MACRO = String.raw`prote[ií]nas?|ptn|carboidratos?|carbo|cho|lip[ií]dios?|lip|gorduras?|fibras?|a[çc][uú]car(?:es)?|s[óo]dio|macros?|macronutrientes?`;

/** Rótulos que anunciam um valor energético, com ou sem unidade depois. */
const ROTULO_DE_ENERGIA = String.raw`valor\s+energ[a-zà-ÿ]*|energia|calorias?|kcal|vet|total\s+do\s+dia|d[eé]ficit\s+cal\w*|d[eé]ficit|super[áa]vit`;

/**
 * 1. Caloria com unidade: cai sempre, em qualquer contexto.
 *    "2450 kcal", "700KCAL", "180 calorias".
 */
const CALORIA_COM_UNIDADE = new RegExp(
  String.raw`\b\d+(?:[.,]\d+)?\s*(?:${ENERGIA})\b`,
  'gi',
);

/**
 * 2. Massa amarrada a um macro, nesta ordem: "165 g de proteina",
 *    "38,2 gramas de fibra alimentar".
 *
 * O vão entre o número e o nome do macro é curto DE PROPÓSITO (só espaço e
 * "de/da/do"). Solto, ele alcançava comida: em "50 g de cuscuz com
 * proteína", o "50 g" é a porção do cuscuz, e escondê-la tiraria do prato a
 * única informação que a pessoa usa na cozinha.
 */
const MASSA_ANTES_DO_MACRO = new RegExp(
  String.raw`\b\d+(?:[.,]\d+)?\s*(?:${MASSA})\b(\s*(?:de|da|do)?\s*)(${MACRO})\b`,
  'gi',
);

/**
 * 3. Rótulo antes do número: "Proteínas: 165.0g", "Valor energético: 2450",
 *    "Fibra alimentar: 38.2g", "TOTAL DO DIA 2450".
 *
 * O vão é só pontuação, espaço e um punhado de qualificadores ("alimentar",
 * "total", "do dia"). Aceitar qualquer coisa no meio fazia o rótulo alcançar
 * comida que vem depois dele: em "patê de atum rico em proteína ou 2 fatias
 * de pão", o "2" é o número de fatias, não um macro.
 */
const QUALIFICADOR = String.raw`total(?:is|ais)?|alimentar(?:es)?|do\s+dia|di[áa]ri[oa]s?|l[ií]quid[oa]s?|aproximadamente|aprox\.?|cerca\s+de|estimad[oa]s?`;
const VAO_DE_ROTULO = String.raw`[\s:=.\-–—]*(?:${QUALIFICADOR})?[\s:=.\-–—]*`;
const ROTULO_ANTES_DO_NUMERO = new RegExp(
  String.raw`\b(${ROTULO_DE_ENERGIA}|${MACRO})\b(${VAO_DE_ROTULO})\d+(?:[.,]\d+)?(?:\s*(?:${ENERGIA}|${MASSA})\b|\s*%)?`,
  'gi',
);

export interface TextoFiltrado {
  texto: string | null;
  /** Verdadeiro quando algum número foi trocado por `—`. */
  escondeu: boolean;
}

/**
 * Troca por `—` todo número de caloria e de macro escrito no texto.
 *
 * Devolve o texto inteiro — parágrafos, frases e porções de comida intactos —
 * e um aviso de que algo foi trocado, para a tela poder dizer isso em vez de
 * parecer defeito.
 */
export function esconderNumerosDeDieta(texto: string | null | undefined): TextoFiltrado {
  if (texto === null || texto === undefined || texto.length === 0) {
    return { texto: texto ?? null, escondeu: false };
  }

  let saida = texto.replace(CALORIA_COM_UNIDADE, OCULTO);
  saida = saida.replace(MASSA_ANTES_DO_MACRO, (_todo, vao: string, macro: string) =>
    `${OCULTO}${vao}${macro}`,
  );
  saida = saida.replace(ROTULO_ANTES_DO_NUMERO, (_todo, rotulo: string, vao: string) =>
    `${rotulo}${vao}${OCULTO}`,
  );

  // Dois `—` colados ("2450 kcal, 165 g de proteina" vira "—, — de
  // proteina") não precisam virar três: o excesso de travessão é ruído.
  saida = saida.replace(new RegExp(`${OCULTO}(?:\\s*${OCULTO})+`, 'g'), OCULTO);

  return { texto: saida, escondeu: saida !== texto };
}

/**
 * O mesmo filtro para um campo que pode não existir.
 *
 * Devolve `null` tal e qual — um campo vazio continua vazio, e não vira
 * travessão.
 */
export function esconderNumerosSeNecessario(
  texto: string | null | undefined,
  mostraNumeros: boolean,
): string | null {
  if (mostraNumeros) return texto ?? null;
  return esconderNumerosDeDieta(texto).texto;
}
