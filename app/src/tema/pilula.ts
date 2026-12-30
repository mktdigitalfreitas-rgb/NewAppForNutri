/**
 * A aritmética da pílula de navegação — quanto ela PRECISA e quanto ela TEM.
 *
 * Sem React e sem React Native, de propósito: é a conta que faltava ter teste
 * (`pilula.test.ts`). Até a Rodada 9 o app media a geometria da barra em três
 * lugares — `respiro.ts` sabia a altura, `barra-de-abas.tsx` sabia o teto do
 * item ativo, e NINGUÉM sabia quanto o rótulo precisava — e foi nesse vão que
 * nasceu o defeito que o dono fotografou no Android dele: ícone de um destino
 * por baixo da cápsula do outro, rótulo vazando para fora da bolha.
 *
 * **A causa, escrita, porque ela não é a que parece.** Não foi falta de
 * largura: em 390 px a barra da nutricionista cabia com folga. Foi uma
 * CATRACA. O invólucro do rótulo recebia como `width` fixa o número medido uma
 * vez pelo `onLayout` do próprio texto; a partir daí o `onLayout` só podia
 * reportar o número já pregado, e a guarda `if (medida !== larguraDoRotulo)`
 * nunca mais disparava. O que fosse medido errado no primeiro quadro ficava
 * errado para sempre:
 *
 *  - **medido pequeno** (o normal) → rótulo cortado: o fiscal leu
 *    "Pacient…" no build publicado, em 320 **e em 390 px**;
 *  - **medido grande** (primeira medição numa largura maior — rotação, tela
 *    dividida, o modo telefone do computador, ou o quadro em que a fonte de
 *    ícones ainda não carregou e o ícone mede 0) → a foto: o invólucro fica
 *    pregado maior do que a caixa comporta e, com `flexShrink: 0` no caminho
 *    todo, nada encolhe e o conteúdo transborda para os dois lados.
 *
 * **O conserto tem duas metades, e esta é a primeira.** A medida deixou de ser
 * `width` de leiaute (virou `maxWidth` animada, com encolhimento habilitado em
 * todo o caminho — ver `src/ui/barra-de-abas.tsx`), e o espaço real passou a
 * ser CALCULADO aqui, antes de desenhar, em vez de descoberto por medição. É
 * daqui que sai a decisão de mostrar rótulo, mostrar rótulo com reticências,
 * ou mostrar só ícones.
 */

import {
  ALVO_MINIMO_DE_TOQUE,
  MARGEM_LATERAL_DA_PILULA,
  RESPIRO_DA_PILULA,
  larguraDaPilula,
} from './respiro';
import { tetoDeMoldura } from './tipografia';

/** Tamanho do ícone de aba em repouso. A acessibilidade pode aumentá-lo. */
export const ICONE_DA_ABA = 24;

/** Vão entre o ícone e o rótulo, dentro da cápsula do destino ativo. */
export const GAP_DO_ROTULO = 7;

/** Respiro horizontal de cada lado, dentro da cápsula do destino ativo. */
export const RESPIRO_DO_ATIVO = 14;

/**
 * O piso do rótulo: abaixo disto, só ícones.
 *
 * Medido em pixels de caixa, na escala 1. 60 px cabem ~5 caracteres de 14 px
 * mais as reticências — abaixo disso o rótulo deixa de informar e vira ruído
 * ("Pa…" não diz nada que o ícone de pessoas já não diga), enquanto continua
 * custando largura dos outros destinos. Nesse ponto a barra inteira passa a
 * ser só de ícones, nos DOIS papéis: ou todos têm rótulo, ou nenhum tem.
 *
 * **Era 56, e 56 deixava um defeito de pé — P2 da Rodada 11.** O fiscal mediu,
 * no papel do paciente, em 320 px limpos, com a letra em "Muito maior":
 * `Progresso fs=18px maxW=77px CORTADO=true`. A conta de `soIcones` pedia
 * `77 < 56 × 1,3 = 72,8`, falso por **4,2 px** — e o resultado era a pior das
 * três saídas possíveis: rótulo que existe, custa 77 px dos vizinhos e não se
 * deixa ler. Com 60, `77 < 78` é verdade e a barra assume o modo só-ícones,
 * que é a saída honesta nesse aperto.
 *
 * Por que 60 e não 64 ou 58: o piso só precisa cobrir o caso em que o rótulo
 * **mais largo** de um papel não cabe nem truncado de forma útil. A 1,3 o piso
 * vira 78 px, que é a caixa do paciente em 320 px; a 1,0 vira 60 px, e nenhum
 * papel em 360 px ou mais chega perto disso (o paciente tem 97 px em 360).
 * Subir mais começaria a apagar rótulo onde ele ainda informa.
 *
 * O piso cresce junto com o texto (ver `escalaEfetivaDoRotulo`): uma caixa de
 * 56 px com a fonte a 1,3 cabe menos letra, então o ponto de desistir do
 * rótulo chega mais cedo. É isto que resolve o caso que NÃO era bug — o
 * paciente, com os rótulos de hoje, precisa de 333 px com a fonte em 1,3, e um
 * Android em "tamanho de exibição: maior" dá 320.
 */
export const PISO_DO_ROTULO = 60;

/**
 * A escala que o rótulo da aba de fato sofre.
 *
 * O rótulo de aba tem teto próprio (`tetoDeMoldura.aba`, 1,3): a caixa dele
 * tem altura fixa, e a HIG é explícita que título de aba não precisa crescer
 * junto com o conteúdo. Contar aqui a escala CRUA do sistema inventaria uma
 * necessidade de largura que o texto nunca vai ter.
 */
export function escalaEfetivaDoRotulo(escala: number): number {
  const sana = Number.isFinite(escala) && escala > 0 ? escala : 1;
  return Math.min(sana, tetoDeMoldura.aba);
}

/**
 * O que não é rótulo nem vizinho: a soma fixa da pílula.
 *
 * `MARGEM_LATERAL * 2` (a pílula não encosta nas bordas da tela) +
 * `RESPIRO_DA_PILULA * 2` (a borda dela até os itens) + a cápsula do ativo
 * (respiro dos dois lados + vão + ícone). Com o ícone padrão dá 111 px, que é
 * o número que aparece na conta de `docs/DESIGN.md`.
 */
function somaFixa(icone: number): number {
  return (
    MARGEM_LATERAL_DA_PILULA * 2 +
    RESPIRO_DA_PILULA * 2 +
    RESPIRO_DO_ATIVO * 2 +
    GAP_DO_ROTULO +
    icone
  );
}

/**
 * A largura de JANELA que a pílula precisa para caber inteira, com rótulo.
 *
 * "Caber inteira" = o destino ativo mostra o rótulo sem reticências E cada um
 * dos outros mantém o alvo mínimo de toque. Abaixo deste número nada quebra —
 * o rótulo corta, e mais abaixo some —, mas é este número que diz em que
 * aparelho a barra aparece como foi desenhada.
 *
 * `rotuloMedido` é a largura do rótulo em pixels na escala 1. Quem chama no
 * app passa a medição real do texto; quem chama no teste passa a medição do
 * PIOR rótulo de cada papel, que é o que decide.
 */
export function larguraNecessariaDaPilula({
  rotuloMedido,
  destinos,
  escala,
  icone = ICONE_DA_ABA,
}: {
  rotuloMedido: number;
  destinos: number;
  /** Escala de fonte do aparelho já combinada com a do app. */
  escala: number;
  /** Tamanho do ícone em vigor (a acessibilidade pode aumentá-lo). */
  icone?: number;
}): number {
  const rotulo = Math.max(0, rotuloMedido) * escalaEfetivaDoRotulo(escala);
  const vizinhos = Math.max(0, destinos - 1) * ALVO_MINIMO_DE_TOQUE;
  return Math.ceil(rotulo + vizinhos + somaFixa(icone));
}

export type PlanoDaPilula = {
  /** Largura da pílula aberta nesta janela. */
  larguraAberta: number;
  /**
   * Quanto sobra para o rótulo, de fato, depois de pagar ícone, respiros e o
   * alvo mínimo dos outros destinos. É o teto do `maxWidth` do rótulo: nenhuma
   * medição pode pregar uma largura maior do que esta.
   */
  espacoParaORotulo: number;
  /** Abaixo do piso de rótulo a barra vira só de ícones, nos dois papéis. */
  soIcones: boolean;
  /** Teto de largura da caixa do item ativo (protege o alvo dos vizinhos). */
  larguraMaximaDoAtivo: number;
  /** `true` quando o rótulo inteiro cabe sem reticências. */
  rotuloInteiroCabe: boolean;
};

/**
 * O plano de desenho da pílula para esta janela, este papel e esta escala.
 *
 * Função pura e única fonte da verdade: o componente não decide mais nada por
 * conta própria, só aplica. É isto que permite testar em 320/360/390/412, nos
 * dois papéis e nas duas escalas, sem montar árvore de componente.
 */
export function planoDaPilula({
  larguraUtil,
  destinos,
  rotuloMedido,
  escala,
  icone = ICONE_DA_ABA,
}: {
  larguraUtil: number;
  destinos: number;
  rotuloMedido: number;
  escala: number;
  icone?: number;
}): PlanoDaPilula {
  const larguraAberta = larguraDaPilula(larguraUtil);
  const vizinhos = Math.max(0, destinos - 1) * ALVO_MINIMO_DE_TOQUE;
  const escalaDoRotulo = escalaEfetivaDoRotulo(escala);

  const espacoParaORotulo = Math.max(
    0,
    Math.floor(
      larguraAberta -
        RESPIRO_DA_PILULA * 2 -
        vizinhos -
        (RESPIRO_DO_ATIVO * 2 + GAP_DO_ROTULO + icone),
    ),
  );

  const rotuloPedido = Math.max(0, rotuloMedido) * escalaDoRotulo;

  return {
    larguraAberta,
    espacoParaORotulo,
    soIcones: espacoParaORotulo < PISO_DO_ROTULO * escalaDoRotulo,
    larguraMaximaDoAtivo: Math.max(
      ALVO_MINIMO_DE_TOQUE,
      larguraAberta - RESPIRO_DA_PILULA * 2 - vizinhos,
    ),
    rotuloInteiroCabe: rotuloPedido <= espacoParaORotulo,
  };
}

/**
 * A largura que o rótulo pode de fato ocupar na caixa.
 *
 * É o `maxWidth` que o componente aplica, e o remédio contra a catraca: por
 * pior que seja a medição (ícone que ainda não carregou, janela que mudou,
 * fonte que cresceu), ela é CORTADA pelo espaço real antes de virar leiaute.
 * Medir grande demais passou a significar "reticências", e nunca mais
 * "transborda por cima do vizinho".
 */
export function larguraDoRotuloNaCaixa({
  rotuloMedido,
  escala,
  espacoParaORotulo,
}: {
  rotuloMedido: number;
  escala: number;
  espacoParaORotulo: number;
}): number {
  const pedido = Math.ceil(Math.max(0, rotuloMedido) * escalaEfetivaDoRotulo(escala));
  return Math.max(0, Math.min(pedido, espacoParaORotulo));
}

/**
 * Quanto os itens de fato ocupam dentro da pílula, somados.
 *
 * Existe para o teste poder afirmar a única coisa que importa depois do
 * conserto: **o conteúdo nunca é maior do que a caixa**. Soma a cápsula do
 * ativo (respiros + vão + ícone + a caixa do rótulo já cortada) com o alvo
 * mínimo de cada vizinho e o respiro interno da pílula.
 */
export function larguraOcupadaPelaPilula({
  destinos,
  icone = ICONE_DA_ABA,
  larguraDoRotulo,
}: {
  destinos: number;
  icone?: number;
  /** Zero quando a barra está em modo só-ícones ou recolhida. */
  larguraDoRotulo: number;
}): number {
  const ativo =
    larguraDoRotulo > 0
      ? RESPIRO_DO_ATIVO * 2 + GAP_DO_ROTULO + icone + larguraDoRotulo
      : Math.max(ALVO_MINIMO_DE_TOQUE, icone);
  const vizinhos = Math.max(0, destinos - 1) * ALVO_MINIMO_DE_TOQUE;
  return ativo + vizinhos + RESPIRO_DA_PILULA * 2;
}

/**
 * Os piores rótulos de cada papel, medidos no build publicado.
 *
 * Números do fiscal, lidos do DOM num iframe da largura exata — não são
 * estimativa de caractere. "Ferramentas" (nutricionista) e "Progresso"
 * (paciente) são os rótulos mais largos de cada barra, e são eles que decidem
 * se a barra cabe: o pior caso é o único caso que interessa testar.
 *
 * Se um rótulo novo entrar na barra e for mais largo que estes, a conta muda —
 * por isso eles moram aqui, com nome, e não espalhados no teste.
 */
export const PIOR_ROTULO = {
  /** "Ferramentas", 14 px semibold. */
  nutricionista: 85,
  /** "Progresso", 14 px semibold. */
  paciente: 69,
} as const;
