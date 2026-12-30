/** O que fazer agora a respeito do contador. Ver `decidirContagem`. */
export type DecisaoDeContagem =
  /** Não existe destino Conversa: não se busca nada, e o ponto fica apagado. */
  | 'desligado'
  /** A abertura ainda não terminou. Rede nenhuma sai daqui antes disso. */
  | 'esperando-abertura'
  /** A pessoa está LENDO as mensagens: o ponto apaga sem perguntar ao servidor. */
  | 'lendo'
  /** Já se contou para esta rota em foco; um segundo pedido seria duplicata. */
  | 'ja-contado'
  /** Pergunte ao servidor quantas são. */
  | 'contar';

/**
 * A regra do contador, sem React — e por isso com teste (`nao-lidas.test.ts`).
 *
 * As duas promessas que ela existe para travar:
 *
 *  1. **`messages_enabled` desligada não busca nada.** Sem a chave não há
 *     destino Conversa, não há ponto, e a rota responderia 403 de qualquer
 *     forma (`requireFeature`, em `api/src/routes/me.ts`). Perguntar seria
 *     gastar rede para receber um erro previsível.
 *  2. **Nada antes de a abertura terminar.** O ponto é informação de 10 px; a
 *     abertura é a queixa mais antiga do dono. Enquanto `aberturaTerminou` for
 *     falso, a resposta é sempre `'esperando-abertura'` — qualquer que seja o
 *     resto.
 */
export function decidirContagem({
  ativo,
  temToken,
  aberturaTerminou,
  rotaEmFoco,
  rotaDaConversa,
  ultimaRotaContada,
}: {
  ativo: boolean;
  temToken: boolean;
  aberturaTerminou: boolean;
  rotaEmFoco: string | null;
  rotaDaConversa: string;
  ultimaRotaContada: string | null;
}): DecisaoDeContagem {
  if (!ativo || !temToken) return 'desligado';
  if (!aberturaTerminou) return 'esperando-abertura';
  if (rotaEmFoco === rotaDaConversa) return 'lendo';
  if (ultimaRotaContada === rotaEmFoco) return 'ja-contado';
  return 'contar';
}
