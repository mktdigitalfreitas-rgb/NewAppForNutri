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

/**
 * Parece um RÓTULO de bloco, e não um item: curto, sem quantidade, sem ponto
 * final. "Opção única", "Escolha uma", "Almoço livre" passam; "2 fatias de
 * pão de forma (50 g)" não passa, porque traz quantidade — e quantidade é
 * sinal de comida.
 */
function pareceRotuloDeBloco(texto: string): boolean {
  const limpo = texto.trim();
  if (limpo.length === 0 || limpo.length > 48) return false;
  if (limpo.split(/\s+/).length > 6) return false;
  if (/[.!?;]$/.test(limpo)) return false;
  return gramasDe(limpo) === null && !/^\d/.test(limpo);
}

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
   * ===========================================================================
   * TÍTULO NÃO É SÓ LETRA GRANDE — e isto é uma correção cara
   * ===========================================================================
   *
   * A regra antiga era uma só: `tamanho >= corpo × 1.3`. Num PDF cujos
   * títulos são **negrito do mesmo tamanho do corpo** — material feito em
   * Canva, e é comum —, nenhum título é reconhecido, as refeições das DUAS
   * variantes caem numa variante só e o dia fica com dois "CAFÉ DA MANHÃ"
   * dentro. Plano errado, e nenhum aviso: o pior defeito que um importador
   * pode ter, porque o desenho inteiro se apoia em "a nutricionista revisa", e
   * o que ela revisa parece certo.
   *
   * Então o reconhecimento passa a somar sinais que não dependem do tamanho:
   * o PESO da fonte, a CAIXA ALTA, e a POSIÇÃO na margem da coluna (um título
   * abre o bloco; item e seção vêm recuados). Letra bem maior continua
   * bastando sozinha. Os outros só valem juntos — e quando é por eles que o
   * título foi reconhecido, a transcrição DIZ que a confiança é baixa, em vez
   * de decidir calada.
   */
  const chaveDoBloco = (linha: Linha): string => `${linha.pagina}:${linha.coluna}`;
  const margemDoBloco = new Map<string, number>();
  for (const [chave, bloco] of blocos) {
    margemDoBloco.set(chave, Math.min(...bloco.map((linha) => linha.x)));
  }

  /**
   * Negrito só distingue quando NÃO é o normal do documento. Há plano inteiro
   * escrito em negrito; ali o peso da fonte não separa nada, e insistir nele
   * transformaria todo item em título.
   */
  const letrasAoTodo = uteis.reduce((soma, linha) => soma + linha.texto.length, 0);
  const letrasEmNegrito = uteis
    .filter((linha) => linha.negrito)
    .reduce((soma, linha) => soma + linha.texto.length, 0);
  const negritoDistingue = letrasAoTodo > 0 && letrasEmNegrito / letrasAoTodo < 0.5;

  /** Letra bem maior que o corpo: o sinal forte, que basta sozinho. */
  const letraDeTitulo = (linha: Linha): boolean => linha.tamanho >= corpo * 1.3;

  const pareceTitulo = (linha: Linha): boolean => {
    const texto = linha.texto.trim();
    if (MARCADOR.test(texto)) return false;
    if (texto.replace(MARCADOR, '').length > 60) return false;
    // Refeição é refeição, e seção é seção: nenhuma das duas abre variante.
    if (abreRefeicao(linha)) return false;
    if (ehSecao(texto)) return false;
    if (letraDeTitulo(linha)) return true;

    const naMargem = linha.x <= (margemDoBloco.get(chaveDoBloco(linha)) ?? linha.x) + 1.5;
    return (
      negritoDistingue &&
      linha.negrito &&
      ehCaixaAlta(texto) &&
      naMargem &&
      // Não vale para letra MENOR que o corpo: rodapé e legenda também são
      // negrito, caixa alta e colados na margem.
      linha.tamanho >= corpo * 0.95
    );
  };

  /**
   * Letra grande NÃO basta para ser título de variante.
   *
   * O nome do consultório no alto da primeira página também é grande, e na
   * primeira versão ele virava uma variante chamada "CLÍNICA RAIZ" com o
   * telefone dentro. O que distingue um do outro é o que vem DEPOIS: um
   * título de variante é seguido por uma refeição; uma marca, não.
   */
  const titulos = new Set<Linha>();
  /** Os títulos reconhecidos SEM a letra maior: confiança baixa, e dita. */
  const titulosFracos = new Set<Linha>();
  for (const bloco of blocos.values()) {
    for (let i = 0; i < bloco.length; i += 1) {
      const linha = bloco[i]!;
      if (!pareceTitulo(linha)) continue;
      for (let j = i + 1; j < bloco.length; j += 1) {
        const seguinte = bloco[j]!;
        if (pareceTitulo(seguinte)) break;
        if (abreRefeicao(seguinte)) {
          titulos.add(linha);
          if (!letraDeTitulo(linha)) titulosFracos.add(linha);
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
    // O recuo NÃO é recalculado por seção: ele é da refeição inteira. Zerá-lo
    // aqui reabria o defeito que `recuoDosItens` conserta — a primeira linha
    // de cada bloco fixando o recuo sozinha.
  };

  /**
   * ===========================================================================
   * O RECUO DOS ITENS, olhado na refeição INTEIRA
   * ===========================================================================
   *
   * Antes ele era fixado pela PRIMEIRA linha depois da refeição. Quando essa
   * primeira linha é um rótulo que eu não reconheço — "Opção única", escrito
   * um degrau à esquerda dos itens —, o recuo fica errado por uma refeição
   * inteira, e aí **toda linha mais recuada vira continuação do item
   * anterior**. O estrago real, medido: três itens colados num equivalente
   * só, "VERDURAS À VONTADE" sumindo dentro dele, e a saída marcada como
   * `entendido: true`. A tela de revisão mostraria isso como se estivesse
   * certo — e é exatamente o que passa numa revisão apressada.
   *
   * Agora o recuo sai do conjunto: o marcador manda, quando existe (é o sinal
   * mais seguro que um PDF dá); sem marcador, vale o MENOR recuo que se
   * REPETE, porque item se repete e rótulo costuma ser um só.
   */
  const recuoDosItensDaRefeicao = (doBloco: Linha[], inicio: number): number => {
    const daRefeicao: Linha[] = [];
    for (let i = inicio; i < doBloco.length; i += 1) {
      const linha = doBloco[i]!;
      if (ehTitulo(linha) || abreRefeicao(linha)) break;
      const texto = linha.texto.trim().replace(MARCADOR, '').trim();
      if (ehSecao(texto)) continue;
      daRefeicao.push(linha);
    }
    if (daRefeicao.length === 0) return Infinity;

    const comMarcador = daRefeicao.filter((linha) => MARCADOR.test(linha.texto.trim()));
    if (comMarcador.length > 0) return Math.min(...comMarcador.map((linha) => linha.x));

    const contagem = new Map<number, number>();
    for (const linha of daRefeicao) {
      const chave = Math.round(linha.x * 2) / 2;
      contagem.set(chave, (contagem.get(chave) ?? 0) + 1);
    }
    const repetidos = [...contagem]
      .filter(([, quantas]) => quantas >= 2)
      .map(([x]) => x);
    if (repetidos.length > 0) return Math.min(...repetidos);
    return Math.min(...daRefeicao.map((linha) => linha.x));
  };

  for (const bloco of doPlano) {
    // Troca de coluna fecha o item aberto: a coluna seguinte começa do zero.
    fecharItem();
    for (let indice = 0; indice < bloco.linhas.length; indice += 1) {
      const linha = bloco.linhas[indice]!;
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
        recuoDosItens = recuoDosItensDaRefeicao(bloco.linhas, indice + 1);
        aproveitadas += 1;
        continue;
      }
      if (refeicao && refeicao.nome === '' && !comMarcador && ehCaixaAlta(semMarcador)) {
        refeicao.nome = semMarcador;
        aproveitadas += 1;
        continue;
      }

      /**
       * --- "Obs: …", "Observação: …" — texto, nunca item.
       *
       * "Observacao: beber 500 ml de agua" virava um ITEM do plano, com 500
       * no campo de gramas. É uma frase sobre a refeição, e o lugar dela é o
       * bloco de notas, que o aplicativo já mostra como texto.
       */
      const prefixoDeNota = /^(?:obs|observa[çc][õo]es|observa[çc][ãa]o|nota|notas)\s*[:\-–—]\s*(.+)$/i.exec(
        semMarcador,
      );
      if (!comMarcador && refeicao && prefixoDeNota) {
        fecharItem();
        refeicao.notas.push(prefixoDeNota[1]!.trim());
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
      if (recuoDosItens === Infinity) recuoDosItens = linha.x;
      if (comMarcador) recuoDosItens = Math.min(recuoDosItens, linha.x);

      /**
       * Uma linha MENOS recuada que os itens não é continuação de item: é um
       * rótulo de bloco que eu não reconheci ("Opção única", "Escolha uma").
       * Vira seção — e vai para a pilha de revisão dizendo que virou, porque
       * é palpite, e palpite calado é o que estraga a revisão.
       */
      const menosRecuada = linha.x < recuoDosItens - 2;
      if (!comMarcador && menosRecuada && pareceRotuloDeBloco(semMarcador)) {
        abrirSecao(semMarcador.replace(/[:\s]+$/, ''));
        naoEntendido.push({
          trecho: texto,
          pagina: linha.pagina,
          motivo:
            'li esta linha como título de um bloco dentro da refeição, porque ela está ' +
            'menos recuada que os itens e não traz quantidade — confira se não é um item',
        });
        aproveitadas += 1;
        continue;
      }

      if (!secao) abrirSecao(null);

      const ultimaLinhaAberta = aberto?.linhas[aberto.linhas.length - 1] ?? '';
      const continuacao =
        aberto !== null &&
        !comMarcador &&
        // Continuação vem no recuo dos itens ou MAIS FUNDO, nunca à esquerda
        // deles: foi por aqui que uma refeição inteira virou um item só.
        !menosRecuada &&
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

  /**
   * O que foi reconhecido com POUCA confiança é dito, não decidido calado.
   *
   * Um título que só se distinguiu pelo peso da fonte pode ser um subtítulo
   * qualquer, e separar variante onde não há é tão ruim quanto juntar duas.
   * Vai para a mesma pilha que a tela de revisão já mostra.
   */
  for (const linha of titulosFracos) {
    naoEntendido.push({
      trecho: linha.texto.trim(),
      pagina: linha.pagina,
      motivo:
        'abri uma variante (um dia alternativo inteiro) nesta linha, mas só pelo negrito ' +
        'e pela caixa alta — ela tem o mesmo tamanho de letra do resto. Confira se é ' +
        'mesmo um título, e não um subtítulo dentro do dia',
    });
  }

  /**
   * Duas refeições com o MESMO NOME no mesmo dia: quase sempre são duas
   * variantes que eu não separei.
   *
   * Este aviso existe porque o defeito do reconhecimento de título é mudo por
   * natureza — o resultado parece um plano normal, só que com dois cafés da
   * manhã. Dizer isso custa uma linha na tela de revisão e evita aprovar um
   * dia que não existe.
   */
  for (const v of variantes) {
    const vistos = new Map<string, number>();
    for (const r of v.refeicoes) {
      const chave = semAcento(r.nome).toLowerCase().replace(/[^a-z ]/g, '').trim();
      if (chave.length === 0) continue;
      vistos.set(chave, (vistos.get(chave) ?? 0) + 1);
    }
    for (const [chave, quantas] of vistos) {
      if (quantas < 2) continue;
      naoEntendido.push({
        trecho: `${v.nome}: ${quantas} refeições chamadas "${chave}"`,
        pagina: 0,
        motivo:
          'o mesmo dia ficou com duas refeições de nome igual, o que costuma querer dizer ' +
          'que eu não reconheci o título que separa dois dias alternativos. Confira se ' +
          'não são duas variantes',
      });
    }
  }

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
  const porOu = partes.length > 0 ? partes : [texto.trim()];
  return porOu.flatMap(separarPorBarra).flatMap(separarPorVirgula);
}

/**
 * A BARRA também liga equivalentes: `pão integral / tapioca`.
 *
 * Ela passava calada, e o item saía como um equivalente só com uma barra no
 * meio do nome. Duas travas para não cortar o que não é equivalente: a barra
 * precisa de ESPAÇO de pelo menos um lado, porque `arroz branco/integral` é
 * um nome e `(46 g) / 1 tapioca` é uma escolha; e precisa de letra ou
 * parêntese antes, o que salva a fração — em `1/2 mamão` há dígito.
 */
export function separarPorBarra(texto: string): string[] {
  // Barra DENTRO de um parêntese é parte do nome ("(cru/cozido)"), não corte.
  if (/\([^()]*\/[^()]*\)/.test(texto)) return [texto];
  const partes = texto
    .split(/(?<=[\p{L})])(?:\s+\/\s*|\s*\/\s+)(?=[\p{L}\d(])/u)
    .map((parte) => parte.trim())
    .filter((parte) => parte.length > 0);
  return partes.length > 1 ? partes : [texto];
}

/**
 * A VÍRGULA, que é o separador mais perigoso de todos.
 *
 * Num nome de alimento ela é pontuação comum — "ovo, galinha, inteiro,
 * cozido" é UM alimento, do jeito que a TACO o escreve, e partir ali
 * inventaria quatro. Mas no plano real ela também liga equivalentes: "4
 * colheres de arroz cheias, picada de batata-inglesa assada (240 g)" são
 * dois pratos, e emendá-los num só equivalente é um prato que não existe.
 *
 * O corte só acontece quando CADA pedaço tem quantidade própria — um número
 * no começo ou as suas gramas entre parênteses. "ovo, galinha, inteiro"
 * reprova no segundo pedaço e fica inteiro; o arroz com a batata passa, e
 * vira dois. Quando a dúvida permanece, não se corta: um equivalente a mais
 * é comida a mais, e o `original` fica do lado na tela de revisão.
 */
export function separarPorVirgula(texto: string): string[] {
  if (texto.includes('(') && !/\([^()]*\)/.test(texto)) return [texto];
  const pedacos = repartirForaDosParenteses(texto, ',');
  if (pedacos.length < 2 || pedacos.length > 4) return [texto];
  const temQuantidadePropria = (pedaco: string): boolean =>
    /^\d/.test(pedaco.trim()) || /\(\s*\d+(?:[.,]\d+)?\s*(?:g|gr|gramas?|ml)\s*\)/i.test(pedaco);
  if (!pedacos.every(temQuantidadePropria)) return [texto];
  return pedacos;
}

/** Reparte o texto por um caractere, ignorando o que está entre parênteses. */
function repartirForaDosParenteses(texto: string, separador: string): string[] {
  const partes: string[] = [];
  let atual = '';
  let profundidade = 0;
  for (const caractere of texto) {
    if (caractere === '(' || caractere === '[') profundidade += 1;
    if (caractere === ')' || caractere === ']') profundidade = Math.max(0, profundidade - 1);
    if (caractere === separador && profundidade === 0) {
      partes.push(atual.trim());
      atual = '';
      continue;
    }
    atual += caractere;
  }
  partes.push(atual.trim());
  return partes.filter((parte) => parte.length > 0);
}

/**
 * As gramas declaradas: `(170 g)`, `100g de mamão`, `200 gramas de …`.
 *
 * **O que NÃO conta, e os dois casos custaram número inventado no plano:**
 *
 *  1. **Grama de dentro de um parêntese com OU.** Em "UMA PORÇÃO DE FRUTA
 *     (1 maçã OU 1 banana OU 100g de mamão OU 1 kiwi)", o `100 g` é o peso de
 *     UMA das variações, e tomá-lo pelo peso do item escreve "UMA PORÇÃO DE
 *     FRUTA — 100 g", que está errado para a maçã, a banana e o kiwi. O
 *     parêntese de variação sai do texto antes da conta.
 *  2. **Mililitro não é grama.** "beber 500 ml de água" virava um item de
 *     500 g. Volume e massa são grandezas diferentes, e a conversão depende
 *     do alimento — inventá-la num plano é o tipo de erro que ninguém vê. O
 *     volume continua visível na descrição e na medida caseira.
 */
export function gramasDe(texto: string): number | null {
  // Fora os parênteses de VARIAÇÃO: o peso de dentro deles é de uma variação,
  // não do item.
  const semVariacoes = texto.replace(/\([^()]*\s(?:ou|OU|Ou)\s[^()]*\)/g, ' ');
  const entreParenteses = /\((\d+(?:[.,]\d+)?)\s*(?:g|gr|gramas?)\s*\)/i.exec(semVariacoes);
  if (entreParenteses) return Number(entreParenteses[1]!.replace(',', '.'));
  const soltas = /(?:^|\s)(\d+(?:[.,]\d+)?)\s*(?:g|gr|gramas)\b/i.exec(semVariacoes);
  if (soltas) return Number(soltas[1]!.replace(',', '.'));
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
  if (soNumero) return soNumero[1]!;
  /**
   * A quantidade POR EXTENSO: "UMA PORÇÃO DE FRUTA", "MEIA MAMÃO PAPAYA".
   *
   * Sem isto, o item das seis frutas ficava sem quantidade nenhuma — e ia
   * para a pilha de "não entendi" só porque o plano escreveu o número com
   * letra. O plano não deu gramas a esse item de propósito: ele diz uma
   * porção, e uma porção é o que a tela deve mostrar.
   */
  const porExtenso =
    /^((?:uma?|dois|duas|tr[êe]s|quatro|cinco|seis|meia|meio)\s+[\p{L}]+)\b/iu.exec(
      texto.trim(),
    );
  return porExtenso ? porExtenso[1]!.replace(/\s+/g, ' ') : null;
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
