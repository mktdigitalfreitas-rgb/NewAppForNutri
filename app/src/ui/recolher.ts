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
 * O próximo estado da barra, dado onde a rolagem está e onde estava.
 *
 * Devolve o estado ATUAL quando o movimento é pequeno demais para decidir —
 * é o que impede o pisca-pisca.
 */
export function proximoEstadoDaBarra({
  y,
  yAnterior,
  recolhida,
}: {
  /** Deslocamento vertical atual da rolagem. */
  y: number;
  /** O deslocamento do último quadro. */
  yAnterior: number;
  /** A barra está encolhida agora? */
  recolhida: boolean;
}): boolean {
  'worklet';
  // Perto do topo, sempre aberta — inclusive no repique de "puxar para
  // atualizar", onde `y` fica negativo.
  if (y <= LIMIAR_DE_TOPO) return false;
  const delta = y - yAnterior;
  if (delta > PASSO_DE_ROLAGEM) return true;
  if (delta < -PASSO_DE_ROLAGEM) return false;
  return recolhida;
}
