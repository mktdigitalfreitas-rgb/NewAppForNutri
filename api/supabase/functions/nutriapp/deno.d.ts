/**
 * O mínimo do Deno que esta função usa, declarado à mão.
 *
 * Por que existe: o arquivo da função roda no runtime do Supabase, não no
 * Node, e por isso ficava FORA do `tsconfig.json` do projeto — ou seja, fora
 * da régua. E é justamente ele que apaga os cinco cabeçalhos de endereço
 * (achado M3 de docs/SEGURANCA.md) e que escreve o `x-correlacao` depois do
 * laço (achado B3). Um erro de digitação ali devolve ao atacante a escolha do
 * balde de limite de taxa e NADA falha — foi assim que o defeito do `Buffer`
 * só apareceu em produção.
 *
 * Então o `tsconfig.edge.json` typecheca o arquivo, e isto aqui é o pedaço de
 * Deno que falta no Node. É propositalmente curto: não é um remendo dos tipos
 * oficiais, é o contrato que a função de fato usa. Se ela passar a usar outra
 * coisa do `Deno`, acrescente aqui — o compilador vai cobrar.
 */
declare namespace Deno {
  export const env: {
    get(chave: string): string | undefined;
  };
  export function serve(
    manipulador: (pedido: Request) => Response | Promise<Response>,
  ): unknown;
}
