/**
 * Acessibilidade do app — as quatro chaves que o dono pediu, e a aritmética
 * que as torna seguras.
 *
 * Ele listou: **tamanho das letras, tamanho dos ícones, alto contraste e
 * destacar o foco** (o assistente por voz é de outro agente e não passa por
 * aqui). Sem React e sem React Native: a conta é a parte que dá para testar
 * (`acessibilidade.test.ts`), e ela é o motivo de este arquivo existir.
 *
 * ## A soma, resolvida em vez de ignorada
 *
 * O design recusou "texto maior no app" na Rodada 6, e o argumento estava
 * certo: multiplicar a escala do aparelho pela escala do app é SOMAR duas
 * ampliações, e quem já está em 200% chegaria a 260% — perdendo conteúdo
 * justamente por ter pedido para ler melhor. O dono pediu assim mesmo, então a
 * chave existe, mas não multiplica:
 *
 * > **O controle do app é um PISO da escala combinada, nunca um fator.**
 * > `combinada = min(TETO_COMBINADO, max(escalaDoSistema, escalaEscolhida))`
 *
 * O que isso dá, em casos reais:
 *
 * | Sistema | Escolha no app | Combinada | O que o app acrescenta |
 * |---|---|---|---|
 * | 1,0 | Grande (1,3) | 1,3 | +30% |
 * | 1,3 | Grande (1,3) | 1,3 | nada (já estava lá) |
 * | 2,0 | Grande (1,3) | 2,0 | nada |
 * | 1,0 | Sistema | 1,0 | nada |
 *
 * Ninguém jamais passa do teto combinado, e ninguém jamais ENCOLHE por mexer
 * aqui: quem já ampliou no aparelho não perde nada, e quem não sabia que a
 * configuração do Android existe ganha o controle à mão. Os tetos por papel de
 * texto (`tipografia.ts`) continuam valendo por cima disso — é o que impede o
 * número herói de virar uma tela inteira.
 *
 * ## O ícone entra na conta da barra
 *
 * Aumentar o ícone mexe na aritmética da pílula de navegação, que acabou de
 * ser consertada. Por isso o tamanho do ícone é um número com teto (32 px, de
 * 24) e `planoDaPilula` o recebe: o pior caso real — **ícone grande E letra
 * grande ao mesmo tempo** — é uma linha de teste em `pilula.test.ts`, e a
 * saída dele é a barra virar só-ícones em vez de transbordar.
 */

/** Escolha de tamanho de letra dentro do app. `'sistema'` não acrescenta nada. */
export type TamanhoDoTexto = 'sistema' | 'medio' | 'grande';

/** Escolha de tamanho de ícone. `'normal'` é o desenho original. */
export type TamanhoDoIcone = 'normal' | 'grande' | 'enorme';

/**
 * O piso de escala que cada escolha pede.
 *
 * 1,15 e 1,3 não são arbitrários: 1,3 é o ponto em que o app já empilha
 * leiaute (`ESCALA_QUE_EMPILHA`) e o teto do rótulo de moldura
 * (`tetoDeMoldura.aba`) — ou seja, é a maior ampliação que o leiaute inteiro
 * já sabe absorver hoje, com teste. Oferecer 1,6 no app seria oferecer um
 * tamanho que só a configuração do sistema sustenta, com os seus próprios
 * ajustes de leiaute.
 */
export const PISO_DE_ESCALA: Record<TamanhoDoTexto, number> = {
  sistema: 1,
  medio: 1.15,
  grande: 1.3,
};

/**
 * O teto da escala combinada.
 *
 * 2,0 é o que a HIG pede como mínimo ("give people the option to enlarge text
 * by at least 200 percent") e é até onde os tetos por papel de `tipografia.ts`
 * foram desenhados e testados. Acima disso o app não promete leiaute.
 */
export const TETO_COMBINADO = 2;

/** Tamanho do ícone de interface por escolha. O padrão do desenho é 24. */
export const TAMANHO_DO_ICONE: Record<TamanhoDoIcone, number> = {
  normal: 24,
  grande: 28,
  enorme: 32,
};

export type Acessibilidade = {
  texto: TamanhoDoTexto;
  icone: TamanhoDoIcone;
  /** Modo de verdade: outra paleta, não um enfeite. Ver `cores.ts`. */
  altoContraste: boolean;
  /** Contorno visível em tudo que recebe foco de teclado ou de switch. */
  destacarFoco: boolean;
};

export const ACESSIBILIDADE_PADRAO: Acessibilidade = {
  texto: 'sistema',
  icone: 'normal',
  altoContraste: false,
  destacarFoco: false,
};

/** A escala de fato em vigor, já com piso do app e teto combinado. */
export function escalaCombinada({
  escalaDoSistema,
  escolha,
}: {
  escalaDoSistema: number;
  escolha: TamanhoDoTexto;
}): number {
  const sistema = Number.isFinite(escalaDoSistema) && escalaDoSistema > 0 ? escalaDoSistema : 1;
  return Math.min(TETO_COMBINADO, Math.max(sistema, PISO_DE_ESCALA[escolha]));
}

/**
 * O fator que o app precisa APLICAR por cima do que o sistema já fez.
 *
 * O React Native já multiplica `fontSize` por `fontScale` sozinho (com o teto
 * por papel em `maxFontSizeMultiplier`). Então o app só acrescenta a diferença
 * que falta para chegar ao piso escolhido — e nunca menos que 1, porque
 * ENCOLHER o texto de quem ampliou no aparelho seria o oposto do pedido.
 */
export function fatorDoTextoDoApp({
  escalaDoSistema,
  escolha,
}: {
  escalaDoSistema: number;
  escolha: TamanhoDoTexto;
}): number {
  const sistema = Number.isFinite(escalaDoSistema) && escalaDoSistema > 0 ? escalaDoSistema : 1;
  return Math.max(1, escalaCombinada({ escalaDoSistema: sistema, escolha }) / sistema);
}

/** Nunca confiamos no que está em disco: valor estranho cai no padrão. */
export function saneiaAcessibilidade(cru: unknown): Acessibilidade {
  const valor = (cru ?? {}) as Partial<Acessibilidade>;
  return {
    texto: valor.texto && valor.texto in PISO_DE_ESCALA ? valor.texto : 'sistema',
    icone: valor.icone && valor.icone in TAMANHO_DO_ICONE ? valor.icone : 'normal',
    altoContraste: valor.altoContraste === true,
    destacarFoco: valor.destacarFoco === true,
  };
}
