/**
 * Registro por TEXTO LIVRE: "almocei arroz, feijão e um filé de frango".
 *
 * ---------------------------------------------------------------------------
 * DE ONDE VEM CADA NÚMERO (e de onde nenhum número vem)
 * ---------------------------------------------------------------------------
 *
 * A caloria vem SEMPRE da base TACO: nutriente por 100 g da tabela, vezes os
 * gramas. Nenhum número é escrito por um modelo nem por este arquivo.
 *
 * Os gramas vêm, nesta ordem:
 *
 *  1. **Do que a pessoa escreveu** ("150 g de arroz"), quando ela escreveu.
 *     `quantidadeInformada: true`.
 *  2. **De uma porção padrão por grupo de alimento** (`PORCOES_PADRAO`),
 *     quando ela não escreveu. Vem marcada `quantidadeInformada: false`, e a
 *     resposta diz quantos itens precisam de conferência. É uma CONVENÇÃO
 *     declarada neste arquivo, não uma medição: a tela de revisão existe para
 *     a pessoa ajustar, e o app é obrigado a mostrar que aquele número é
 *     sugestão.
 *
 * E o que não é reconhecido **não vira item nenhum**. Um alimento que não está
 * na base sai em `naoReconhecidos`, com o texto que a pessoa escreveu, para
 * ela escolher da base ou registrar à mão. A alternativa — chutar uma caloria
 * para o item desconhecido — é exatamente o silêncio que o PRD §2.4 proíbe: um
 * número que soa certo, soma no total do dia e ninguém sabe de onde veio.
 *
 * ---------------------------------------------------------------------------
 * ERRAR O ALIMENTO É ESPERADO; ERRAR CALADO NÃO É
 * ---------------------------------------------------------------------------
 *
 * O fiscal tentou fazer esta rota inventar caloria e não conseguiu — tudo vem
 * da TACO. O que ele achou foi pior de outro jeito: ela **errava o alimento em
 * silêncio**.
 *
 *  - `"pão com manteiga e café com leite"` virava UM item, e a manteiga e o
 *    café sumiam sem aparecer em `naoReconhecidos`: o pedaço inteiro ia para a
 *    busca, um alimento qualquer casava com uma palavra dele, e o resto do
 *    texto evaporava.
 *  - `"arroz 250g"` não casava com nada (o "250g" ia junto para a busca),
 *    enquanto `"250 g de arroz"` funcionava — quantidade DEPOIS do alimento
 *    não era lida nem removida.
 *  - `"arroz 10000g"` virava um item chamado "arroz 10000g" com 100 g.
 *
 * Numa busca por texto, errar o alimento é esperado. O que não pode é errar
 * sem avisar. Então, agora:
 *
 *  1. **"com" também separa alimentos.** "pão com manteiga" são dois
 *     alimentos, não um prato chamado "pão com manteiga".
 *  2. **A quantidade é lida no começo OU no fim** do pedaço, e sai do nome nos
 *     dois casos.
 *  3. **O que sobrou do pedaço sem casar aparece.** Se a pessoa escreveu
 *     "sanduíche de presunto" e a base só tem "presunto", a palavra
 *     "sanduíche" sai em `naoReconhecidos` e o item vem marcado `incerto`.
 *  4. **Casamento fraco vem marcado.** Acima do limiar mínimo mas abaixo de
 *     `ESCORE_SEGURO`, o item é `incerto` — a tela pode perguntar em vez de
 *     somar calado.
 *  5. **Quantidade acima do teto por item não é corrigida em silêncio**: o
 *     item vem `incerto`, dizendo o que a pessoa escreveu e o que foi usado.
 *
 * Nada disso tenta ACERTAR mais o alimento. Tenta dizer a verdade sobre o
 * quanto acertou, que é o que permite à tela perguntar.
 *
 * ---------------------------------------------------------------------------
 * POR QUE NÃO CHAMAR A IA AQUI
 * ---------------------------------------------------------------------------
 *
 * O PRD descreve o texto livre como "a IA estima". Para a FOTO isso é
 * necessário — só um modelo de visão sabe o que há no prato. Para o texto, a
 * pessoa já escreveu os nomes: o que falta é casar nome com tabela, e isso a
 * busca da base faz sem custo, sem rede, sem espera e sem inventar número.
 * Chamar um modelo aqui acrescentaria uma estimativa de gramas que a pessoa
 * vai revisar de qualquer jeito, e um caminho que só funciona com chave de IA
 * configurada. Registrado em `api/docs/DECISOES.md`.
 */
import type { Db } from '../db/index.js';
import { minMatchScore, nutrientsFor, searchFoods } from '../data/foods.js';
import type { FoodRow, MealItem } from '../data/types.js';
import {
  lerQuantidade,
  pedacosDoTexto,
  unidadeDaPalavra,
  type Unidade,
} from '../lib/lista-de-compras.js';
import { normalize, tokenize } from '../lib/text.js';

/**
 * Porção padrão por grupo da TACO, em gramas.
 *
 * São convenções de porção caseira, não medições — por isso todo item que
 * depende delas é marcado como não confirmado. Ficam num lugar só para o
 * nutricionista poder ajustá-las vendo o uso real.
 */
export const PORCOES_PADRAO: Array<{ contem: string; gramas: number }> = [
  { contem: 'cereai', gramas: 100 },
  { contem: 'leguminosa', gramas: 80 },
  { contem: 'carne', gramas: 120 },
  { contem: 'pescado', gramas: 120 },
  { contem: 'ovo', gramas: 50 },
  { contem: 'leite', gramas: 200 },
  { contem: 'fruta', gramas: 120 },
  { contem: 'verdura', gramas: 80 },
  { contem: 'hortalica', gramas: 80 },
  { contem: 'gordura', gramas: 10 },
  { contem: 'acucarado', gramas: 30 },
  { contem: 'noze', gramas: 30 },
  { contem: 'semente', gramas: 30 },
  { contem: 'bebida', gramas: 200 },
  { contem: 'preparado', gramas: 150 },
];

/** Quando o grupo não diz nada: um prato de comida de verdade. */
export const PORCAO_PADRAO_GENERICA = 100;

export function porcaoPadrao(grupo: string | null | undefined): number {
  const g = normalize(grupo ?? '');
  return PORCOES_PADRAO.find((p) => g.includes(p.contem))?.gramas ?? PORCAO_PADRAO_GENERICA;
}

/**
 * Verbos com que as pessoas começam a frase. Eles dizem QUAL refeição é, e é
 * a única coisa que aproveitamos deles.
 */
const VERBOS: Array<{ formas: string[]; refeicao: string | null }> = [
  { formas: ['almocei', 'almoco', 'almoçei'], refeicao: 'Almoço' },
  { formas: ['jantei', 'jantar'], refeicao: 'Jantar' },
  { formas: ['lanchei', 'lanche', 'merendei'], refeicao: 'Lanche' },
  { formas: ['cafe', 'desjejum'], refeicao: 'Café da manhã' },
  { formas: ['comi', 'tomei', 'bebi', 'consumi'], refeicao: null },
];

/** Numerais escritos por extenso que aparecem em prato de comida. */
const NUMERAIS: Record<string, number> = {
  um: 1,
  uma: 1,
  dois: 2,
  duas: 2,
  tres: 3,
  quatro: 4,
  cinco: 5,
  seis: 6,
  meia: 0.5,
  meio: 0.5,
};

/** Palavras que não são alimento e só atrapalham o casamento com a base. */
const RUIDO = new Set([
  'prato', 'pedaco', 'pedacos', 'porcao', 'porcoes', 'file', 'files', 'bife',
  'pouco', 'pouquinho', 'bastante', 'vontade', 'hoje', 'ontem', 'almoco',
  'jantar', 'lanche', 'cafe', 'manha', 'tarde', 'noite',
]);

export interface PedacoDoTexto {
  /** O texto original do pedaço, como a pessoa escreveu. */
  texto: string;
  /** O nome limpo, usado para procurar na base. */
  busca: string;
  valor: number | null;
  unidade: Unidade | null;
}

/**
 * A refeição que a frase indica, pelo verbo. `null` quando ela não disse —
 * e aí quem decide é a pessoa, na tela de revisão, nunca o servidor.
 */
export function refeicaoDoTexto(texto: string): string | null {
  const primeiras = tokenize(texto).slice(0, 3);
  for (const palavra of primeiras) {
    const achado = VERBOS.find((v) => v.formas.includes(palavra));
    if (achado) return achado.refeicao;
  }
  return null;
}

/**
 * Quebra a frase nos alimentos que ela cita.
 *
 * Reaproveita o separador e o leitor de quantidade da lista de compras — é o
 * mesmo problema ("o que a pessoa escreveu, e quanto"), e duas
 * implementações dele divergiriam na primeira correção.
 */
/**
 * Separa também pelo " com " que liga dois alimentos.
 *
 * "pão com manteiga" são dois alimentos. Enquanto não era, o pedaço inteiro ia
 * para a busca, um alimento casava com uma palavra dele e o resto sumia sem
 * aparecer em lugar nenhum — o achado P7.
 *
 * Por que aqui e não em `pedacosDoTexto()`: aquela função serve TAMBÉM à lista
 * de compras, que lê o plano do nutricionista. Mudar o separador de lá mexeria
 * na lista de compras na mesma tacada, e lista de compras errada é problema
 * pior do que texto livre impreciso. Quando a lista de compras quiser o mesmo
 * comportamento, ela chama esta função também.
 */
export function subdividirPorCom(pedaco: string): string[] {
  return pedaco
    .split(/\s+com\s+/i)
    .map((parte) => parte.trim())
    .filter((parte) => parte.length > 0);
}

/**
 * A quantidade escrita no FIM do pedaço ("arroz 250g", "leite 200 ml").
 *
 * `lerQuantidade()` só olha o começo, e por isso "250 g de arroz" funcionava
 * enquanto "arroz 250g" não casava com nada — os dígitos iam junto para a
 * busca. A unidade é OBRIGATÓRIA aqui: "arroz 2" no fim seria adivinhação
 * (dois pratos? duas colheres?), e adivinhar é exatamente o que não queremos.
 */
export function lerQuantidadeNoFim(pedaco: string): {
  quantidade: { valor: number; unidade: Unidade } | null;
  resto: string;
} {
  const limpo = pedaco.trim();
  const casou = /^(.*?)[\s,]*(\d+(?:[.,]\d+)?)\s*([a-zà-ÿ]+)\.?$/i.exec(limpo);
  if (!casou) return { quantidade: null, resto: limpo };

  const nome = (casou[1] ?? '').trim();
  if (nome.length === 0) return { quantidade: null, resto: limpo };

  const valor = Number(casou[2]!.replace(',', '.'));
  if (!Number.isFinite(valor) || valor <= 0) return { quantidade: null, resto: limpo };

  const unidade = unidadeDaPalavra(casou[3] ?? '');
  if (unidade === null) return { quantidade: null, resto: limpo };
  return { quantidade: { valor, unidade }, resto: nome };
}

export function pedacosDaRefeicao(texto: string): PedacoDoTexto[] {
  const pedacos: PedacoDoTexto[] = [];
  for (const pedacoGrande of pedacosDoTexto(texto)) {
   for (const bruto of subdividirPorCom(pedacoGrande)) {
    /**
     * A ORDEM aqui é o que faz a função funcionar, e cada passo existe por um
     * caso que deu errado:
     *
     *  1. tirar o verbo ANTES de ler a quantidade — senão "comi 200 g de
     *     arroz" não começa com número e a grama escrita se perde;
     *  2. ler o numeral por extenso em cima da palavra crua — "um" e "uma"
     *     são preposições para o `tokenize`, que as descarta;
     *  3. só então normalizar e tirar o ruído ("filé", "prato", "pedaço").
     */
    const semVerbo = tirarPrimeiraPalavra(bruto, (palavra) =>
      VERBOS.some((v) => v.formas.includes(palavra)),
    );

    const { quantidade, resto } = lerQuantidade(semVerbo);
    let valor = quantidade?.valor ?? null;
    let unidade: Unidade | null = quantidade?.unidade ?? null;

    let semNumeral = resto;
    if (valor === null) {
      const primeira = normalize(resto).split(' ')[0] ?? '';
      if (NUMERAIS[primeira] !== undefined) {
        valor = NUMERAIS[primeira]!;
        unidade = 'unidade';
        semNumeral = tirarPrimeiraPalavra(resto, (palavra) => palavra === primeira);
      }
    }

    // 4. a quantidade no FIM ("arroz 250g"), quando não veio no começo.
    if (valor === null) {
      const fim = lerQuantidadeNoFim(semNumeral);
      if (fim.quantidade) {
        valor = fim.quantidade.valor;
        unidade = fim.quantidade.unidade;
        semNumeral = fim.resto;
      }
    }

    const todas = tokenize(semNumeral);
    const semRuido = todas.filter((palavra) => !RUIDO.has(palavra));
    /**
     * Tirar o ruído ajuda quando SOBRA alimento ("filé de frango" → "frango").
     * Quando não sobra nada, a palavra de ruído era o alimento: "café" sozinho
     * é um alimento da base, e descartar o pedaço o fazia sumir calado. Então
     * o recurso é procurar pelo texto cru.
     */
    const busca = (semRuido.length > 0 ? semRuido : todas).join(' ');
    /**
     * Pedaço do qual não sobrou nome nenhum. Ele NÃO é descartado em silêncio:
     * sai com `busca` vazia e `analisarTexto` o reporta como não reconhecido.
     * Sumir calado é o defeito que estamos consertando — e quem escreveu
     * "x" ou "1" no meio da frase merece ver que aquilo não virou nada.
     */
    pedacos.push({ texto: bruto.trim().slice(0, 120), busca, valor, unidade });
   }
  }
  return pedacos;
}



/**
 * Tira a primeira palavra quando ela satisfaz o teste (comparada sem acento).
 *
 * **Nunca esvazia o pedaço.** "café" sozinho é um alimento da base, e também é
 * um dos verbos que indicam a refeição: tirando-o, sobrava nada, o pedaço era
 * descartado em silêncio e o café sumia da conta sem aparecer em
 * `naoReconhecidos` (achado P7). Quando a palavra é tudo o que há, ela é o
 * alimento.
 */
function tirarPrimeiraPalavra(texto: string, teste: (palavra: string) => boolean): string {
  const partes = texto.trim().split(/\s+/);
  if (partes.length < 2) return texto.trim();
  const primeira = normalize(partes[0] ?? '');
  if (primeira !== '' && teste(primeira)) return partes.slice(1).join(' ');
  return texto.trim();
}

export interface ItemDoTexto extends MealItem {
  /** O texto que gerou este item, para a tela mostrar o que foi entendido. */
  texto: string;
  /** O nome na base oficial, que não é o que a pessoa escreveu. */
  nomeNaBase: string;
  /** Falso quando os gramas vieram da porção padrão, e não da pessoa. */
  quantidadeInformada: boolean;
  /**
   * O casamento com a base não é de confiança: ou o escore ficou perto do
   * limiar, ou sobrou texto sem casar, ou a quantidade escrita passou do teto.
   * A tela DEVE perguntar antes de somar — é o item "casou por pouco".
   */
  incerto: boolean;
  /** Por que está incerto, em uma frase, para a tela mostrar. `null` quando não está. */
  motivoDaIncerteza: string | null;
  /** O escore do casamento com a base, de 0 a 1. Aparece para não haver mágica. */
  escore: number;
}

/** Por que um pedaço do texto não virou item. */
export type MotivoDoNaoReconhecido =
  /** Nada na base casou com esse texto. */
  | 'sem_correspondencia'
  /** Casou um alimento, mas estas palavras do pedaço ficaram de fora. */
  | 'sobrou_do_pedaco';

export interface NaoReconhecido {
  texto: string;
  motivo: MotivoDoNaoReconhecido;
}

export interface ResultadoDoTexto {
  /** Itens com nutrientes da base. Nenhum deles tem número inventado. */
  items: ItemDoTexto[];
  /** O que não casou com a base: só o texto, sem número nenhum. */
  naoReconhecidos: NaoReconhecido[];
  /** Quantos itens estão com a porção padrão e precisam de conferência. */
  precisamDeQuantidade: number;
  /** Quantos itens casaram por pouco e a tela precisa confirmar. */
  incertos: number;
  /** A refeição que a frase indicou, quando indicou. */
  refeicaoSugerida: string | null;
  /** O aviso que a tela DEVE mostrar, em uma frase. */
  aviso: string;
}

/**
 * Lê a frase e devolve os itens, prontos para a tela de revisão.
 *
 * Nada é salvo aqui: a pessoa confere (e corrige os gramas) antes de gravar,
 * pelo mesmo caminho da foto.
 */
export async function analisarTexto(db: Db, texto: string): Promise<ResultadoDoTexto> {
  const limiar = minMatchScore();
  const items: ItemDoTexto[] = [];
  const naoReconhecidos: NaoReconhecido[] = [];

  for (const pedaco of pedacosDaRefeicao(texto)) {
    const [melhor] = pedaco.busca.length < 2
      ? []
      : await searchFoods(db, pedaco.busca, { limit: 1 });
    if (!melhor || melhor.score < limiar) {
      // Honestidade em vez de chute: o que não foi reconhecido sai como
      // texto, sem caloria nenhuma.
      naoReconhecidos.push({ texto: pedaco.texto, motivo: 'sem_correspondencia' });
      continue;
    }

    const gramas = gramasDoPedaco(pedaco, melhor.food.group_name);

    /**
     * O QUE SOBROU do pedaço sem casar com o alimento escolhido.
     *
     * É o que fazia "sanduíche de presunto" virar um item de presunto com a
     * palavra "sanduíche" evaporando. Agora a sobra aparece: a tela pode
     * perguntar "e o sanduíche?" em vez de somar calado.
     */
    const sobrou = palavrasQueSobraram(pedaco.busca, melhor.food);
    if (sobrou.length > 0) {
      naoReconhecidos.push({ texto: sobrou.join(' '), motivo: 'sobrou_do_pedaco' });
    }

    const motivo = motivoDaIncerteza({
      escore: melhor.score,
      sobrou,
      gramasAjustados: gramas.ajustadoDoEscrito ?? null,
      nomeNaBase: melhor.food.name,
    });

    items.push({
      name: pedaco.busca,
      nomeNaBase: melhor.food.name,
      texto: pedaco.texto,
      source: melhor.food.source,
      quantidadeInformada: gramas.informada,
      incerto: motivo !== null,
      motivoDaIncerteza: motivo,
      escore: Math.round(melhor.score * 100) / 100,
      /**
       * `confidence` desce para `low` quando o ALIMENTO é duvidoso. Antes ela
       * só falava da quantidade, e um alimento errado podia viajar como
       * `high` só porque a pessoa escreveu "250 g".
       */
      confidence: motivo !== null ? 'low' : gramas.informada ? 'high' : 'medium',
      ...nutrientsFor(melhor.food, gramas.valor),
    });
  }

  const precisamDeQuantidade = items.filter((item) => !item.quantidadeInformada).length;
  const incertos = items.filter((item) => item.incerto).length;
  return {
    items,
    naoReconhecidos,
    precisamDeQuantidade,
    incertos,
    refeicaoSugerida: refeicaoDoTexto(texto),
    aviso: montarAviso(items.length, precisamDeQuantidade, naoReconhecidos.length, incertos),
  };
}

/**
 * Acima do limiar mínimo, mas longe de ser certeza.
 *
 * `minFoodMatchScore` (0,55) é o piso do que vale a pena mostrar. Entre ele e
 * `ESCORE_SEGURO` está a faixa do "casou por pouco": o alimento provavelmente
 * não é esse, e a pessoa é a única que sabe. Acima, o nome casou inteiro.
 */
export const ESCORE_SEGURO = 0.8;

function motivoDaIncerteza(entrada: {
  escore: number;
  sobrou: string[];
  gramasAjustados: { escrito: number; usado: number } | null;
  nomeNaBase: string;
}): string | null {
  if (entrada.gramasAjustados) {
    const { escrito, usado } = entrada.gramasAjustados;
    return `Você escreveu ${escrito} g, que passa do limite por item; usamos ${usado} g. Confira.`;
  }
  if (entrada.sobrou.length > 0) {
    const lista = entrada.sobrou.map((palavra) => `"${palavra}"`).join(', ');
    return `Entendemos ${entrada.nomeNaBase}, mas ${lista} não casou com nada. Confira se é isso.`;
  }
  if (entrada.escore < ESCORE_SEGURO) {
    return `O nome casou por pouco com ${entrada.nomeNaBase}. Confira se é isso.`;
  }
  return null;
}

/**
 * As palavras da busca que o alimento escolhido NÃO explica.
 *
 * Usa a mesma regra de casamento de `similarity()` (igual, ou prefixo de pelo
 * menos 4 letras), sobre o nome e todos os sinônimos: se as duas discordassem,
 * um item apareceria incerto sem nada para mostrar como sobra.
 */
export function palavrasQueSobraram(busca: string, food: FoodRow): string[] {
  const alvo = new Set(
    tokenize([food.name, ...food.synonyms.split('|').filter(Boolean)].join(' ')),
  );
  const cobre = (palavra: string): boolean => {
    if (alvo.has(palavra)) return true;
    if (palavra.length < 4) return false;
    for (const outra of alvo) {
      if (outra.startsWith(palavra) || palavra.startsWith(outra)) return true;
    }
    return false;
  };
  // Palavra de 1 ou 2 letras não é alimento e não vira pergunta para ninguém.
  return [...new Set(tokenize(busca))].filter((palavra) => palavra.length >= 3 && !cobre(palavra));
}

/**
 * Os gramas de um pedaço.
 *
 * `g` e `ml` são tomados como escritos. `kg` e `l` viram as mesmas unidades
 * multiplicadas por mil. Contagem ("2 ovos") multiplica a porção padrão do
 * grupo — e continua marcada como não informada, porque a porção é nossa, não
 * dela. Medida caseira (colher, concha, xícara) **não é convertida**: não
 * existe conversão honesta de colher para grama que valha para arroz e para
 * azeite ao mesmo tempo, então ela cai na porção padrão e pede conferência.
 */
export interface GramasDoPedaco {
  valor: number;
  informada: boolean;
  /**
   * Preenchido quando a quantidade ESCRITA passou do teto por item e foi
   * cortada. Não dá para corrigir em silêncio: "arroz 10000g" virando 5000 g
   * sem avisar é um número que a pessoa não escreveu entrando na conta dela.
   */
  ajustadoDoEscrito?: { escrito: number; usado: number };
}

export function gramasDoPedaco(
  pedaco: Pick<PedacoDoTexto, 'valor' | 'unidade'>,
  grupo: string | null | undefined,
): GramasDoPedaco {
  const padrao = porcaoPadrao(grupo);
  if (pedaco.valor === null) return { valor: padrao, informada: false };

  switch (pedaco.unidade) {
    case 'g':
    case 'ml':
      return informada(pedaco.valor);
    case 'kg':
    case 'l':
      return informada(pedaco.valor * 1000);
    case 'unidade':
      return { valor: limitar(pedaco.valor * padrao), informada: false };
    default:
      return { valor: limitar(pedaco.valor * padrao), informada: false };
  }
}

/** Gramas que a PESSOA escreveu: o corte pelo teto é denunciado. */
function informada(gramas: number): GramasDoPedaco {
  const escrito = Math.round(gramas);
  const usado = limitar(gramas);
  return usado === escrito
    ? { valor: usado, informada: true }
    : { valor: usado, informada: true, ajustadoDoEscrito: { escrito, usado } };
}

/** O mesmo teto por item que a análise de foto usa (5 kg num prato já é absurdo). */
function limitar(gramas: number): number {
  return Math.min(Math.max(Math.round(gramas), 1), 5000);
}

function montarAviso(
  reconhecidos: number,
  precisamDeQuantidade: number,
  desconhecidos: number,
  incertos = 0,
): string {
  if (reconhecidos === 0) {
    return desconhecidos > 0
      ? 'Não reconhecemos nenhum destes alimentos na tabela. Você pode escolher da base ou registrar à mão.'
      : 'Escreva o que você comeu, por exemplo: "almocei arroz, feijão e um filé de frango".';
  }
  const partes = ['Os nutrientes vêm da tabela TACO.'];
  if (precisamDeQuantidade > 0) {
    partes.push(
      precisamDeQuantidade === 1
        ? 'Um item está com uma porção sugerida — confira a quantidade.'
        : `${precisamDeQuantidade} itens estão com porção sugerida — confira as quantidades.`,
    );
  }
  if (desconhecidos > 0) {
    partes.push(
      desconhecidos === 1
        ? 'Um item não foi reconhecido e ficou de fora da conta.'
        : `${desconhecidos} itens não foram reconhecidos e ficaram de fora da conta.`,
    );
  }
  if (incertos > 0) {
    partes.push(
      incertos === 1
        ? 'Um item casou por pouco — confirme se é esse mesmo alimento.'
        : `${incertos} itens casaram por pouco — confirme se são esses alimentos.`,
    );
  }
  return partes.join(' ');
}
