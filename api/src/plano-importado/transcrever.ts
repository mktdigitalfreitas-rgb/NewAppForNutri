/**
 * De linhas de PDF para um RASCUNHO de plano alimentar.
 *
 * ===========================================================================
 * As três regras que mandam neste arquivo
 * ===========================================================================
 *
 * **1. O resultado é rascunho. Sempre.** Nada do que sai daqui entra em vigor
 * sozinho: a nutricionista revisa e aprova. Este formato é de um consultório,
 * e o próximo PDF será diferente. Errar calado aqui é errar na comida de um
 * paciente.
 *
 * **2. Nada de adivinhação silenciosa.** O que não foi entendido sai como não
 * entendido, com o trecho original do PDF do lado, para a pessoa corrigir.
 * Uma linha jogada fora é pior que uma linha marcada em vermelho: a primeira
 * ninguém vê faltar.
 *
 * **3. A âncora é a FORMA, nunca a marca.** O PDF pode vir de outro
 * consultório — provavelmente o mesmo programa, clínicas diferentes. Então
 * nada aqui olha para logotipo, nome, telefone, e-mail ou posição absoluta.
 * O que se reconhece é o que se repete em qualquer plano desse feitio: um
 * título maior abrindo uma variante, um horário, um nome de refeição em
 * caixa alta, uma seção recuada, itens mais recuados ainda, e o "ou"
 * ligando equivalentes.
 *
 * ===========================================================================
 * O que é um plano, neste formato
 * ===========================================================================
 *
 *     DIA A DIA OPÇÃO 1                     ← variante (dia inteiro alternativo)
 *       07:30  CAFÉ DA MANHÃ                ← refeição, com horário
 *         • 1 pao frances (50 g) ou 2 fatias de pão de forma (50 g)
 *                                           ↑ UM item com DOIS equivalentes
 *       12:00  ALMOÇO
 *         ENTRADA                           ← seção dentro da refeição
 *         • 12 colheres de feijão (180 g)
 *         • SALADA A VONTADE                ← item sem quantidade
 *         SOBREMESA
 *         • 2 colheres de doce de leite (38 g)
 *
 * O conjunto de equivalentes é o coração do plano: perdê-lo é perder o
 * plano. Por isso ele é estrutura (`opcoes[]`), e não texto corrido.
 */
import type { Linha } from './colunas.js';

export interface OpcaoDoItem {
  /** O texto do equivalente, como está no PDF. */
  descricao: string;
  /** Gramas, quando o PDF as declara entre parênteses ou em "100g de …". */
  gramas: number | null;
  /** A medida caseira ("2 escumadeiras médias cheias"), quando dá para isolar. */
  medida: string | null;
  /**
   * Os "OU" de DENTRO dos parênteses — `(acém OU musculo OU file mignon)`.
   * Não são equivalentes do item: são variações do mesmo equivalente, e
   * misturá-los com `opcoes` inventaria escolhas que o plano não deu.
   */
  variacoes: string[];
}

export interface ItemDoPlano {
  /** O texto cru do PDF, junto, para conferir a transcrição contra a fonte. */
  original: string;
  opcoes: OpcaoDoItem[];
  /** "SALADA A VONTADE", "REFEIÇÃO LIVRE !!!!!": sem quantidade, de propósito. */
  semQuantidade: boolean;
  /** Falso quando a linha não virou nada reconhecível. A tela pinta isso. */
  entendido: boolean;
  /** A página do PDF de onde o item veio, para conferir contra a fonte. */
  pagina?: number;
}

export interface SecaoDaRefeicao {
  /** `null` = os itens que vêm antes de qualquer seção nomeada. */
  nome: string | null;
  itens: ItemDoPlano[];
}

export interface RefeicaoDoPlano {
  nome: string;
  /** `HH:MM`, ou `null` quando o PDF não traz horário. */
  horario: string | null;
  secoes: SecaoDaRefeicao[];
  /** O bloco "Notas", que é texto e não item. */
  notas: string[];
}

export interface VarianteDoPlano {
  nome: string;
  refeicoes: RefeicaoDoPlano[];
}

export interface TrechoNaoEntendido {
  trecho: string;
  pagina: number;
  motivo: string;
}

export interface RascunhoDoPlano {
  variantes: VarianteDoPlano[];
  /**
   * As linhas de cabeçalho de cada coluna/página: marca do consultório,
   * contato, nome e idade de quem o documento diz ser. **Não é plano**, e é
   * separado aqui para não virar item de refeição — foi o que acontecia: o
   * telefone do consultório, que fica no alto da coluna da direita, entrava
   * colado no último item da coluna da esquerda.
   */
  linhasDeCabecalho: Linha[];
  naoEntendido: TrechoNaoEntendido[];
  /** Quantas linhas do PDF viraram alguma coisa, e quantas havia. */
  linhasLidas: number;
  linhasAproveitadas: number;
}

// ---------------------------------------------------------------------------
// Reconhecimento de forma

const HORARIO = /^(\d{1,2})\s*[:h]\s*(\d{2})\b/;
const MARCADOR = /^[•▪◦‣·*\u2022\u25cf\u25aa\u2219-]\s*/;

/**
 * As palavras que nomeiam seção neste feitio de plano.
 *
 * **Isto é ajuda, não âncora.** A decisão principal é o RECUO: seção fica
 * entre o nome da refeição e os itens. A lista existe porque um plano de uma
 * página só pode não ter recuo suficiente para decidir, e porque errar uma
 * seção é barato (ela vira item e aparece na revisão) enquanto perdê-la é
 * caro. Acrescentar palavra aqui é seguro; depender só daqui, não.
 */
const PALAVRAS_DE_SECAO = [
  'entrada', 'prato principal', 'principal', 'sobremesa', 'acompanhamento',
  'guarnicao', 'bebida', 'notas', 'nota', 'obs', 'observacoes', 'observacao',
  'opcional', 'ceia', 'extra', 'extras', 'suplementos', 'suplemento',
];

const semAcento = (texto: string): string =>
  texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const ehSecao = (texto: string): boolean => {
  const limpo = semAcento(texto).toLowerCase().replace(/[^a-z ]/g, '').trim();
  return PALAVRAS_DE_SECAO.includes(limpo);
};

/** Caixa alta de verdade: tem letras e nenhuma minúscula. */
function ehCaixaAlta(texto: string): boolean {
  const letras = texto.replace(/[^A-Za-zÀ-ÿ]/g, '');
  if (letras.length < 2) return false;
  return letras === letras.toUpperCase();
}

/** O tamanho de corpo do documento: o mais frequente, ponderado por letras. */
function tamanhoDoCorpo(linhas: Linha[]): number {
  const contagem = new Map<number, number>();
  for (const linha of linhas) {
    const chave = Math.round(linha.tamanho * 2) / 2;
    contagem.set(chave, (contagem.get(chave) ?? 0) + linha.texto.length);
  }
  let melhor = 10;
  let maior = -1;
  for (const [tamanho, peso] of contagem) {
    if (peso > maior) {
      maior = peso;
      melhor = tamanho;
    }
  }
  return melhor;
}

// ---------------------------------------------------------------------------
// A transcrição

export function transcreverPlano(linhas: Linha[]): RascunhoDoPlano {
  const uteis = linhas.filter((linha) => linha.texto.trim().length > 0);
  const corpo = tamanhoDoCorpo(uteis);

  const abreRefeicao = (linha: Linha): boolean =>
    !MARCADOR.test(linha.texto.trim()) && HORARIO.test(linha.texto.trim());

  const pareceTitulo = (linha: Linha): boolean =>
    !MARCADOR.test(linha.texto.trim()) &&
    linha.tamanho >= corpo * 1.3 &&
    linha.texto.trim().replace(MARCADOR, '').length <= 60;

  /**
   * O cabeçalho é separado POR COLUNA, antes de qualquer outra coisa.
   *
   * Tudo que vem acima do primeiro título de variante (ou da primeira
   * refeição) de uma coluna é cabeçalho de documento: marca, contato, nome e
   * idade de quem o PDF diz ser. Sem este corte, o telefone escrito no alto
   * da coluna da direita entrava como continuação do último item da coluna
   * da esquerda — e virava comida.
   */
  const blocos = new Map<string, Linha[]>();
  for (const linha of uteis) {
    const chave = `${linha.pagina}:${linha.coluna}`;
    const bloco = blocos.get(chave);
    if (bloco) bloco.push(linha);
    else blocos.set(chave, [linha]);
  }

  /**
   * Letra grande NÃO basta para ser título de variante.
   *
   * O nome do consultório no alto da primeira página também é grande, e na
   * primeira versão ele virava uma variante chamada "CLÍNICA RAIZ" com o
   * telefone dentro. O que distingue um do outro é o que vem DEPOIS: um
   * título de variante é seguido por uma refeição; uma marca, não.
   */
  const titulos = new Set<Linha>();
  for (const bloco of blocos.values()) {
    for (let i = 0; i < bloco.length; i += 1) {
      const linha = bloco[i]!;
      if (!pareceTitulo(linha)) continue;
      for (let j = i + 1; j < bloco.length; j += 1) {
        const seguinte = bloco[j]!;
        if (pareceTitulo(seguinte)) break;
        if (abreRefeicao(seguinte)) {
          titulos.add(linha);
          break;
        }
      }
    }
  }
  const ehTitulo = (linha: Linha): boolean => titulos.has(linha);

  const linhasDeCabecalho: Linha[] = [];
  const doPlano: Array<{ linhas: Linha[] }> = [];
  for (const bloco of blocos.values()) {
    const comeco = bloco.findIndex((linha) => ehTitulo(linha) || abreRefeicao(linha));
    if (comeco < 0) {
      linhasDeCabecalho.push(...bloco);
      continue;
    }
    linhasDeCabecalho.push(...bloco.slice(0, comeco));
    doPlano.push({ linhas: bloco.slice(comeco) });
  }

  const variantes: VarianteDoPlano[] = [];
  const naoEntendido: TrechoNaoEntendido[] = [];
  let aproveitadas = 0;

  let variante: VarianteDoPlano | undefined;
  let refeicao: RefeicaoDoPlano | undefined;
  let secao: SecaoDaRefeicao | undefined;
  let emNotas = false;
  /** O recuo dos itens da refeição corrente: quem está nele começa item. */
  let recuoDosItens = Infinity;
  /** O último item aberto, para as linhas de continuação. */
  let aberto: { linhas: string[]; pagina: number } | null = null;

  const fecharItem = (): void => {
    const alvo = secao;
    const pendente = aberto;
    aberto = null;
    if (!pendente || !alvo) return;
    const original = pendente.linhas.join(' ').replace(/\s+/g, ' ').trim();
    if (original.length === 0) return;
    alvo.itens.push({ ...montarItem(original), pagina: pendente.pagina });
  };

  const abrirVariante = (nome: string): void => {
    fecharItem();
    const nova: VarianteDoPlano = { nome, refeicoes: [] };
    variantes.push(nova);
    variante = nova;
    refeicao = undefined;
    secao = undefined;
    emNotas = false;
    recuoDosItens = Infinity;
  };

  const abrirRefeicao = (nome: string, horario: string | null): void => {
    fecharItem();
    if (!variante) abrirVariante(NOME_PADRAO_DA_VARIANTE);
    const nova: RefeicaoDoPlano = { nome, horario, secoes: [], notas: [] };
    variante!.refeicoes.push(nova);
    refeicao = nova;
    secao = undefined;
    emNotas = false;
    recuoDosItens = Infinity;
  };

  const abrirSecao = (nome: string | null): void => {
    fecharItem();
    if (!refeicao) return;
    const nova: SecaoDaRefeicao = { nome, itens: [] };
    refeicao.secoes.push(nova);
    secao = nova;
    recuoDosItens = Infinity;
  };

  for (const bloco of doPlano) {
    // Troca de coluna fecha o item aberto: a coluna seguinte começa do zero.
    fecharItem();
    for (const linha of bloco.linhas) {
      const texto = linha.texto.trim();
      const comMarcador = MARCADOR.test(texto);
      const semMarcador = texto.replace(MARCADOR, '').trim();

      // --- Título de variante: um corpo visivelmente maior, sem marcador.
      if (ehTitulo(linha)) {
        abrirVariante(semMarcador);
        aproveitadas += 1;
        continue;
      }

      // --- Refeição: começa com horário, ou é caixa alta logo depois de um.
      const horario = HORARIO.exec(semMarcador);
      if (!comMarcador && horario) {
        const nome = semMarcador.slice(horario[0].length).trim();
        const hora = `${horario[1]!.padStart(2, '0')}:${horario[2]}`;
        abrirRefeicao(nome, hora);
        aproveitadas += 1;
        continue;
      }
      if (refeicao && refeicao.nome === '' && !comMarcador && ehCaixaAlta(semMarcador)) {
        refeicao.nome = semMarcador;
        aproveitadas += 1;
        continue;
      }

      // --- Seção nomeada dentro da refeição.
      if (!comMarcador && refeicao && ehSecao(semMarcador)) {
        const nome = semMarcador.replace(/[:\s]+$/, '');
        if (semAcento(nome).toLowerCase().startsWith('nota')) {
          fecharItem();
          emNotas = true;
          secao = undefined;
          aproveitadas += 1;
          continue;
        }
        abrirSecao(nome);
        aproveitadas += 1;
        continue;
      }

      // --- Dentro de "Notas": texto corrido, não item.
      if (emNotas && refeicao) {
        refeicao.notas.push(semMarcador);
        aproveitadas += 1;
        continue;
      }

      // --- Daqui para baixo é item (ou continuação de item).
      if (!refeicao) {
        naoEntendido.push({
          trecho: texto,
          pagina: linha.pagina,
          motivo: 'apareceu antes de qualquer refeição, e não parece cabeçalho',
        });
        continue;
      }
      if (!secao) abrirSecao(null);

      if (recuoDosItens === Infinity) recuoDosItens = linha.x;
      if (comMarcador) recuoDosItens = Math.min(recuoDosItens, linha.x);

      const ultimaLinhaAberta = aberto?.linhas[aberto.linhas.length - 1] ?? '';
      const continuacao =
        aberto !== null &&
        !comMarcador &&
        (linha.x > recuoDosItens + 2 ||
          /^[a-zà-ÿ(]/.test(semMarcador) ||
          /\b(ou|OU|e|de|com)$/.test(ultimaLinhaAberta));

      if (continuacao) {
        aberto!.linhas.push(semMarcador);
      } else {
        fecharItem();
        aberto = { linhas: [semMarcador], pagina: linha.pagina };
      }
      aproveitadas += 1;
    }
  }
  fecharItem();

  for (const v of variantes) {
    for (const r of v.refeicoes) {
      for (const s of r.secoes) {
        for (const item of s.itens) {
          if (!item.entendido) {
            naoEntendido.push({
              trecho: item.original,
              pagina: item.pagina ?? 0,
              motivo: 'não consegui separar o alimento da quantidade',
            });
          }
        }
      }
    }
  }

  return {
    variantes: variantes.filter((v) => v.refeicoes.length > 0),
    linhasDeCabecalho,
    naoEntendido,
    linhasLidas: uteis.length,
    linhasAproveitadas: aproveitadas,
  };
}

export const NOME_PADRAO_DA_VARIANTE = 'Plano';

// ---------------------------------------------------------------------------
// O item, e os equivalentes

/**
 * `\b` NÃO funciona aqui, e essa foi uma pegadinha cara de ver.
 *
 * Em JavaScript, `à` não é caractere de palavra, então `\bà vontade` nunca
 * casa com "VERDURAS À VONTADE" — e o item mais comum de um plano (a salada
 * liberada) ia para a pilha de "não entendi". Por isso o texto é comparado
 * SEM ACENTO, que é o mesmo caminho que o resto deste arquivo usa.
 */
const SEM_QUANTIDADE = /(?:^|\s)(a\s+vontade|livre|liberad[ao]s?)(?:\s|$|[!.,;])/i;

/**
 * Parte o item nos equivalentes ligados por "ou" — **só fora de parênteses**.
 *
 * Esta distinção é o ponto mais delicado do arquivo. No plano real convivem
 * duas coisas escritas igual:
 *
 *   `… arroz (170 g) ou 4 colheres de arroz cheias …`   → DOIS equivalentes
 *   `… carne magra (acém OU musculo OU patinho)`        → UM equivalente,
 *                                                         com três variações
 *
 * Tratar as duas do mesmo jeito inventaria escolhas que o plano não deu — e
 * "escolha que o plano não deu" é, na prática, comida a mais.
 */
export function separarEquivalentes(texto: string): string[] {
  const partes: string[] = [];
  let atual = '';
  let profundidade = 0;
  let i = 0;
  while (i < texto.length) {
    const caractere = texto[i]!;
    if (caractere === '(' || caractere === '[') profundidade += 1;
    if (caractere === ')' || caractere === ']') profundidade = Math.max(0, profundidade - 1);

    if (profundidade === 0) {
      const resto = texto.slice(i);
      const casa = /^(?:^|\s)(ou|OU|Ou)(?=\s)/.exec(resto);
      const antesEhLimite = i === 0 || /\s/.test(texto[i - 1]!);
      if (casa && antesEhLimite && /^(ou|OU|Ou)\s/.test(resto)) {
        if (atual.trim().length > 0) partes.push(atual.trim());
        atual = '';
        i += casa[0].length;
        continue;
      }
    }
    atual += caractere;
    i += 1;
  }
  if (atual.trim().length > 0) partes.push(atual.trim());
  return partes.length > 0 ? partes : [texto.trim()];
}

/** As gramas declaradas: `(170 g)`, `100g de mamão`, `200 gramas de …`. */
export function gramasDe(texto: string): number | null {
  const entreParenteses = /\((\d+(?:[.,]\d+)?)\s*(?:g|gr|gramas?)\s*\)/i.exec(texto);
  if (entreParenteses) return Number(entreParenteses[1]!.replace(',', '.'));
  const soltas = /(?:^|\s)(\d+(?:[.,]\d+)?)\s*(?:g|gr|gramas)\b/i.exec(texto);
  if (soltas) return Number(soltas[1]!.replace(',', '.'));
  const mililitros = /(?:^|\s)(\d+(?:[.,]\d+)?)\s*(?:ml)\b/i.exec(texto);
  if (mililitros) return Number(mililitros[1]!.replace(',', '.'));
  return null;
}

/**
 * A medida caseira: o começo quantificado do equivalente.
 *
 * "2 escumadeiras médias cheias de arroz tipo 1 cozido (170 g)" → "2
 * escumadeiras médias cheias". É o que o paciente usa na cozinha, e o que a
 * tela mostra em letra grande.
 */
export function medidaDe(texto: string): string | null {
  const casa = /^(\d+(?:[.,]\d+)?(?:\/\d+)?\s+[\p{L}][\p{L}\s]{0,40}?)\s+(?:de|do|da)\s/u.exec(
    texto.trim(),
  );
  if (casa) return casa[1]!.replace(/\s+/g, ' ').trim();
  const soNumero = /^(\d+(?:[.,]\d+)?\s+[\p{L}]+)\b/u.exec(texto.trim());
  return soNumero ? soNumero[1]! : null;
}

/** Os "OU" de dentro dos parênteses, que são variações e não equivalentes. */
export function variacoesDe(texto: string): string[] {
  const saida: string[] = [];
  for (const casa of texto.matchAll(/\(([^()]*)\)/g)) {
    const dentro = casa[1]!;
    if (!/\s(ou|OU)\s/.test(dentro)) continue;
    for (const parte of dentro.split(/\s(?:ou|OU)\s/)) {
      const limpo = parte.trim();
      if (limpo.length > 0) saida.push(limpo);
    }
  }
  return saida;
}

export function montarItem(original: string): ItemDoPlano {
  const semQuantidade =
    SEM_QUANTIDADE.test(semAcento(original)) && gramasDe(original) === null;
  const opcoes = separarEquivalentes(original).map((parte) => ({
    descricao: parte,
    gramas: gramasDe(parte),
    medida: medidaDe(parte),
    variacoes: variacoesDe(parte),
  }));

  /**
   * "Entendido" quer dizer: deu para separar o que comer de quanto comer.
   * Um item sem quantidade DE PROPÓSITO ("SALADA A VONTADE") está entendido;
   * um item com texto demais e nenhuma medida, não — e vai para a revisão
   * com o trecho do PDF ao lado, em vez de virar um item mudo no aplicativo.
   */
  const temAlgumaQuantidade = opcoes.some(
    (opcao) => opcao.gramas !== null || opcao.medida !== null,
  );
  const entendido = semQuantidade || temAlgumaQuantidade;

  return { original, opcoes, semQuantidade, entendido };
}
