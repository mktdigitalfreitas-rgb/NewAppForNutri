/**
 * A geometria da barra de abas e o respiro de `Screen` — a conta que decide
 * onde o conteúdo de toda tela termina. Sem React e sem React Native, para ter
 * teste (`respiro.test.ts`).
 *
 * **Por que isto virou função.** O valor estava escrito como
 * `espaco.xxl * 2 + insets.bottom` dentro de `src/ui/tela.tsx`. Funciona, mas
 * 64 é um número que não diz de onde veio: ele existe porque a barra de abas
 * flutua POR CIMA do conteúdo (`position: 'absolute'`), e se ninguém reservar
 * esse espaço o último cartão de toda lista fica debaixo da barra. Como o
 * número não referenciava a altura da barra, bastava alguém mexer na barra —
 * um rótulo a mais, um ícone maior — para o conteúdo sumir por baixo dela sem
 * que nada acusasse. Agora a relação está escrita, e o teste a trava.
 *
 * **Rodada 7: a barra virou pílula flutuante.** A faixa de vidro de borda a
 * borda deu lugar a uma pílula opaca, com margem dos dois lados e do chão. O
 * espaço que ela ocupa mudou de 70 para 86 px (mais a área segura), e TUDO que
 * depende dele mudou junto, a partir daqui — nenhuma das 31 telas foi editada
 * para isso.
 */

/** Altura da pílula aberta. 62 = 50 do item + 6 de respiro em cima e embaixo. */
export const ALTURA_DA_PILULA = 62;

/**
 * Altura da pílula encolhida (rolando para baixo). 56 = 44 do item + 12.
 *
 * **Eram 54, e o fiscal estava certo.** 54 dava um item de 42 px de altura, e
 * `medidas.ts` declara 44 como mínimo absoluto (WCAG 2.5.8 / HIG) — o app
 * prometia um piso que a própria barra furava em 2 px. Das duas saídas
 * possíveis (baixar a promessa ou subir o alvo), subi o alvo: num app de saúde,
 * com gente mais velha e gente usando o celular com uma mão só, o alvo é o
 * lado que não se negocia. O preço são 2 px a menos de ganho ao rolar — o
 * encolher continua legível porque o que ele mais muda é a LARGURA (de até 420
 * para 194) e o sumiço do rótulo, não a altura.
 *
 * Com isto o item encolhido fica em 44 × 45,5 px na pílula de 194: as duas
 * dimensões acima do piso.
 */
export const ALTURA_DA_PILULA_ENCOLHIDA = 56;

/** Largura da pílula encolhida com quatro destinos: só os ícones, centralizados. */
export const LARGURA_DA_PILULA_ENCOLHIDA = 194;

/**
 * A largura encolhida para N destinos.
 *
 * Existe por causa do susto da Rodada 8: a Conversa voltou para a barra e, por
 * um momento, foram cinco destinos — 194 px divididos por cinco dão 38,8 px de
 * alvo, abaixo do piso de 44. O número 194 estava escrito como constante e
 * nada acusaria. Agora a relação entre quantos destinos existem e quanto a
 * pílula pode encolher está escrita, e tem teste.
 */
export function larguraEncolhidaDaPilula(destinos: number): number {
  const minimoParaOsAlvos = destinos * ALVO_MINIMO_DE_TOQUE + RESPIRO_DA_PILULA * 2;
  return Math.max(LARGURA_DA_PILULA_ENCOLHIDA, minimoParaOsAlvos);
}

/**
 * O piso de toque, repetido aqui como número.
 *
 * `toque.minimo` mora em `medidas.ts`, que importa `react-native` — e este
 * arquivo não importa, de propósito, para ter teste no runner de nó. O teste
 * `respiro.test.ts` compara os dois, então eles não podem divergir em silêncio.
 */
export const ALVO_MINIMO_DE_TOQUE = 44;

/**
 * Teto de largura da pílula aberta.
 *
 * Em tela ampla (o build web é o site publicado) uma pílula de 680 px vira
 * uma régua: os quatro destinos ficariam a meio palmo um do outro.
 */
export const LARGURA_MAXIMA_DA_PILULA = 420;

/** Margem da pílula até cada lado da tela. */
export const MARGEM_LATERAL_DA_PILULA = 20;

/** Respiro interno da pílula, entre a borda dela e os itens. */
export const RESPIRO_DA_PILULA = 6;

/** Distância entre o chão da pílula e o fim da área segura. */
export const FOLGA_ABAIXO_DA_PILULA = 12;

/**
 * O espaço vertical que a barra ocupa acima da área segura.
 *
 * É a pílula MAIS o chão que ela precisa. Deliberadamente medido com a pílula
 * ABERTA: ela encolhe ao rolar, mas o respiro do conteúdo não pode encolher
 * junto — se encolhesse, o fim de toda lista daria um salto a cada rolagem.
 *
 * `src/ui/barra-de-abas.tsx` posiciona a pílula a partir dos mesmos valores: a
 * altura da barra e o respiro que a tela reserva para ela têm de ser o mesmo
 * número, ou não adianta.
 */
export const ALTURA_DA_BARRA_DE_ABAS = ALTURA_DA_PILULA + FOLGA_ABAIXO_DA_PILULA;

/**
 * Folga entre o fim do conteúdo e o topo da barra.
 *
 * Não é estética: a barra flutua e o conteúdo passa por baixo dela. Sem folga,
 * o último elemento encosta na sombra da pílula e parece cortado em vez de
 * parecer "há mais coisa aí".
 */
export const FOLGA_ACIMA_DA_BARRA = 12;

/**
 * A largura da pílula aberta, dada a largura da janela.
 *
 * Nunca menor do que a encolhida (um aparelho estreito não pode fazer a pílula
 * aberta ficar menor do que a fechada: o encolher iria para o lado errado), e
 * nunca maior do que o teto.
 */
export function larguraDaPilula(larguraDaJanela: number): number {
  const disponivel = larguraDaJanela - MARGEM_LATERAL_DA_PILULA * 2;
  const limitada = Math.min(disponivel, LARGURA_MAXIMA_DA_PILULA);
  return Math.max(LARGURA_DA_PILULA_ENCOLHIDA, limitada);
}

export type Respiro = {
  /** Espaçamento interno nas quatro bordas, antes do ajuste de baixo. */
  padding: number;
  /** Espaço entre os filhos diretos da tela. */
  gap: number;
  /** O respiro de baixo, já com barra de abas e área segura somadas. */
  paddingBottom: number;
};

/**
 * O respiro de uma tela.
 *
 * `areaSeguraEmbaixo` é o inset do aparelho (a barra de gestos do iPhone, por
 * exemplo). Ele entra uma vez só: a barra de abas já o inclui na própria
 * altura, então somá-lo duas vezes abriria um buraco visível no fim de toda
 * lista.
 */
export function respiroDaTela({
  areaSeguraEmbaixo,
  base,
  comBarraDeAbas = true,
}: {
  areaSeguraEmbaixo: number;
  /** O espaçamento padrão da tela (`espaco.lg`). */
  base: number;
  /** Telas fora das abas (entrada, modal) não precisam reservar o espaço. */
  comBarraDeAbas?: boolean;
}): Respiro {
  const reserva = comBarraDeAbas
    ? ALTURA_DA_BARRA_DE_ABAS + FOLGA_ACIMA_DA_BARRA + Math.max(0, areaSeguraEmbaixo)
    : Math.max(0, areaSeguraEmbaixo);

  return { padding: base, gap: base, paddingBottom: Math.max(base, reserva) };
}
