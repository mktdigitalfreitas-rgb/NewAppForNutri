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
 * Os insumos que mudam a largura que o rótulo OCUPA.
 *
 * Cada campo está aqui porque mexe no texto desenhado ou na caixa que o
 * comporta. Em particular `tamanhoDaFonte`, cuja ausência é o P1 desta rodada:
 * é o `fontSize` em pixels já resolvido (base × escala do app, com o teto do
 * rótulo de aba), e é ele — e não a escala crua — que diz se o texto mudou de
 * tamanho, porque é ele que o `Text` recebe.
 */
export type InsumosDaMedicao = {
  /** O texto. Outro rótulo, outra largura. */
  rotulo: string;
  /** O `fontSize` em pixels de fato aplicado ao texto. */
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
 */
export function aplicarMedicao(vigente: MedicaoDoRotulo, medida: number): MedicaoDoRotulo {
  if (!Number.isFinite(medida) || medida <= 0) return vigente;
  const arredondada = Math.ceil(medida);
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
