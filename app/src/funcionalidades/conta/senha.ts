/**
 * A troca de senha, separada da tela para poder ser testada.
 *
 * Achado B1: o primeiro acesso de TODO paciente terminava em "Sessão
 * expirada". A troca respondia 200 e devolvia um token NOVO — porque trocar a
 * senha derruba, de propósito, todas as sessões abertas, inclusive a que está
 * trocando (o `epoch` do JWT sobe de 0 para 1). A tela descartava esse token e
 * seguia chamando `/auth/me` com o antigo, que acabara de ser invalidado.
 *
 * Quem chama a troca de senha, portanto, É OBRIGADO a aplicar o token
 * devolvido. É isso que esta função garante — e o que o teste ao lado prova.
 */

/** O mínimo que a API exige (`api/src/security/senhas.ts`). */
export const TAMANHO_MINIMO_DE_SENHA = 10;

export interface RespostaDaTroca {
  ok?: boolean;
  message?: string;
  token?: string | null;
}

export interface Troca {
  atual: string;
  nova: string;
  repetida: string;
}

export type ProblemaNaSenha = 'curta' | 'naoConferem' | null;

/**
 * O que impede de enviar. O app conferia 6 caracteres e a API exigia 10, então
 * o botão habilitava e a pessoa levava um 400 em inglês (achado A5).
 */
export function problemaNaSenha({ nova, repetida }: Pick<Troca, 'nova' | 'repetida'>): ProblemaNaSenha {
  if (nova.trim().length < TAMANHO_MINIMO_DE_SENHA) return 'curta';
  if (nova !== repetida) return 'naoConferem';
  return null;
}

/**
 * Troca a senha e deixa a sessão de pé.
 *
 * Devolve `true` quando a sessão continua valendo (o token novo foi aplicado)
 * e `false` quando o servidor não devolveu token nenhum — aí não há como
 * seguir, e quem chama manda a pessoa entrar de novo em vez de deixá-la numa
 * tela morta.
 */
export async function trocarSenha(
  troca: Troca,
  deps: {
    chamar: (corpo: { currentPassword?: string; newPassword: string }) => Promise<RespostaDaTroca>;
    aplicarTokenNovo: (token: string) => Promise<void>;
  },
): Promise<boolean> {
  const resposta = await deps.chamar({
    currentPassword: troca.atual,
    newPassword: troca.nova,
  });
  if (!resposta?.token) return false;
  await deps.aplicarTokenNovo(resposta.token);
  return true;
}
