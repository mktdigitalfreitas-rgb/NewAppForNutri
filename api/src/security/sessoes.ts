/**
 * Revogação de sessão (achado M4 de `docs/SEGURANCA.md`).
 *
 * Não existia **nenhum gesto** capaz de cortar um token. O cenário que isso
 * deixava sem saída não é hipotético num app de saúde: alguém com acesso de
 * minutos ao aparelho destravado da vítima copia a sessão; a vítima percebe e
 * faz a única coisa que todo mundo faz nessa hora — troca a senha. Não
 * adiantava: o token copiado seguia lendo diário, foto, peso e mensagem por
 * até 30 dias.
 *
 * O mecanismo é um contador por conta, `users.session_epoch`, carregado
 * dentro do token. Revogar é somar 1: todo token com o valor antigo deixa de
 * valer, no mesmo instante, sem lista de revogação para manter nem relógio
 * para comparar.
 *
 * Preço: uma leitura de usuário por requisição autenticada. É o preço de
 * poder revogar sem token de renovação, e várias rotas já fazem essa leitura
 * logo depois de `requireAuth`.
 */
import type { Db } from '../db/index.js';

/** O contador atual da conta, ou `null` se a conta não existe mais. */
export async function epocaDaConta(db: Db, userId: number): Promise<number | null> {
  const linha = await db.get<{ session_epoch: number }>(
    'SELECT session_epoch FROM users WHERE id = @userId',
    { userId },
  );
  return linha ? Number(linha.session_epoch) : null;
}

/** Este token ainda vale? */
export async function sessaoRevogada(
  db: Db,
  userId: number,
  epocaDoToken: number | undefined,
): Promise<boolean> {
  const atual = await epocaDaConta(db, userId);
  // Conta excluída: a sessão não vale nada.
  if (atual === null) return true;
  // Token anterior a esta rodada não carrega o contador. Ele vale enquanto a
  // conta nunca tiver revogado nada — assim ninguém é deslogado pela
  // migração —, e cai no primeiro corte.
  if (epocaDoToken === undefined) return atual !== 0;
  return epocaDoToken !== atual;
}

/** Derruba todas as sessões abertas da conta. Devolve a época nova. */
export async function revogarSessoes(db: Db, userId: number): Promise<number> {
  await db.run('UPDATE users SET session_epoch = session_epoch + 1 WHERE id = @userId', {
    userId,
  });
  return (await epocaDaConta(db, userId)) ?? 0;
}
