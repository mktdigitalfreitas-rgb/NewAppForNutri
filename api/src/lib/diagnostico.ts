/**
 * O motivo de um defeito, curto o bastante para caber numa resposta aberta e
 * limpo o bastante para caber nela sem contar nada de ninguém.
 *
 * ---------------------------------------------------------------------------
 * Por que isto existe
 * ---------------------------------------------------------------------------
 *
 * O `/health` engolia o erro. Em produção ele respondeu
 * `{"ok":false,"database":"erro","esquema":null}` durante horas com o banco
 * perfeitamente são, e o corpo não dizia O QUÊ tinha falhado — a mensagem só
 * ia para `app.log.error`, que naquele runtime não chega a lugar nenhum que
 * alguém leia. Vinte minutos de caça por um erro que o próprio instrumento
 * de diagnóstico tinha na mão e jogou fora.
 *
 * A resposta anterior a essa pergunta era "não dá, a mensagem do Postgres
 * carrega a máquina e o usuário do banco" — e está certa. A saída não é
 * calar: é **limpar**. Vai o nome da classe, o código (SQLSTATE, `ECONNREFUSED`)
 * e a mensagem com tudo que pareça endereço, usuário, arquivo ou e-mail
 * trocado por `[…]`.
 */

const TETO = 240;

/** Os pedaços que nunca podem sair numa resposta aberta. */
const APAGAR: Array<[RegExp, string]> = [
  // Cadeia de conexão inteira, com senha dentro.
  [/\b[a-z][a-z0-9+.-]*:\/\/\S+/gi, '[endereço]'],
  [/\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g, '[e-mail]'],
  // "for user \"postgres\"", "database \"nutriapp\"", "role postgres"
  [/\b(user|usuário|role|database|banco|host|servidor|schema)\b(\s+)("?[\w.$-]+"?)/gi, '$1$2[…]'],
  // Caminho absoluto de arquivo (o do servidor não é assunto de quem pergunta).
  [/(?<![\w.])\/(?:[\w.-]+\/){1,}[\w.-]*/g, '[caminho]'],
  // Endereço de rede, com ou sem porta.
  [/\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b/g, '[ip]'],
  // Nome de máquina com ponto (db.abcdefgh.supabase.co).
  [/\b(?:[a-z0-9-]+\.){2,}[a-z]{2,}\b/gi, '[máquina]'],
  // Valor de linha que o Postgres põe em `detail`: Key (email)=(fulana@…).
  [/\([^()]*\)=\([^()]*\)/g, '(…)=(…)'],
];

export interface MotivoDoDefeito {
  /** `Error`, `AggregateError`, `TypeError`… */
  classe: string;
  /** `ECONNREFUSED`, `42P01`, `undefined` quando o erro não traz código. */
  codigo: string | null;
  /** A mensagem, higienizada e cortada. */
  resumo: string;
}

/** Tira de um texto tudo que identifica máquina, conta, arquivo ou pessoa. */
export function higienizar(texto: string): string {
  let limpo = texto;
  for (const [padrao, troca] of APAGAR) limpo = limpo.replace(padrao, troca);
  limpo = limpo.replace(/\s+/g, ' ').trim();
  return limpo.length > TETO ? `${limpo.slice(0, TETO - 1)}…` : limpo;
}

export function motivoDoDefeito(erro: unknown): MotivoDoDefeito {
  if (!(erro instanceof Error)) {
    return { classe: typeof erro, codigo: null, resumo: higienizar(String(erro)) };
  }
  const bruto = erro as unknown as Record<string, unknown>;
  const codigo = bruto.code ?? bruto.errno ?? null;
  return {
    classe: erro.name,
    codigo: codigo === null || codigo === undefined ? null : String(codigo),
    resumo: higienizar(erro.message),
  };
}
