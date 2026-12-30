/**
 * A geometria da janela larga — o que muda quando o app é aberto num monitor.
 *
 * Sem React e sem React Native de propósito: é a parte que dá para testar
 * (`computador.test.ts`), e é onde mora a promessa mais importante desta
 * rodada — **abaixo de 1024 px nada muda**. A tela pequena é a tela de quem
 * paga a conta; o computador ganha leiaute próprio sem tirar um pixel dela.
 *
 * Os números e o porquê de cada um estão em `docs/DESIGN.md`, seção "O site no
 * computador". O resumo:
 *
 *  - **1024** é o corte. É onde duas colunas de conteúdo (uma lista de 360 e
 *    uma ficha de ~620) ainda cabem sem apertar, e é a largura de um iPad
 *    deitado: abaixo disso, polegar; acima, mouse.
 *  - **1120** é o teto do palco de conteúdo. Em 1440 — a largura que o dono
 *    usou — 1440 − 240 de trilho − 2 × 32 de respiro dá 1136; 1120 é esse
 *    número arredondado para baixo, então em 1440 nada é desperdiçado e só
 *    acima disso o palco começa a centralizar.
 *  - **68 caracteres** (≈ 620 px no corpo de 16) é o teto de QUALQUER bloco de
 *    texto corrido, independente do palco. Largura de palco não é largura de
 *    linha.
 */

/** A partir daqui o app tem trilho lateral e palco largo. Abaixo, nada muda. */
export const LIMIAR_DO_COMPUTADOR = 1024;

/** A partir daqui o trilho cabe com rótulo escrito ao lado do ícone. */
export const LIMIAR_DO_ROTULO = 1200;

/** Trilho com ícone + rótulo. */
export const TRILHO_COM_ROTULO = 240;

/**
 * Trilho só com ícone, para a largura intermediária.
 *
 * Entre 1024 e 1199 px (notebook pequeno, janela encostada em metade da tela)
 * o trilho de 240 comeria um quinto da largura e sobraria pouco para duas
 * colunas. 76 = 48 do alvo de toque + 14 de respiro de cada lado.
 */
export const TRILHO_SO_ICONE = 76;

/** Teto de largura do palco de conteúdo em tela ampla. */
export const PALCO = 1120;

/*
 * **`PALCO_LARGO` foi apagado (Rodada 9).** Ele existia como "exceção única ao
 * teto do palco, para gráficos e o calendário de aderência", com o argumento
 * de que neles largura é informação. O fiscal apontou que a constante era
 * exportada, testada e **usada por nenhuma tela** — uma promessa de design que
 * o app nunca cumpriu.
 *
 * Entre aplicar e apagar, apaguei, por dois motivos que valem mais do que a
 * simetria:
 *
 *  1. **O gráfico não mora sozinho no palco.** Ele mora dentro de um cartão,
 *     dentro de uma das duas colunas de `DuasColunas`. Alargar o palco para
 *     1320 alargaria a coluna da ação junto, e a leitura que o computador
 *     ganhou (causa à esquerda, efeito à direita) só funciona com as duas
 *     colunas na mesma altura de olho.
 *  2. **Mais dias visíveis não é a mesma coisa que mais pixels.** O calendário
 *     de aderência mostra o mês; quem precisa de mais dias precisa de outra
 *     JANELA DE TEMPO, que é um controle, não 200 px a mais.
 *
 * Se um dia existir um gráfico de tela cheia, ele volta como prop de `Screen`
 * — com a tela que a usa no mesmo commit.
 */

/** Teto de um bloco de texto corrido: 68 caracteres no corpo de 16 px. */
export const MEDIDA_DO_TEXTO = 620;

/**
 * A largura do app no modo telefone.
 *
 * 412 é a largura de referência do Android (Pixel), não um número bonito: o
 * objetivo do modo é VER O LEIAUTE DE CELULAR, então ele tem de ser a largura
 * de um celular de verdade.
 */
export const LARGURA_DE_TELEFONE = 412;

/**
 * Altura da faixa do topo, onde mora o botão de trocar de leiaute.
 *
 * Ela existe por um conflito concreto: o botão pedido pelo dono fica "no
 * topo", e o canto superior direito de toda tela JÁ tem um botão (a
 * engrenagem). Flutuando, um cobriria o outro. A faixa reserva 48 px no topo
 * da janela — só no computador, só na web — e o cabeçalho da tela começa
 * abaixo dela.
 *
 * No modo telefone a faixa fica FORA do aparelho desenhado, e aí ela não
 * reserva nada: a pré-visualização tem de ser a tela de celular inteira, sem
 * um vão que o celular não tem.
 */
export const FAIXA_DO_TOPO = 48;

/** Espessura da moldura de aparelho que envolve o modo telefone. */
export const BORDA_DO_APARELHO = 12;

/** Canto externo da moldura de aparelho. O interno é este menos a borda. */
export const RAIO_DO_APARELHO = 46;

/** Altura máxima do aparelho desenhado, para não virar uma régua num monitor 4K. */
export const ALTURA_MAXIMA_DO_APARELHO = 880;

/** O que a pessoa escolheu no botão do topo. `'computador'` é o padrão. */
export type Visao = 'computador' | 'telefone';

export type Forma = {
  /** Vale o leiaute de computador: trilho lateral e palco de 1120. */
  computador: boolean;
  /** Que trilho desenhar. `'nenhum'` mantém a pílula flutuante de baixo. */
  trilho: 'nenhum' | 'icone' | 'rotulo';
  /** Quanto o trilho ocupa à esquerda. 0 quando não há trilho. */
  larguraDoTrilho: number;
  /** Teto de largura do conteúdo de `Screen`. */
  palco: number;
  /** Largura ÚTIL para quem precisa medir (a pílula, por exemplo). */
  larguraUtil: number;
  /** Está desenhando o app na largura de um telefone dentro de uma janela larga. */
  modoTelefone: boolean;
  /** O botão de trocar de leiaute deve existir nesta janela. */
  podeAlternar: boolean;
  /** Quanto a faixa do topo reserva DENTRO do app. 0 no celular e no aparelho. */
  faixaDoTopo: number;
};

/**
 * A forma da janela, dada a largura dela e a escolha da pessoa.
 *
 * `naWeb` existe por um motivo só: o botão de trocar para o leiaute de
 * telefone é um instrumento de quem olha o site num monitor. Num aparelho
 * nativo ele não teria sentido nenhum — o app JÁ é o telefone —, e um botão
 * que não faz sentido é pior do que um botão que não existe.
 *
 * O trilho, esse, não é da web: um tablet Android deitado em 1280 px merece o
 * mesmo trilho que um monitor. Por isso ele depende só da largura.
 */
export function formaDaJanela({
  largura,
  visao = 'computador',
  naWeb = false,
  larguraMaximaDeTelefone = 720,
}: {
  largura: number;
  visao?: Visao;
  naWeb?: boolean;
  /** O teto que `Screen` já usava na tela pequena. Continua valendo lá. */
  larguraMaximaDeTelefone?: number;
}): Forma {
  const amplo = largura >= LIMIAR_DO_COMPUTADOR;
  const podeAlternar = naWeb && amplo;
  const modoTelefone = podeAlternar && visao === 'telefone';
  const computador = amplo && !modoTelefone;

  const trilho = computador ? (largura >= LIMIAR_DO_ROTULO ? 'rotulo' : 'icone') : 'nenhum';
  const larguraDoTrilho =
    trilho === 'rotulo' ? TRILHO_COM_ROTULO : trilho === 'icone' ? TRILHO_SO_ICONE : 0;

  const palco = computador ? PALCO : modoTelefone ? LARGURA_DE_TELEFONE : larguraMaximaDeTelefone;

  return {
    computador,
    trilho,
    larguraDoTrilho,
    palco,
    larguraUtil: modoTelefone ? LARGURA_DE_TELEFONE : Math.max(0, largura - larguraDoTrilho),
    modoTelefone,
    podeAlternar,
    faixaDoTopo: podeAlternar && !modoTelefone ? FAIXA_DO_TOPO : 0,
  };
}

/** Nunca confiamos no que está em disco: valor estranho cai no padrão. */
export function saneiaVisao(cru: unknown): Visao {
  return cru === 'telefone' ? 'telefone' : 'computador';
}
