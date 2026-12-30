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
import type { MealItem } from '../data/types.js';
import { lerQuantidade, pedacosDoTexto, type Unidade } from '../lib/lista-de-compras.js';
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
export function pedacosDaRefeicao(texto: string): PedacoDoTexto[] {
  const pedacos: PedacoDoTexto[] = [];
  for (const bruto of pedacosDoTexto(texto)) {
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

    const busca = tokenize(semNumeral)
      .filter((palavra) => !RUIDO.has(palavra))
      .join(' ');
    if (busca.length < 2) continue;
    pedacos.push({ texto: bruto.trim().slice(0, 120), busca, valor, unidade });
  }
  return pedacos;
}

/** Tira a primeira palavra quando ela satisfaz o teste (comparada sem acento). */
function tirarPrimeiraPalavra(texto: string, teste: (palavra: string) => boolean): string {
  const partes = texto.trim().split(/\s+/);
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
}

export interface ResultadoDoTexto {
  /** Itens com nutrientes da base. Nenhum deles tem número inventado. */
  items: ItemDoTexto[];
  /** O que não casou com a base: só o texto, sem número nenhum. */
  naoReconhecidos: Array<{ texto: string }>;
  /** Quantos itens estão com a porção padrão e precisam de conferência. */
  precisamDeQuantidade: number;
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
  const naoReconhecidos: Array<{ texto: string }> = [];

  for (const pedaco of pedacosDaRefeicao(texto)) {
    const [melhor] = await searchFoods(db, pedaco.busca, { limit: 1 });
    if (!melhor || melhor.score < limiar) {
      // Honestidade em vez de chute: o que não foi reconhecido sai como
      // texto, sem caloria nenhuma.
      naoReconhecidos.push({ texto: pedaco.texto });
      continue;
    }

    const gramas = gramasDoPedaco(pedaco, melhor.food.group_name);
    items.push({
      name: pedaco.busca,
      nomeNaBase: melhor.food.name,
      texto: pedaco.texto,
      source: melhor.food.source,
      quantidadeInformada: gramas.informada,
      // `confidence` do item acompanha a certeza da QUANTIDADE, que é a única
      // coisa incerta aqui: o nutriente é de tabela.
      confidence: gramas.informada ? 'high' : 'medium',
      ...nutrientsFor(melhor.food, gramas.valor),
    });
  }

  const precisamDeQuantidade = items.filter((item) => !item.quantidadeInformada).length;
  return {
    items,
    naoReconhecidos,
    precisamDeQuantidade,
    refeicaoSugerida: refeicaoDoTexto(texto),
    aviso: montarAviso(items.length, precisamDeQuantidade, naoReconhecidos.length),
  };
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
export function gramasDoPedaco(
  pedaco: Pick<PedacoDoTexto, 'valor' | 'unidade'>,
  grupo: string | null | undefined,
): { valor: number; informada: boolean } {
  const padrao = porcaoPadrao(grupo);
  if (pedaco.valor === null) return { valor: padrao, informada: false };

  switch (pedaco.unidade) {
    case 'g':
    case 'ml':
      return { valor: limitar(pedaco.valor), informada: true };
    case 'kg':
    case 'l':
      return { valor: limitar(pedaco.valor * 1000), informada: true };
    case 'unidade':
      return { valor: limitar(pedaco.valor * padrao), informada: false };
    default:
      return { valor: limitar(pedaco.valor * padrao), informada: false };
  }
}

/** O mesmo teto por item que a análise de foto usa (5 kg num prato já é absurdo). */
function limitar(gramas: number): number {
  return Math.min(Math.max(Math.round(gramas), 1), 5000);
}

function montarAviso(
  reconhecidos: number,
  precisamDeQuantidade: number,
  desconhecidos: number,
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
  return partes.join(' ');
}
