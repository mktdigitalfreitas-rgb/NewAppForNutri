/**
 * A chave que o limitador de taxa usa para contar requisições.
 *
 * ## O defeito que isto corrige
 *
 * A versão anterior, em `src/app.ts`, montava a chave com os últimos 24
 * caracteres do cabeçalho `Authorization`:
 *
 * ```ts
 * const header = request.headers.authorization;
 * return header ? `tok:${header.slice(-24)}` : `ip:${request.ip}`;
 * ```
 *
 * A intenção era boa — contar por usuário logado, para um consultório
 * inteiro atrás de um único IP não dividir a mesma cota. Mas o cabeçalho é
 * escrito pelo cliente, e **nada ali era verificado**. Quem quisesse uma
 * cota nova a cada requisição só precisava trocar um caractere no fim de um
 * token inventado: cada valor diferente abria um balde novo, e o teto de 300
 * por minuto deixava de existir. Medido em
 * `test/security/limites.test.ts`: com o mesmo cabeçalho o contador anda
 * (99999, 99998, 99997); variando o cabeçalho ele fica parado em 99999.
 *
 * Sem limite de taxa, `POST /auth/login` aceita tentativas de senha à
 * vontade (a senha mínima é de 6 caracteres e não há bloqueio por conta), e
 * `POST /auth/register-patient` aceita tentativas de PIN à vontade — e o PIN
 * tem 4 dígitos, 10 mil combinações.
 *
 * ## A correção
 *
 * A chave por usuário só vale quando o crachá é VERDADEIRO. O token é
 * conferido aqui, com o mesmo segredo que as rotas usam; se a assinatura não
 * fecha (ou se não há token), a contagem cai para o IP. Um atacante não
 * consegue mais abrir baldes novos, porque não consegue assinar.
 *
 * Fica num arquivo só, e não embutido no `buildApp`, para ser testável
 * diretamente e para não ser "quase igual" em dois lugares.
 */
import type { FastifyRequest } from 'fastify';

/** O `sub` que o token carrega, quando o token é legítimo. */
interface Cracha {
  sub?: unknown;
}

/**
 * Devolve o balde de contagem desta requisição.
 *
 * - token válido  → `u:<id do usuário>`  (cota por pessoa)
 * - sem token, ou token inválido → `ip:<endereço>`
 *
 * O endereço não vem de `request.ip` — ver `enderecoDoCliente` logo abaixo
 * e o achado M3 de `docs/SEGURANCA.md`.
 */
export function chaveDeLimite(request: FastifyRequest): string {
  const cabecalho = request.headers.authorization;
  const token = cabecalho?.startsWith('Bearer ') ? cabecalho.slice(7).trim() : '';

  if (token !== '') {
    try {
      // Mesmo segredo e mesmas regras das rotas: um token que não fecha aqui
      // também não entraria em `requireAuth`.
      const cracha = request.server.jwt.verify<Cracha>(token);
      const sub = cracha?.sub;
      if (typeof sub === 'number' || typeof sub === 'string') return `u:${sub}`;
    } catch {
      // Token inventado, expirado ou assinado por outro servidor: não ganha
      // balde próprio. Cai para o IP, junto com quem não mandou token.
    }
  }

  return `ip:${enderecoDoCliente(request)}`;
}

/**
 * O endereço de quem está chamando, do jeito menos falsificável possível
 * aqui (achado M3).
 *
 * `request.ip` é o que o Fastify deduz, e com `trustProxy` ligado ele adota
 * o **primeiro** valor do `X-Forwarded-For` — que é justamente o único que o
 * cliente escreve. A função de borda repassa todo cabeçalho do cliente para
 * dentro da requisição interna, então `X-Forwarded-For: 1.2.3.4` vindo de um
 * atacante virava o `request.ip` dele, e o balde de IP passava a ser
 * escolhido por quem estava sendo limitado.
 *
 * A convenção do cabeçalho é `cliente, proxy1, proxy2…`: cada salto
 * ACRESCENTA no fim o endereço que ele próprio observou. O último valor é,
 * portanto, o que o proxy mais próximo de nós viu — o único que o cliente
 * não consegue escolher. É esse que usamos.
 *
 * Isso não é perfeito, e o limite da afirmação está registrado em
 * `docs/SEGURANCA.md`: se a infraestrutura à nossa frente NÃO acrescentar
 * nada ao cabeçalho, o último valor volta a ser o do cliente. Confirmar isso
 * exige medir em produção, o que depende do aval do dono. O que esta função
 * garante hoje é que o desvio trivial — mandar um `X-Forwarded-For`
 * inventado e ganhar cota nova a cada requisição — deixou de funcionar, e
 * que a escolha não piora nada no caso em que não há proxy nenhum.
 */
export function enderecoDoCliente(request: FastifyRequest): string {
  const bruto = request.headers['x-forwarded-for'];
  const cadeia = Array.isArray(bruto) ? bruto.join(',') : bruto;
  if (typeof cadeia === 'string' && cadeia.trim() !== '') {
    const saltos = cadeia.split(',').map((parte) => parte.trim()).filter(Boolean);
    const ultimo = saltos[saltos.length - 1];
    if (ultimo) return ultimo;
  }
  return request.ip;
}
