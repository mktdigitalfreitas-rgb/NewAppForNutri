/**
 * As mensagens de validação, em português do Brasil e sem jargão.
 *
 * ---------------------------------------------------------------------------
 * O que isto conserta
 * ---------------------------------------------------------------------------
 *
 * O tradutor de erros devolve `issues[0].message` cru para o aplicativo, e o
 * padrão do Zod é inglês de programador. O fiscal pegou isto numa resposta
 * de verdade:
 *
 * ```json
 * { "error": "validation_error",
 *   "message": "Too big: expected string to have <=80 characters" }
 * ```
 *
 * O aplicativo mostra essa frase na tela, para um paciente. A regra do
 * projeto é clara — o app SEMPRE recebe a mensagem em português e sem jargão
 * —, e aqui ela estava sendo furada por omissão, não por decisão.
 *
 * ---------------------------------------------------------------------------
 * Por que um mapa próprio, e não `z.locales.ptBR()`
 * ---------------------------------------------------------------------------
 *
 * O `ptBR` do Zod resolve o idioma e não resolve o jargão: ele diz
 * "Entrada inválida: esperava um texto, recebeu um valor \"undefined\"" e
 * "Grande demais: esperava que o vetor tivesse <= 2 elementos". Isso é a
 * mesma frase de programador, traduzida. Quem lê é a nutricionista no meio
 * de um atendimento, ou o paciente no ônibus.
 *
 * Então: frases nossas para os casos que de fato acontecem numa API de
 * formulário, e o `ptBR` como rede para o resto. Um `message` escrito à mão
 * no esquema continua ganhando de tudo isto — é assim que o Zod resolve, e é
 * o que queremos: quem escreveu a regra sabe explicá-la melhor.
 */
import { z } from 'zod';

/** "o campo" por padrão; `"telefone"` quando o caminho é conhecido. */
function alvo(caminho: PropertyKey[] | undefined): string {
  if (!caminho || caminho.length === 0) return 'o valor enviado';
  const nome = caminho[caminho.length - 1];
  return typeof nome === 'number' ? `o item ${nome + 1}` : `"${String(nome)}"`;
}

const COISA: Record<string, string> = {
  string: 'um texto',
  number: 'um número',
  int: 'um número inteiro',
  bigint: 'um número inteiro',
  boolean: 'sim ou não',
  date: 'uma data',
  array: 'uma lista',
  object: 'um conjunto de campos',
  null: 'nada',
  undefined: 'nada',
};

const UNIDADE: Record<string, [string, string]> = {
  string: ['caractere', 'caracteres'],
  array: ['item', 'itens'],
  set: ['item', 'itens'],
  file: ['byte', 'bytes'],
};

const quantos = (origem: string | undefined, n: number): string => {
  const par = UNIDADE[origem ?? ''] ?? ['', ''];
  const palavra = n === 1 ? par[0] : par[1];
  return palavra ? `${n} ${palavra}` : String(n);
};

const FORMATO: Record<string, string> = {
  email: 'Esse e-mail não parece válido. Confira se faltou alguma letra ou o @.',
  url: 'Esse endereço não parece válido. Ele precisa começar com https://.',
  uuid: 'Esse código não está no formato esperado.',
  date: 'Essa data não está no formato esperado (AAAA-MM-DD).',
  time: 'Esse horário não está no formato esperado (HH:MM).',
  datetime: 'Essa data e hora não estão no formato esperado.',
};

/**
 * O mapa de erros do Zod, em português de gente.
 *
 * Instalado uma vez, na subida (`instalarMensagensEmPortugues`). Vale para
 * TODO parse do processo — rotas, scripts, automações —, que é o que se quer:
 * uma mensagem que escapa em inglês escapa pela validação que ninguém lembrou
 * de olhar.
 */
export function mensagemEmPortugues(issue: z.core.$ZodRawIssue): string | undefined {
  const onde = alvo(issue.path as PropertyKey[] | undefined);

  switch (issue.code) {
    case 'invalid_type': {
      const esperado = COISA[String(issue.expected)] ?? 'outro tipo de valor';
      if (issue.input === undefined || issue.input === null) {
        return `Faltou preencher ${onde}.`;
      }
      return `${onde[0]?.toUpperCase()}${onde.slice(1)} precisa ser ${esperado}.`;
    }
    case 'too_big': {
      const maximo = Number(issue.maximum);
      if (issue.origin === 'string' || issue.origin === 'array' || issue.origin === 'set') {
        return `${onde[0]?.toUpperCase()}${onde.slice(1)} passou do limite: no máximo ${quantos(
          String(issue.origin),
          maximo,
        )}.`;
      }
      return `${onde[0]?.toUpperCase()}${onde.slice(1)} precisa ser ${
        issue.inclusive === false ? 'menor que' : 'no máximo'
      } ${maximo}.`;
    }
    case 'too_small': {
      const minimo = Number(issue.minimum);
      if (minimo === 1 && (issue.origin === 'string' || issue.origin === 'array')) {
        return `Faltou preencher ${onde}.`;
      }
      if (issue.origin === 'string' || issue.origin === 'array' || issue.origin === 'set') {
        return `${onde[0]?.toUpperCase()}${onde.slice(1)} está curto demais: ` +
          `no mínimo ${quantos(String(issue.origin), minimo)}.`;
      }
      return `${onde[0]?.toUpperCase()}${onde.slice(1)} precisa ser ${
        issue.inclusive === false ? 'maior que' : 'no mínimo'
      } ${minimo}.`;
    }
    case 'invalid_format': {
      const pronto = FORMATO[String((issue as { format?: string }).format)];
      if (pronto) return pronto;
      return `${onde[0]?.toUpperCase()}${onde.slice(1)} não está no formato esperado.`;
    }
    case 'invalid_value': {
      const opcoes = (issue as { values?: unknown[] }).values ?? [];
      if (opcoes.length === 0) return `${onde} não é um valor aceito.`;
      if (opcoes.length === 1) return `${onde[0]?.toUpperCase()}${onde.slice(1)} só aceita ${String(opcoes[0])}.`;
      return (
        `${onde[0]?.toUpperCase()}${onde.slice(1)} só aceita: ` +
        `${opcoes.map((valor) => String(valor)).join(', ')}.`
      );
    }
    case 'unrecognized_keys': {
      const chaves = (issue as { keys?: string[] }).keys ?? [];
      return `Veio campo que não existe neste pedido: ${chaves.join(', ')}.`;
    }
    case 'not_multiple_of':
      return `${onde[0]?.toUpperCase()}${onde.slice(1)} precisa ser múltiplo de ${String(
        (issue as { divisor?: unknown }).divisor,
      )}.`;
    default:
      // `invalid_union`, `custom` e o que o Zod inventar amanhã caem na rede
      // em português do próprio Zod — traduzido, ainda que com jargão. Melhor
      // isso do que inglês.
      return undefined;
  }
}

let instalado = false;

/**
 * Liga o mapa. Idempotente de propósito: os testes constroem a aplicação
 * dezenas de vezes no mesmo processo.
 */
export function instalarMensagensEmPortugues(): void {
  if (instalado) return;
  instalado = true;
  const rede = z.locales.ptBR().localeError;
  z.config({
    customError: (issue) => mensagemEmPortugues(issue) ?? rede(issue),
  });
}
