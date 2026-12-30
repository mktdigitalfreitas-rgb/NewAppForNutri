/**
 * Quais endereços de navegador podem falar com esta API.
 *
 * **O que quebrou.** `CORS_ORIGIN` aceitava UM endereço. Quando o site passou
 * a ser servido pelo GitHub Pages, o endereço antigo (Netlify) foi
 * substituído e o site que já estava no ar parou de funcionar no mesmo
 * instante — sem erro na API, sem log: o navegador recusa a resposta sozinho.
 * Toda troca de hospedagem, todo ambiente de teste e toda pré-visualização
 * custavam um apagão.
 *
 * **A regra nova.** `CORS_ORIGIN` aceita uma LISTA separada por vírgula. O
 * cabeçalho `Access-Control-Allow-Origin` devolve **a origem que bateu**,
 * nunca a lista e nunca `*` — devolver a lista inteira é inválido, e `*`
 * abriria a API para qualquer site. Origem fora da lista não recebe cabeçalho
 * nenhum, e o navegador barra. Requisição sem `Origin` (o app no celular,
 * `curl`, outro servidor) também não recebe: CORS não é para ela.
 *
 * Fica em função pura porque é regra de acesso, e regra de acesso se testa
 * (`test/cors.test.ts`).
 */

/**
 * A lista configurada, limpa.
 *
 * Tolera espaço em volta, vírgula sobrando e barra no fim — `https://x.com/`
 * e `https://x.com` são a mesma origem para o navegador, que no cabeçalho
 * `Origin` manda sempre a forma sem barra.
 */
export function listaDeOrigens(bruto: string): string[] {
  return bruto
    .split(',')
    .map((origem) => normalizar(origem))
    .filter((origem) => origem.length > 0);
}

function normalizar(origem: string): string {
  const limpa = origem.trim().replace(/\/+$/, '');
  // Esquema e host não diferenciam maiúsculas; o resto de uma origem não
  // existe (origem é esquema + host + porta).
  return limpa.toLowerCase();
}

/**
 * A origem a devolver no cabeçalho, ou `null` quando não há nenhuma.
 *
 * Devolve o texto EXATO que a lista configurada traz para aquela origem, e
 * não o que o cliente mandou: assim um `Origin` com maiúsculas ou barra no
 * fim não vira um cabeçalho estranho na resposta.
 */
export function origemPermitida(
  permitidas: string[],
  origemDoPedido: string | string[] | undefined,
): string | null {
  if (typeof origemDoPedido !== 'string') return null;
  const pedida = normalizar(origemDoPedido);
  if (!pedida || pedida === 'null') return null;
  return permitidas.find((origem) => origem === pedida) ?? null;
}
