import type Ionicons from '@expo/vector-icons/Ionicons';

/**
 * Um destino da barra de navegação.
 *
 * "Destino", e não "aba", de propósito: depois do corte desta rodada, nem toda
 * tela do app é um destino, e nem todo destino é uma só tela. Diário e
 * Evolução, por exemplo, são a MESMA casa — duas telas que acendem o mesmo
 * item da barra e trocam entre si por um segmento no topo.
 *
 * Sem React e sem React Native aqui: o tipo e a regra de "qual item acende"
 * são a parte que dá para testar, e `destinos.test.ts` testa.
 */
export type DestinoDeAba = {
  /** Nome da rota no navegador de abas. É a identidade do destino. */
  rota: string;
  /** O que o item diz quando está ativo. Só o ativo mostra o rótulo. */
  rotulo: string;
  /** Ícone de contorno, para o item em repouso. */
  icone: keyof typeof Ionicons.glyphMap;
  /** Ícone preenchido, para o item ativo. */
  iconeAtivo: keyof typeof Ionicons.glyphMap;
  /**
   * Outras rotas que acendem este destino.
   *
   * É o que mantém a barra honesta quando o paciente está no Diário: o item
   * "Progresso" fica aceso, porque é de dentro dele que se chega lá.
   */
  tambem?: readonly string[];
};

/**
 * Qual destino está aceso, dada a rota em foco.
 *
 * Devolve `null` quando a rota em foco não pertence a destino nenhum — as
 * telas de dentro (Registrar, Medidas, Lembretes…) abrem por botão, e nelas
 * nenhum item acende. Acender o item errado seria pior: diria à pessoa que ela
 * está num lugar em que não está.
 */
export function destinoAtivo(
  destinos: readonly DestinoDeAba[],
  rotaEmFoco: string,
): DestinoDeAba | null {
  return (
    destinos.find(
      (destino) => destino.rota === rotaEmFoco || destino.tambem?.includes(rotaEmFoco),
    ) ?? null
  );
}
