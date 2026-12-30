/**
 * Tipografia.
 *
 * Pilha do sistema: San Francisco (iOS), Roboto (Android), `system-ui` (web).
 * Nenhum token declara `fontFamily`, e é por isso que **o app não embarca fonte
 * de texto nenhuma** — a única no pacote é a dos ícones (Ionicons). O "Sobre
 * nós" chegou a afirmar que o app usa Inter, com MIT e OFL, o que era falso nos
 * três pontos: a fonte não está carregada, não está no pacote e a licença citada
 * não se aplica a nada. Texto corrigido em `i18n/pt-BR.ts`. Se um dia uma fonte
 * entrar, ela entra aqui — e o "Sobre nós" muda junto, no mesmo commit.
 * (`@expo-google-fonts/inter` está declarada no `package.json` e não é usada por
 * ninguém: pedido de remoção no BOARD, porque o designer não mexe em dependência.)
 *
 * Nenhum token tem `height`: fonte ampliada do sistema precisa crescer.
 */

/** Alinha os dígitos: sem isso um número que muda de valor "dança" na tela. */
const tabular = { fontVariant: ['tabular-nums' as const] };

export const fonte = {
  /** Número herói da tela (calorias do dia, peso). */
  heroi: { fontSize: 56, fontWeight: '700' as const, letterSpacing: -1.6, ...tabular },
  /** Número de cartão. */
  numeroGrande: { fontSize: 40, fontWeight: '700' as const, letterSpacing: -1.0, ...tabular },
  /** Número em linha. Mantido do tema anterior. */
  numero: { fontSize: 30, fontWeight: '700' as const, letterSpacing: -0.4, ...tabular },
  titulo: { fontSize: 28, fontWeight: '700' as const, letterSpacing: -0.6 },
  secao: { fontSize: 19, fontWeight: '700' as const, letterSpacing: -0.2 },
  corpo: { fontSize: 16, fontWeight: '400' as const },
  corpoForte: { fontSize: 16, fontWeight: '600' as const },
  legenda: { fontSize: 13, fontWeight: '400' as const },
  /**
   * Sobretítulo curto, em caixa alta. Até 3 palavras: além disso a
   * legibilidade cai e o texto vira grito.
   */
  micro: { fontSize: 11, fontWeight: '600' as const, letterSpacing: 0.6 },
};

export type NomeDeFonte = keyof typeof fonte;

/**
 * Até onde cada papel de texto pode crescer — Rodada 6.
 *
 * **O problema.** Os tamanhos acima são fixos e todos cresciam igual com a
 * ampliação de fonte do sistema. A 200% o número herói vira 112 px e o título
 * 56: a hierarquia entre eles continua existindo no papel, mas o herói sozinho
 * ocupa a tela inteira e empurra para fora justamente o texto que a pessoa
 * ampliou a fonte para ler. Isto não é hipótese: 56 × 2 não cabe em 320 px de
 * largura sem quebrar em duas linhas.
 *
 * **As duas frases da fonte primária** (HIG, *Typography*, lidas em
 * `developer.apple.com` nesta rodada):
 *
 *  - "Be sure to maintain the relative hierarchy and visual distinction of text
 *    elements when people adjust text sizes."
 *  - "Not all content is equally important. When someone chooses a larger text
 *    size, they typically want to make the content they care about easier to
 *    read; they don't always want to increase the size of every word on the
 *    screen. For example, when people increase text size to read the content in
 *    a tabbed window, they don't expect the tab titles to increase in size."
 *
 * E a HIG de *Accessibility*: "Ideally, give people the option to enlarge text
 * by at least 200 percent". Por isso **o corpo, a legenda e o texto forte vão
 * até 2.0** — é neles que mora o conteúdo. O que amplia menos é número grande
 * (que já é enorme em repouso e é lido de relance, não lido-lido), rótulo de
 * aba e sobretítulo.
 *
 * **A regra que isto obedece, e que o teste prova:** a ordem de tamanho dos
 * papéis no teto é a mesma da ordem em repouso. Um teto baixo demais no herói
 * faria o corpo ampliado ultrapassá-lo, e aí a hierarquia inverteria — que é
 * exatamente o defeito contra o qual a HIG avisa. Ver `tipografia.test.ts`.
 *
 * **O que isto NÃO é:** uma chave de "texto maior" dentro do app. Multiplicar a
 * escala do aparelho pela escala do app é somar duas ampliações, e é assim que
 * se quebra leiaute.
 *
 * **Isto mudou na Rodada 9 e este parágrafo ficou para trás.** O app passou a
 * ter sim uma chave de tamanho de letra, na Acessibilidade, e ela não
 * multiplica: usa `min(2,0; max(aparelho, escolha))` — o MAIOR dos dois, com
 * teto no dobro (`acessibilidade.ts`, com teste). Os tetos por papel abaixo
 * continuam valendo e valem para os dois caminhos de ampliação, que é o que faz
 * os dois pararem no mesmo lugar.
 */
export const tetoDeAmpliacao: Record<NomeDeFonte, number> = {
  /** 56 → 78 px. Acima disso o número sozinho ocupa a tela. */
  heroi: 1.4,
  /** 40 → 60 px. */
  numeroGrande: 1.5,
  /** 30 → 51 px. */
  numero: 1.7,
  /** 28 → 50 px. */
  titulo: 1.8,
  /** 19 → 36 px. */
  secao: 1.9,
  /** Conteúdo: a HIG pede 200%, e aqui é onde o conteúdo mora. */
  corpo: 2,
  corpoForte: 2,
  legenda: 2,
  /** 11 → 19 px. Caixa alta ampliada vira grito, e nunca carrega conteúdo. */
  micro: 1.7,
};

/**
 * Teto para papéis que não são de conteúdo e vivem em caixa de tamanho fixo.
 *
 * Rótulo de aba é o exemplo que a própria HIG dá ("they don't expect the tab
 * titles to increase in size"); alça e inicial de dia na faixa de aderência
 * seguem a mesma lógica. São números soltos no código até esta rodada —
 * `maxFontSizeMultiplier={1.3}` escrito à mão em quatro arquivos —, e agora
 * têm nome.
 */
export const tetoDeMoldura = {
  /** Rótulo da barra de abas: a caixa tem altura fixa. */
  aba: 1.3,
  /** Inicial do dia na faixa de aderência: cabe em 14 colunas. */
  faixa: 1.4,
  /** Título e conteúdo de folha: é conteúdo, mas a folha tem teto de altura. */
  folha: 1.8,
} as const;

/**
 * O teto do papel. É o que `Txt` passa para `maxFontSizeMultiplier`, e por isso
 * vale nas 31 telas sem que nenhuma precise ser editada.
 */
export function tetoDeFonte(tipo: NomeDeFonte): number {
  return tetoDeAmpliacao[tipo];
}

/**
 * A partir de que escala de fonte o leiaute deve **empilhar** em vez de pôr
 * lado a lado.
 *
 * HIG, *Typography*: "When font size increases in a horizontally constrained
 * context, inline items (like glyphs and timestamps) and container boundaries
 * can crowd text and cause truncation or overlapping. To improve readability,
 * consider using a stacked layout where text appears above secondary items."
 *
 * 1.3 é onde a linha de refeição ("Arroz com feijão" + "420 kcal" + horário)
 * começa a truncar o nome num celular de 360 px. Abaixo disso, empilhar só
 * desperdiçaria largura.
 */
export const ESCALA_QUE_EMPILHA = 1.3;

/** `true` quando o texto do aparelho está grande o bastante para empilhar. */
export function deveEmpilhar(escalaDaFonte: number): boolean {
  return escalaDaFonte >= ESCALA_QUE_EMPILHA;
}
