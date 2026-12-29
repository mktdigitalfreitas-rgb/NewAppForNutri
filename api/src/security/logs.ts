/**
 * O que pode ir para o log do servidor quando um erro escapa.
 *
 * Nasceu de uma coisa que eu vi no ataque local da Rodada 3, e que nenhum
 * teste pegava. Gravar duas refeições com a mesma foto estourava o `UNIQUE`
 * de `meal_logs.photo_file`, o erro do Postgres caía no tradutor genérico, e
 * o log do servidor recebia:
 *
 * ```
 * "msg":"erro não tratado" … "Key (photo_file)=(0a62159f-…-….png) already exists"
 * ```
 *
 * O corpo da resposta estava certo (genérico, sem SQL). O problema era o
 * **log**: o nome do arquivo é a chave que dá acesso à imagem da paciente
 * (§4/A2 de `docs/SEGURANCA.md`), e o log do servidor é lido por quem tem o
 * painel da hospedagem, fica retido por semanas e sai do nosso controle.
 * O mesmo campo `detail` do Postgres diria `Key (email)=(fulana@…)` numa
 * violação de unicidade de e-mail.
 *
 * A causa concreta foi corrigida na rota (a refeição duplicada agora é 400
 * antes de chegar ao banco). Isto aqui é a defesa que não depende de a rota
 * estar certa: **nenhum** erro de banco leva valor de linha para o log, hoje
 * ou na próxima tabela com restrição.
 *
 * O que sobrevive: a classe do erro, a mensagem (que no Postgres nomeia a
 * restrição, não o valor), o código SQLSTATE, a tabela e a pilha. É o
 * suficiente para diagnosticar; já tive de diagnosticar com menos.
 */

/** Campos do erro do `pg` que carregam VALOR de linha. Nunca vão para o log. */
const CAMPOS_COM_DADO = [
  'detail',
  'where',
  'internalQuery',
  'query',
  'parameters',
  'values',
  'row',
] as const;

export function erroParaLog(erro: unknown): unknown {
  if (!(erro instanceof Error)) {
    // Nem tudo que é lançado é um Error. Só o tipo, para não copiar um
    // objeto inteiro de origem desconhecida para dentro do log.
    return { type: typeof erro };
  }

  const bruto = erro as unknown as Record<string, unknown>;
  const limpo: Record<string, unknown> = {
    name: erro.name,
    message: erro.message,
    stack: erro.stack,
  };
  for (const campo of ['code', 'statusCode', 'constraint', 'table', 'schema', 'severity']) {
    if (bruto[campo] !== undefined) limpo[campo] = bruto[campo];
  }
  for (const campo of CAMPOS_COM_DADO) {
    if (bruto[campo] !== undefined) limpo[campo] = '[omitido]';
  }
  return limpo;
}
