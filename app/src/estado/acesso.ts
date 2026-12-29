/**
 * O que fazer quando uma tela protegida é montada.
 *
 * Achado B2: "Sair da conta" caía numa tela de erro, nos dois papéis. A causa
 * era um `throw new Error('tela protegida montada sem sessão')` dentro de
 * `useToken`: ao sair, o token some antes de a tela protegida ser desmontada,
 * o `throw` acontece durante a renderização e o limite de erro mostra a tela
 * de falha — com rastro de pilha. Depois de excluir a conta era pior: a última
 * coisa que a pessoa via ao exercer um direito da LGPD era o app dizendo que
 * tinha fechado sozinho.
 *
 * A proteção em si é real e continua: tela protegida NÃO pode operar sem
 * sessão. O que muda é o desfecho — em vez de estourar, leva de volta para a
 * entrada, que é para onde a pessoa está indo de qualquer jeito.
 *
 * Fica numa função pura porque é regra, e regra se testa.
 */
export type AcessoProtegido =
  /** A sessão ainda está sendo recuperada do aparelho: nada a decidir. */
  | 'esperar'
  /** Tem token: a tela pode chamar a API. */
  | 'liberado'
  /** Não tem sessão: a tela não opera, e a pessoa volta para a entrada. */
  | 'voltarParaEntrada';

export function decidirAcessoProtegido(sessao: {
  carregando: boolean;
  token: string | null;
}): AcessoProtegido {
  if (sessao.token) return 'liberado';
  if (sessao.carregando) return 'esperar';
  return 'voltarParaEntrada';
}
