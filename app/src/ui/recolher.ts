/**
 * Quando a pílula encolhe e quando ela volta a abrir.
 *
 * Função pura, sem React e sem React Native, por dois motivos: ela roda na
 * thread de UI (é um *worklet*, chamado de dentro do manipulador de rolagem do
 * Reanimated) e, sendo pura, tem teste de verdade em `recolher.test.ts` — a
 * regra de "encolhe descendo, abre subindo" é fácil de escrever errada e
 * impossível de ver errada num print.
 */

/**
 * Enquanto o topo está à vista, a barra fica aberta.
 *
 * Sem este piso, um toque que rola 8 px no começo da lista já encolheria a
 * barra, e a tela pareceria nervosa.
 */
export const LIMIAR_DE_TOPO = 24;

/**
 * Quanto o dedo precisa andar na mesma direção para mudar o estado.
 *
 * É histerese: sem ela, o tremor natural da mão (1–2 px por quadro, nos dois
 * sentidos) faria a barra abrir e fechar várias vezes por segundo.
 */
export const PASSO_DE_ROLAGEM = 6;

/**
 * O estado da barra e a âncora de onde o próximo movimento será medido.
 */
export interface EstadoDaBarra {
  /** A barra está encolhida? */
  recolhida: boolean;
  /**
   * O ponto de referência do movimento atual — NÃO é "o y do quadro
   * anterior".
   *
   * Esta diferença é o conserto desta rodada. A versão anterior guardava o
   * `y` de cada evento e comparava o próximo contra ele: o deslocamento
   * medido era sempre o de UM quadro, e os 6 px viravam uma exigência de
   * velocidade, não de distância. A 60 Hz isso é 360 px/s; a 120 Hz, que é a
   * tela da maioria dos Android novos, são 720 px/s — uma rolagem comum
   * nunca chegaria lá e a pílula podia **nunca encolher** no aparelho do
   * dono. A âncora só se mexe quando o movimento muda de sentido, então os
   * 6 px são ACUMULADOS e a regra passa a valer igual em qualquer taxa de
   * atualização.
   */
  ancora: number;
}

/**
 * O próximo estado da barra, dado onde a rolagem está e de onde ela partiu.
 *
 * Devolve o estado ATUAL (com a âncora atualizada) quando o movimento
 * acumulado ainda é pequeno demais para decidir — é o que impede o
 * pisca-pisca.
 */
export function proximoEstadoDaBarra({
  y,
  ancora,
  recolhida,
}: {
  /** Deslocamento vertical atual da rolagem. */
  y: number;
  /** De onde o movimento atual está sendo medido (ver `EstadoDaBarra`). */
  ancora: number;
  /** A barra está encolhida agora? */
  recolhida: boolean;
}): EstadoDaBarra {
  'worklet';
  // Perto do topo, sempre aberta — inclusive no repique de "puxar para
  // atualizar", onde `y` fica negativo. A âncora reinicia aqui: descer a
  // partir do topo é um movimento novo.
  if (y <= LIMIAR_DE_TOPO) return { recolhida: false, ancora: y };

  const delta = y - ancora;
  // Andou o bastante para baixo (somando quadros): encolhe, e a contagem
  // recomeça daqui.
  if (delta > PASSO_DE_ROLAGEM) return { recolhida: true, ancora: y };
  // Andou o bastante para cima: abre.
  if (delta < -PASSO_DE_ROLAGEM) return { recolhida: false, ancora: y };

  // Movimento pequeno: o estado fica, mas a âncora acompanha o extremo já
  // alcançado no sentido CONTRÁRIO ao que estamos esperando. Aberta, a barra
  // espera uma descida, então a âncora é o ponto mais alto visitado; encolhida,
  // espera uma subida, e a âncora é o ponto mais baixo. Sem isso, o tremor da
  // mão arrastaria a referência junto e o acúmulo nunca chegaria aos 6 px.
  return {
    recolhida,
    ancora: recolhida ? (y > ancora ? y : ancora) : y < ancora ? y : ancora,
  };
}
