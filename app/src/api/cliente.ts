import { API_URL } from './config';

/**
 * Cliente da API.
 *
 * Duas responsabilidades, e nada além:
 *
 *  1. Mandar o token quando existe.
 *  2. Transformar erro em mensagem que dá para mostrar na tela. A API já
 *     devolve `{ error, message }` com a mensagem em português e sem jargão,
 *     então o app a repassa em vez de inventar texto próprio. O que ele
 *     acrescenta é o caso em que a API não respondeu nada — aí a culpa é da
 *     rede, e o aviso tem de dizer isso, não "erro inesperado".
 */

export class ErroDaApi extends Error {
  constructor(
    readonly status: number,
    readonly codigo: string,
    message: string,
    readonly campo?: string | null,
  ) {
    super(message);
    this.name = 'ErroDaApi';
  }

  /** A sessão caiu: quem chamou deve levar de volta para a tela de entrada. */
  get sessaoExpirou(): boolean {
    return this.status === 401;
  }
}

export class ErroDeRede extends Error {
  constructor() {
    super(
      'Não conseguimos falar com o servidor. Confira a sua conexão e tente de novo.',
    );
    this.name = 'ErroDeRede';
  }
}

export interface OpcoesDaChamada {
  /**
   * O crachá da sessão. Os três valores possíveis NÃO querem dizer a mesma
   * coisa, e a diferença é o que impede uma chamada autenticada de sair
   * anônima:
   *
   *   string      há sessão: vai no cabeçalho `Authorization`;
   *   `''`/`null` a chamada EXIGE sessão e não há: recusada aqui, sem rede;
   *   ausente     a chamada é pública (`/auth/login`, `/auth/register`…):
   *               sai mesmo sem cabeçalho, que é o que se espera dela.
   */
  token?: string | null;
  corpo?: unknown;
  metodo?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  /**
   * Em segundos. A análise de foto é lenta, então ela pede mais (90); a
   * confirmação da sessão na abertura pede menos (8), porque ninguém está
   * esperando por ela.
   *
   * O padrão era **20 s**, e era demais: é mais tempo do que qualquer pessoa
   * passa olhando uma tela parada antes de concluir que o app travou. Numa
   * rede que vai mal, acertar em 18 s e falhar em 12 s dão na mesma para quem
   * está olhando — e falhar mostra o aviso com o botão "Tentar de novo", que
   * ao menos é uma saída.
   */
  tempoLimite?: number;
}

export async function chamarApi<T>(caminho: string, opcoes: OpcoesDaChamada = {}): Promise<T> {
  const { token, corpo, metodo = 'GET', tempoLimite = 12 } = opcoes;

  // Token vazio é o que `useToken` devolve numa tela protegida sem sessão —
  // durante o instante entre sair da conta e a entrada aparecer. `null` é o
  // mesmo caso visto de outro ângulo: é o que `useSessao().token` vale antes
  // de a sessão ser lida do aparelho. Os dois são recusados aqui, sem rede:
  //
  //  - poupa uma ida ao servidor que só poderia voltar 401;
  //  - e impede que uma chamada que PRECISA de sessão saia anônima.
  //
  // O que este guarda NÃO faz, apesar do que dizia aqui antes: ele não evita
  // o apagamento da sessão e do cache. O erro que ele levanta tem status 401,
  // e `ErroDaApi.sessaoExpirou` é exatamente `status === 401` — então, se
  // alguém entregar este erro ao `useTrataErro` (src/estado/sessao.tsx), o
  // efeito é o mesmo de um 401 do servidor: `sessaoExpirou()` e volta para a
  // entrada. O que salva hoje é o único caminho que chega aqui com token
  // vazio engolir o erro em vez de repassá-lo.
  //
  // Portanto: quem fizer uma chamada nova com token possivelmente vazio tem
  // de tratar `codigo === 'sem_sessao'` à parte, e não jogar em `useTrataErro`.
  //
  // `undefined` NÃO entra aqui de propósito: é como a entrada, o cadastro e
  // a troca de senha chamam a API, e são rotas públicas. Transformar
  // `undefined` em erro de sessão derrubaria o login.
  if (token === '' || token === null) {
    throw new ErroDaApi(401, 'sem_sessao', 'A sua sessão expirou. Entre novamente.');
  }

  const controle = new AbortController();
  const relogio = setTimeout(() => controle.abort(), tempoLimite * 1000);

  let resposta: Response;
  try {
    resposta = await fetch(`${API_URL}${caminho}`, {
      method: metodo,
      headers: {
        ...(corpo === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }),
      signal: controle.signal,
    });
  } catch {
    // Inclui o tempo esgotado: para quem está olhando a tela, não falar com o
    // servidor e o servidor demorar demais são a mesma coisa.
    throw new ErroDeRede();
  } finally {
    clearTimeout(relogio);
  }

  if (resposta.status === 204) return undefined as T;

  let dados: unknown;
  try {
    dados = await resposta.json();
  } catch {
    if (resposta.ok) return undefined as T;
    throw new ErroDaApi(
      resposta.status,
      'resposta_invalida',
      'O servidor respondeu de um jeito que não entendemos. Tente de novo em instantes.',
    );
  }

  if (!resposta.ok) {
    const erro = dados as { error?: string; message?: string; field?: string | null };
    throw new ErroDaApi(
      resposta.status,
      erro.error ?? 'erro',
      erro.message ?? 'Algo deu errado. Tente de novo em instantes.',
      erro.field ?? null,
    );
  }

  return dados as T;
}

/** A mensagem a mostrar para qualquer erro, sem o app precisar saber o tipo. */
export function mensagemDoErro(erro: unknown): string {
  if (erro instanceof ErroDaApi || erro instanceof ErroDeRede) return erro.message;
  if (erro instanceof Error && erro.message) return erro.message;
  return 'Algo deu errado. Tente de novo em instantes.';
}
