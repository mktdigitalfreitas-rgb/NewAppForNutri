/**
 * Quem já carregou, não carrega de novo na montagem.
 *
 * O problema que isto resolve (achado de desempenho, item 3 da rodada 5):
 * `useRecurso` pede o dado num `useEffect` **e** num `useFocusEffect`. Na
 * montagem os dois disparam, porque uma tela que acabou de montar também
 * acabou de receber o foco — então TODA tela pedia tudo duas vezes (18
 * pedidos e 157 KB onde bastavam 9 e 79 KB numa passada pelo app).
 *
 * Tirar o `useFocusEffect` não serve: recarregar ao voltar o foco é de
 * propósito (a paciente registra uma refeição, volta para "Hoje", e o número
 * tem de estar lá). O que sobra é distinguir o **primeiro** foco, que vem
 * junto com a montagem, dos seguintes.
 *
 * A regra fica aqui, como função pura, porque é regra — e regra sem teste é
 * como este defeito nasceu.
 */
export interface ControleDePrimeiraCarga<Chave> {
  /** Chamado pelo efeito de montagem, logo antes de buscar. */
  carregou: (chave: Chave) => void;
  /**
   * Chamado quando a tela recebe o foco. `false` = a carga de montagem já
   * cobriu este foco; o pedido seria uma cópia do que já está voando.
   */
  deveAtualizarAoFocar: (chave: Chave) => boolean;
}

export function controleDePrimeiraCarga<Chave>(): ControleDePrimeiraCarga<Chave> {
  // Guarda a última chave carregada pelo efeito de montagem e que ainda não
  // foi "consumida" por um foco. Chave, e não um booleano, porque `buscar`
  // muda de identidade quando a tela muda de parâmetro (outra data, outro
  // paciente): aí há uma carga nova, e o foco dela também é o primeiro.
  let pendente: { chave: Chave } | null = null;

  return {
    carregou(chave) {
      pendente = { chave };
    },
    deveAtualizarAoFocar(chave) {
      if (pendente !== null && pendente.chave === chave) {
        pendente = null;
        return false;
      }
      return true;
    },
  };
}
