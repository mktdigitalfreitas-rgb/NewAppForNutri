/**
 * Política mínima de senha (achado B1 de `docs/SEGURANCA.md`).
 *
 * O mínimo era 6 caracteres, e o fiscal confirmou com `curl`:
 * `POST /auth/register {"password":"123456"}` devolvia 201. Num app que
 * guarda dado de saúde isso é o bastante para a conta ser adivinhada com
 * poucas tentativas.
 *
 * As duas regras aqui são as que o NIST 800-63B recomenda, e **só** elas:
 * comprimento mínimo e recusa das senhas que todo mundo usa. De propósito
 * **não** exigimos maiúscula, número ou símbolo: essa regra produz
 * `Senha@123`, que é pior que `cachorro azul na janela`, e faz a pessoa
 * anotar a senha num papel.
 */

/**
 * As mais usadas do mundo, em inglês e em português, mais as que este
 * produto convida (`nutri*`, `dieta*`). Lista curta de propósito: é o que
 * cabe em código sem virar dependência, e pega a maioria esmagadora dos
 * casos reais. Uma checagem contra vazamentos de verdade (k-anonimato do
 * Have I Been Pwned) é chamada de rede a cada cadastro — fica registrada
 * como recomendação em `docs/SEGURANCA.md`, não como código aqui.
 */
const COMUNS = new Set([
  '123456', '1234567', '12345678', '123456789', '1234567890', '12345', '123123',
  'senha123', 'senhasenha', 'password', 'password1', 'password123', 'qwerty',
  'qwerty123', 'abc123456', 'iloveyou', 'admin123', 'administrador', 'brasil123',
  'flamengo', 'corinthians', 'palmeiras', 'gremio123', 'saopaulo',
  'nutricao', 'nutricionista', 'nutriapp', 'nutriapp123', 'dieta123', 'emagrecer',
  'deus1234', 'amor1234', 'familia123', 'teste123', 'mudar123', 'primeiroacesso',
]);

export const TAMANHO_MINIMO_DE_SENHA = 10;

/**
 * O que há de errado com esta senha, ou `null` se não há nada.
 *
 * A mensagem diz o que fazer, não acusa. A pessoa já está com pressa.
 */
export function problemaNaSenha(senha: string): string | null {
  const limpa = senha.trim();
  if (limpa.length < TAMANHO_MINIMO_DE_SENHA) {
    return `A senha precisa de pelo menos ${TAMANHO_MINIMO_DE_SENHA} caracteres. ` +
      'Três palavras que só você junta já servem.';
  }
  const normalizada = limpa.toLowerCase();
  if (COMUNS.has(normalizada)) {
    return 'Esta senha é uma das mais usadas do mundo e seria adivinhada. Escolha outra.';
  }
  // Repetição pura (`aaaaaaaaaa`) e sequência (`1234567890`) passam no
  // comprimento e não valem nada.
  if (/^(.)\1+$/.test(normalizada)) {
    return 'Uma senha com um caractere só repetido não protege nada. Escolha outra.';
  }
  return null;
}
