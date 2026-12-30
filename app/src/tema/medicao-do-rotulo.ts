/**
 * A VIDA da medição do rótulo de aba: quando ela vale, quando ela morre.
 *
 * **Por que este arquivo existe, e é a parte que importa.** A Rodada 9
 * consertou a catraca do rótulo de aba e provou o conserto com 73 casos em
 * `pilula.test.ts`. O conserto estava certo e os casos estavam certos — e a
 * catraca voltou mesmo assim, publicada, no aparelho das pessoas. O fiscal a
 * reproduziu nos dois papéis:
 *
 * ```
 * nutricionista, 320 px, aba Ferramentas (rótulo 85 px, maxWidth 85 px)
 * → engrenagem → Acessibilidade → "Muito maior" (só a letra)
 * → tocar Ferramentas na própria barra, SEM recarregar:
 *       fs=18px  maxWidth=85px  texto=85  CORTADO (110/85)
 * → depois de recarregar: maxWidth=110px, texto 109,8, inteiro
 * ```
 *
 * Havia espaço de sobra. O defeito **nunca morou na aritmética**: morou no
 * `useState` do componente. A medição de 85 px foi feita com a letra a 14 px;
 * quando a letra foi para 18 px pela chave do app, o efeito que zerava a
 * medição não acordou — a escala não estava nas suas dependências, e não
 * entrava pela porta de trás porque `espacoParaORotulo` não depende da escala.
 * O teto velho continuou valendo como `maxWidth`, o texto cortou DENTRO dele, e
 * o `onLayout` reportou de volta o mesmo 85 — a guarda `medida !== largura`
 * nunca mais disparou. Uma catraca travada por um dado obsoleto, não por uma
 * conta errada.
 *
 * **A lição, e o motivo de ser uma função pura.** Os testes da aritmética não
 * podiam pegar isto, porque a aritmética estava certa: o defeito era FIAÇÃO —
 * um valor guardado que ninguém invalidava. Então a fiação saiu do componente e
 * virou isto aqui, que é testável sem montar árvore de componente nenhuma.
 *
 * Por que não trazer `@testing-library/react-native` em vez disto, que foi a
 * outra opção posta na mesa: ela **não é declarada pelo SDK 58**
 * (`expo/bundledNativeModules.json` lista só `jest-expo ~58.0.16`; não há
 * entrada de `@testing-library/*` nem de `react-test-renderer` — conferido, não
 * chutado), e os testes deste app rodam em **vitest**, ambiente `node`, com
 * `include: ['src/**\/*.test.ts']`. Trazê-la custaria o par
 * `@testing-library/react-native` + `react-test-renderer`, um preset de
 * transformação para `.tsx` e um segundo runner ou uma ponte jest→vitest: três
 * peças novas na raiz do projeto, nenhuma delas versionada pelo Expo, para
 * cobrir um defeito que uma função de nove linhas expõe por inteiro. Se um dia
 * o que quebrar for gesto, foco ou ordem de montagem — coisas que só existem na
 * árvore —, o pedido se justifica e vai ao BOARD. Hoje não é o caso.
 *
 * **A invariante que este módulo sustenta:** a medição guardada só continua
 * valendo enquanto TODO insumo que muda a largura do texto continuar o mesmo.
 * Essa lista está num lugar só (`chaveDaMedicao`) e tem um teste que falha
 * quando qualquer um dos insumos deixa de entrar nela — que é o teste que
 * faltava.
 */

import { larguraDoRotuloNaCaixa } from './pilula';

/**
 * Os pixels que o texto REALMENTE tem na tela.
 *
 * Duas ampliações chegam ao mesmo `<Text>` por caminhos diferentes e só uma
 * delas passa pelo nosso código:
 *
 *  - a do **app** (a chave da Acessibilidade) já vem embutida em
 *    `tamanhoPedido`, porque `useFonteEscalada` a aplicou;
 *  - a do **aparelho** (`fontScale`) é aplicada pelo React Native DEPOIS, em
 *    cima do que pedimos, e limitada por `maxFontSizeMultiplier` — que no
 *    rótulo de aba é `tetoDeMoldura.aba`.
 *
 * Quem quer saber "o texto mudou de tamanho?" precisa do produto das duas.
 * Esta função é esse produto, e existe separada para ter teste: foi a sua
 * ausência que deixou a chave da medição cega para metade do mundo.
 */
export function tamanhoDesenhadoDoRotulo({
  tamanhoPedido,
  escalaDoAparelho,
  teto,
}: {
  /** O `fontSize` que o componente passa ao `<Text>`. */
  tamanhoPedido: number;
  /** `fontScale` da janela. Valor estranho vale 1. */
  escalaDoAparelho: number;
  /** O mesmo número que vai em `maxFontSizeMultiplier`. */
  teto: number;
}): number {
  const base = Number.isFinite(tamanhoPedido) && tamanhoPedido > 0 ? tamanhoPedido : 0;
  const aparelho =
    Number.isFinite(escalaDoAparelho) && escalaDoAparelho > 0 ? escalaDoAparelho : 1;
  const limite = Number.isFinite(teto) && teto > 0 ? teto : 1;
  return base * Math.min(aparelho, limite);
}

/**
 * Os insumos que mudam a largura que o rótulo OCUPA.
 *
 * Cada campo está aqui porque mexe no texto desenhado ou na caixa que o
 * comporta.
 *
 * **`tamanhoDaFonte` é o tamanho DESENHADO, e essa palavra custou uma
 * republicação.** Na Rodada 10 este campo guardava o `fontSize` que o app
 * pedia — `round(14 × fatorDoTextoDoApp)` —, e o comentário aqui afirmava, em
 * voz de quem sabe, que era "o `fontSize` em pixels de fato aplicado ao
 * texto". Não era: o `<Text>` multiplica o `fontSize` pedido pelo `fontScale`
 * do APARELHO, limitado por `maxFontSizeMultiplier`. Com a chave do app em
 * "Do aparelho" — o padrão —, o fator do app é 1 e o campo ficava preso em 14
 * para qualquer ampliação feita nos Ajustes do sistema. A sonda do fiscal,
 * com estes módulos:
 *
 * ```
 * sistema=1,00 -> fonte=14  DESENHADO=14,00  chave igual a 1,0? SIM
 * sistema=1,30 -> fonte=14  DESENHADO=18,20  chave igual a 1,0? SIM
 * sistema=2,00 -> fonte=14  DESENHADO=18,20  chave igual a 1,0? SIM
 * ```
 *
 * Mesma string de chave para 14 px e para 18,2 px desenhados: a catraca da
 * Rodada 10 inteira, de novo, pela outra porta. O conserto é a definição:
 * `tamanhoDaFonte` é `tamanhoPedido × min(fontScale; teto)`, calculado por
 * {@link tamanhoDesenhadoDoRotulo}, e **não** o que o app pede.
 *
 * Honestidade sobre onde isto vive: na web o `fontScale` é sempre 1, e no
 * Android mudar o tamanho de fonte do sistema costuma recriar a Activity (a
 * árvore remonta e a medição nasce de novo). O caso vivo é o **iOS**, onde a
 * mudança chega ao app rodando — e é o caso que não temos aparelho para
 * conferir. A conta é a mesma nos três.
 */
export type InsumosDaMedicao = {
  /** O texto. Outro rótulo, outra largura. */
  rotulo: string;
  /**
   * Os pixels que o texto de fato tem na tela: o `fontSize` pedido pelo app
   * JÁ multiplicado pela escala do aparelho, com o teto do papel. Ver
   * {@link tamanhoDesenhadoDoRotulo}.
   */
  tamanhoDaFonte: number;
  /** O ícone ao lado: cresce, e sobra menos caixa para o texto. */
  tamanhoDoIcone: number;
  /** O espaço calculado para o rótulo nesta janela e neste papel. */
  espacoParaORotulo: number;
  /** Em modo só-ícones não há rótulo medido; sair do modo pede medir de novo. */
  soIcones: boolean;
};

/**
 * A identidade do mundo em que uma medição foi feita.
 *
 * Enquanto a chave for a mesma, a medição guardada descreve o mesmo texto na
 * mesma caixa e pode ser reaproveitada. Chave diferente = medição de outro
 * mundo, e reaproveitá-la é exatamente a catraca.
 */
export function chaveDaMedicao(insumos: InsumosDaMedicao): string {
  return [
    insumos.rotulo,
    insumos.tamanhoDaFonte,
    insumos.tamanhoDoIcone,
    insumos.espacoParaORotulo,
    insumos.soIcones ? 'i' : 't',
  ].join('\u0000');
}

export type MedicaoDoRotulo = {
  /** O mundo em que esta medição foi tirada. */
  readonly chave: string;
  /** A largura medida, em pixels. `0` = ainda não medido neste mundo. */
  readonly largura: number;
};

/** Uma medição ainda não feita, no mundo `chave`. */
export function medicaoVazia(chave: string): MedicaoDoRotulo {
  return { chave, largura: 0 };
}

/**
 * A medição que VALE agora, dado o que está guardado e o mundo de agora.
 *
 * Esta é a linha que mata a catraca, e repare que ela não é um efeito: é
 * derivação durante o desenho. Mundo diferente → a medição guardada é
 * descartada no MESMO quadro em que o mundo mudou, e não um quadro depois.
 * Um `useEffect` deixaria passar um quadro com o teto velho, e era dele que a
 * versão publicada dependia (quando disparava, o que com a escala nunca
 * acontecia).
 *
 * Devolve `guardada` por identidade quando ainda vale, para o componente poder
 * comparar por referência.
 */
export function medicaoVigente(guardada: MedicaoDoRotulo, chave: string): MedicaoDoRotulo {
  return guardada.chave === chave ? guardada : medicaoVazia(chave);
}

/**
 * O que fazer com um número que acabou de chegar do `onLayout`.
 *
 * Arredonda para cima (meio pixel a menos corta a última letra), ignora medida
 * não positiva (primeiro quadro, fonte de ícone ainda carregando) e devolve a
 * MESMA referência quando nada mudou — é o que impede o laço de
 * medir → guardar → remedir sem fim.
 *
 * **E ignora a medição de um texto que encheu a caixa — P3 da Rodada 11.** O
 * `onLayout` não reporta a largura NATURAL do texto: reporta a largura da
 * linha desenhada, que com `ellipsizeMode="tail"` já vem truncada. O fiscal
 * leu 77 px ao vivo contra 73 px depois de recarregar, na mesma tela: a
 * medição do texto cortado é menor que a caixa, vira o teto, e o teto só sabe
 * descer. Um encolhimento de quatro pixels por quadro, que recarregar
 * desfazia — a catraca de novo, em miniatura.
 *
 * A regra que corrige: **uma medição só diz a largura do texto quando o texto
 * coube.** Se a linha desenhada chegou a menos de uma letra da borda da caixa,
 * ela está encostada nela e não informa nada — o teto volta a ser a caixa
 * inteira (`largura: 0`), que é o estado em que o rótulo tem toda a largura
 * que existe. Custa, no pior caso, uma cápsula uma letra mais larga do que o
 * necessário; o preço do erro contrário é texto cortado com espaço sobrando.
 *
 * A tolerância é a `toleranciaDeReticencias`: o quanto a última letra que não
 * coube pode ter deixado de folga. Uma largura de glifo é o limite superior
 * disso, e o tamanho da fonte é o limite superior da largura de um glifo.
 */
export function aplicarMedicao(
  vigente: MedicaoDoRotulo,
  medida: number,
  caixa?: {
    /** O espaço em que o texto foi desenhado. Zero/ausente desliga a guarda. */
    espacoParaORotulo: number;
    /** Normalmente o tamanho desenhado da fonte. */
    toleranciaDeReticencias: number;
  },
): MedicaoDoRotulo {
  if (!Number.isFinite(medida) || medida <= 0) return vigente;
  const arredondada = Math.ceil(medida);

  if (caixa && caixa.espacoParaORotulo > 0) {
    const tolerancia = Math.max(0, caixa.toleranciaDeReticencias);
    if (arredondada + tolerancia >= caixa.espacoParaORotulo) {
      // Encostou na borda: não é medida de texto, é medida de caixa.
      // `largura: 0` = "ninguém mediu aqui", e o teto volta a ser o espaço
      // inteiro. Sem o atalho abaixo isto trocaria de objeto a cada quadro.
      return vigente.largura === 0 ? vigente : medicaoVazia(vigente.chave);
    }
  }

  if (arredondada === vigente.largura) return vigente;
  return { chave: vigente.chave, largura: arredondada };
}

/**
 * O `maxWidth` do invólucro do rótulo, em pixels.
 *
 * Enquanto ninguém mediu neste mundo, o teto é o espaço inteiro disponível:
 * assim o primeiro quadro depois de uma mudança desenha o rótulo com toda a
 * caixa que existe — que é precisamente o que faltava no caso do fiscal, onde
 * havia espaço de sobra e o teto velho de 85 px o escondia. Medido, o teto vira
 * a medição cortada pelo espaço (nunca maior que a caixa, nunca maior que o
 * texto).
 */
export function tetoDoRotulo({
  medicao,
  espacoParaORotulo,
}: {
  medicao: MedicaoDoRotulo;
  espacoParaORotulo: number;
}): number {
  return larguraDoRotuloNaCaixa({
    rotuloMedido: medicao.largura > 0 ? medicao.largura : espacoParaORotulo,
    // `escala: 1` porque a medição do `onLayout` JÁ vem com a fonte aplicada —
    // multiplicar de novo contaria a ampliação duas vezes.
    escala: 1,
    espacoParaORotulo,
  });
}
