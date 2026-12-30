/**
 * Lista de compras: do texto do plano para itens com quantidade e setor.
 *
 * ---------------------------------------------------------------------------
 * O QUE ESTE ARQUIVO DECIDE
 * ---------------------------------------------------------------------------
 *
 * O plano alimentar deste app é TEXTO escrito pelo nutricionista ("150 g de
 * arroz integral, 100 g de feijão e 1 filé de frango"), e não uma lista de
 * alimentos escolhidos da base — o "plano calculado" é um [S] do PRD que não
 * existe ainda. Então a lista de compras nasce de ler esse texto.
 *
 * A regra que vale para tudo aqui: **nada é inventado**. Quantidade só existe
 * quando está escrita no plano; o item sem quantidade entra na lista com o
 * nome e sem número, dizendo que o plano não disse quanto. Uma lista de
 * compras com uma quantidade chutada manda a pessoa comprar o que o
 * nutricionista não pediu — e ela só descobre no caixa.
 *
 * O que NÃO entra: as substituições. Elas são alternativas ("troque o arroz
 * por quinoa"), e comprar as duas é exatamente o erro que a substituição
 * existe para evitar.
 */
import { normalize, singularize, tokenize } from './text.js';

/** Os setores em que um mercado de verdade está dividido. */
export type Setor =
  | 'hortifruti'
  | 'acougue'
  | 'peixaria'
  | 'laticinios'
  | 'mercearia'
  | 'bebidas'
  | 'outros';

export const ROTULO_DO_SETOR: Record<Setor, string> = {
  hortifruti: 'Hortifrúti',
  acougue: 'Açougue',
  peixaria: 'Peixaria',
  laticinios: 'Laticínios, ovos e frios',
  mercearia: 'Mercearia',
  bebidas: 'Bebidas',
  outros: 'Conferir',
};

/** A ordem em que a lista é mostrada — a de quem anda pelo mercado. */
export const ORDEM_DOS_SETORES: Setor[] = [
  'hortifruti',
  'acougue',
  'peixaria',
  'laticinios',
  'mercearia',
  'bebidas',
  'outros',
];

/**
 * De que setor é um alimento, pelo grupo da TACO.
 *
 * O grupo vem da base oficial, então o mapa é pequeno e fechado: são 15
 * grupos. Grupo desconhecido (ou alimento que não casou com a base) cai em
 * `outros`, que a tela chama de "Conferir" — e é honesto, porque ali a pessoa
 * precisa olhar o plano.
 */
export function setorDoGrupo(grupo: string | null | undefined): Setor {
  const g = normalize(grupo ?? '');
  if (g === '') return 'outros';
  if (g.includes('verdura') || g.includes('hortalica') || g.includes('fruta')) return 'hortifruti';
  if (g.includes('carne')) return 'acougue';
  if (g.includes('pescado') || g.includes('frutos do mar')) return 'peixaria';
  if (g.includes('leite') || g.includes('ovo')) return 'laticinios';
  if (g.includes('bebida')) return 'bebidas';
  if (
    g.includes('cereai') ||
    g.includes('cereal') ||
    g.includes('leguminosa') ||
    g.includes('gordura') ||
    g.includes('acucarado') ||
    g.includes('noze') ||
    g.includes('semente') ||
    g.includes('industrializado') ||
    g.includes('miscelanea') ||
    g.includes('preparado')
  ) {
    return 'mercearia';
  }
  return 'outros';
}

/** Unidades que o plano costuma usar. Nenhuma delas é convertida em outra. */
export type Unidade =
  | 'g'
  | 'kg'
  | 'ml'
  | 'l'
  | 'unidade'
  | 'fatia'
  | 'colher'
  | 'xicara'
  | 'concha'
  | 'copo';

const UNIDADES: Array<{ unidade: Unidade; formas: string[] }> = [
  { unidade: 'g', formas: ['g', 'gr', 'grama', 'gramas'] },
  { unidade: 'kg', formas: ['kg', 'quilo', 'quilos'] },
  { unidade: 'ml', formas: ['ml', 'mililitro', 'mililitros'] },
  { unidade: 'l', formas: ['l', 'litro', 'litros'] },
  { unidade: 'unidade', formas: ['un', 'und', 'unidade', 'unidades'] },
  { unidade: 'fatia', formas: ['fatia', 'fatias'] },
  { unidade: 'colher', formas: ['colher', 'colheres'] },
  { unidade: 'xicara', formas: ['xicara', 'xicaras'] },
  { unidade: 'concha', formas: ['concha', 'conchas'] },
  { unidade: 'copo', formas: ['copo', 'copos'] },
];

/**
 * A unidade que esta palavra nomeia, ou `null` quando não é unidade.
 *
 * Exportada porque o registro por texto livre lê quantidade também no FIM do
 * pedaço ("arroz 250g"), e duas tabelas de unidades divergiriam na primeira
 * correção.
 */
export function unidadeDaPalavra(palavra: string): Unidade | null {
  const limpa = normalize(palavra);
  return UNIDADES.find((u) => u.formas.includes(limpa))?.unidade ?? null;
}

export interface Quantidade {
  valor: number;
  unidade: Unidade;
}

export interface ItemDoPlano {
  /** O nome como o nutricionista escreveu, sem a quantidade. */
  nome: string;
  /** `null` quando o plano não disse quanto. Nunca é chutada. */
  quantidade: Quantidade | null;
}

/**
 * Separa o texto de uma refeição nos alimentos que ele cita.
 *
 * Quebra por linha, por vírgula, por ponto e vírgula e pelo " e " que liga
 * dois alimentos — é assim que as pessoas escrevem plano alimentar. O " e "
 * dentro de uma palavra não conta (o espaço em volta é obrigatório).
 */
export function pedacosDoTexto(texto: string): string[] {
  return texto
    .split(/[\n;,]+|\s+e\s+|\s+\+\s+/i)
    .map((pedaco) => pedaco.trim())
    .filter((pedaco) => pedaco.length > 0);
}

/**
 * Lê a quantidade escrita no começo de um pedaço.
 *
 * Aceita "150 g de arroz", "1 filé de frango", "2 fatias de pão",
 * "0,5 L de leite". Sem número no começo, devolve `null` — e aí a lista
 * mostra o item sem quantidade, em vez de inventar uma.
 */
export function lerQuantidade(pedaco: string): { quantidade: Quantidade | null; resto: string } {
  const casou = /^(\d+(?:[.,]\d+)?)\s*([a-zà-ÿ]+)?\.?\s*(.*)$/i.exec(pedaco.trim());
  if (!casou) return { quantidade: null, resto: pedaco.trim() };

  const valor = Number(casou[1]!.replace(',', '.'));
  if (!Number.isFinite(valor) || valor <= 0) return { quantidade: null, resto: pedaco.trim() };

  const palavra = normalize(casou[2] ?? '');
  const achada = UNIDADES.find((u) => u.formas.includes(palavra));
  if (achada) {
    return { quantidade: { valor, unidade: achada.unidade }, resto: (casou[3] ?? '').trim() };
  }

  /**
   * Número sem unidade ("1 banana", "2 ovos") é CONTAGEM. A palavra que
   * vinha depois do número é parte do nome, então ela volta para o resto —
   * sem isso, "2 ovos cozidos" viraria o item "cozidos".
   */
  const resto = [casou[2] ?? '', casou[3] ?? ''].join(' ').trim();
  return { quantidade: { valor, unidade: 'unidade' }, resto };
}

/** Tira os conectivos que sobram no começo do nome ("de arroz" → "arroz"). */
function limparNome(resto: string): string {
  return resto
    .replace(/^(de|do|da|dos|das)\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Os itens citados no texto de uma refeição do plano.
 *
 * Pedaço que não sobra nome nenhum (só um número, só "de") é descartado.
 */
export function itensDoTextoDoPlano(texto: string | null | undefined): ItemDoPlano[] {
  if (!texto) return [];
  const itens: ItemDoPlano[] = [];
  for (const pedaco of pedacosDoTexto(texto)) {
    const { quantidade, resto } = lerQuantidade(pedaco);
    const nome = limparNome(resto);
    // Precisa sobrar uma palavra de verdade: `tokenize` já tira preposição.
    if (nome.length < 2 || tokenize(nome).length === 0) continue;
    itens.push({ nome: nome.slice(0, 80), quantidade });
  }
  return itens;
}

/**
 * A chave de um item na lista.
 *
 * É o nome normalizado e no singular: é o que sobrevive ao nutricionista
 * reescrever "Arroz integral" como "arroz integral", ou "2 bananas" virar
 * "1 banana" na quarta-feira. A marcação da pessoa no mercado está presa a
 * esta chave, então ela não pode depender de maiúscula nem de plural.
 */
export function chaveDoItem(nome: string): string {
  return tokenize(nome).map(singularize).join(' ');
}

export interface ItemAgrupado {
  chave: string;
  nome: string;
  /** Uma entrada por unidade: "300 g" e "2 unidades" não viram um número só. */
  quantidades: Quantidade[];
  setor: Setor;
  /** Quantas refeições da semana pedem este item. */
  ocorrencias: number;
  /** Verdadeiro quando ao menos uma citação veio sem quantidade. */
  semQuantidade: boolean;
}

export interface CitacaoDeItem extends ItemDoPlano {
  setor: Setor;
  /** Quantas vezes esta citação se repete na semana (dias em que a refeição vale). */
  vezes: number;
}

/**
 * Junta as citações da semana em uma linha por item.
 *
 * Quantidades da MESMA unidade somam; unidades diferentes ficam lado a lado,
 * porque somar "2 fatias" com "100 g" seria inventar uma conversão. O nome
 * mostrado é o mais curto entre os encontrados — "arroz" em vez de "arroz
 * integral cozido sem sal", que é como ele aparece na prateleira.
 */
export function agruparItens(citacoes: CitacaoDeItem[]): ItemAgrupado[] {
  const porChave = new Map<string, ItemAgrupado>();

  for (const citacao of citacoes) {
    const chave = chaveDoItem(citacao.nome);
    if (chave === '') continue;
    const atual =
      porChave.get(chave) ??
      ({
        chave,
        nome: citacao.nome,
        quantidades: [],
        setor: citacao.setor,
        ocorrencias: 0,
        semQuantidade: false,
      } satisfies ItemAgrupado);

    atual.ocorrencias += citacao.vezes;
    if (citacao.nome.length < atual.nome.length) atual.nome = citacao.nome;
    // O setor conhecido ganha de `outros`: basta uma citação ter casado com a
    // base para sabermos em que corredor o item está.
    if (atual.setor === 'outros' && citacao.setor !== 'outros') atual.setor = citacao.setor;

    if (citacao.quantidade === null) {
      atual.semQuantidade = true;
    } else {
      const mesma = atual.quantidades.find((q) => q.unidade === citacao.quantidade!.unidade);
      const total = citacao.quantidade.valor * citacao.vezes;
      if (mesma) mesma.valor = arredondar(mesma.valor + total);
      else atual.quantidades.push({ unidade: citacao.quantidade.unidade, valor: arredondar(total) });
    }
    porChave.set(chave, atual);
  }

  return [...porChave.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

function arredondar(valor: number): number {
  return Math.round(valor * 100) / 100;
}

export interface SetorDaLista {
  setor: Setor;
  rotulo: string;
  itens: ItemAgrupado[];
}

/** Agrupa por setor, na ordem do mercado, pulando setor vazio. */
export function porSetor(itens: ItemAgrupado[]): SetorDaLista[] {
  return ORDEM_DOS_SETORES.map((setor) => ({
    setor,
    rotulo: ROTULO_DO_SETOR[setor],
    itens: itens.filter((item) => item.setor === setor),
  })).filter((grupo) => grupo.itens.length > 0);
}
