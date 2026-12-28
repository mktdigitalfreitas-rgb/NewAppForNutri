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
 * O mecanismo é um corte por data, não uma lista de revogação: `users
 * .sessions_valid_from`. Todo token emitido ANTES do corte deixa de valer. É
 * mais barato que uma lista (uma coluna, nenhuma tabela nova, nada para
 * expirar) e cobre o caso real, que é "derrube tudo o que está aberto".
 *
 * Preço: uma leitura de usuário por requisição autenticada. É o preço de
 * poder revogar sem token de renovação.
 */
import type { Db } from '../db/index.js';

/** O token foi emitido antes do corte desta conta? */
export async function sessaoRevogada(
  db: Db,
  userId: number,
  emitidoEm: number | undefined,
): Promise<boolean> {
  const linha = await db.get<{ sessions_valid_from: string | Date | null }>(
    'SELECT sessions_valid_from FROM users WHERE id = @userId',
    { userId },
  );
  // Conta que não existe mais: a sessão não vale nada.
  if (!linha) return true;
  const corte = linha.sessions_valid_from;
  if (!corte) return false;
  // Sem `iat` não dá para saber se o token é anterior ao corte. Na dúvida,
  // nega — é o lado certo para errar.
  if (typeof emitidoEm !== 'number') return true;
  // O `iat` do JWT é em segundos e arredonda para baixo: um token emitido no
  // mesmo segundo do corte seria descartado por engano. O segundo de folga
  // evita derrubar a sessão que a própria troca de senha acabou de emitir.
  return emitidoEm * 1000 < new Date(corte).getTime() - 1000;
}

/** Derruba todas as sessões abertas da conta, a partir de agora. */
export async function revogarSessoes(db: Db, userId: number): Promise<void> {
  await db.run('UPDATE users SET sessions_valid_from = now() WHERE id = @userId', { userId });
}
