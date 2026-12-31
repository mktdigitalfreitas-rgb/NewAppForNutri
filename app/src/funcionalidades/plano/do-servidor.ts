/**
 * A tradução entre o plano do SERVIDOR e o plano dos COMPONENTES.
 *
 * ===========================================================================
 * Por que este arquivo existe: as duas pontas nunca foram exercitadas juntas
 * ===========================================================================
 *
 * `variantesParaOApp()` (api/src/routes/presenters.ts) e
 * `escolha-de-equivalentes.tsx` (src/ui) foram escritos para o mesmo plano
 * alimentar e **não falam a mesma língua**. Os dois lados compilam; nenhum
 * compilador reclamou; e ninguém nunca passou um pelo outro. São quatro
 * divergências, e a última é a que estraga a tela sem quebrar nada:
 *
 *  1. **Nome do campo.** O servidor manda `opcoes`; o componente espera
 *     `equivalentes`. `semQuantidade` ↔ `aVontade`.
 *  2. **Tipo do id.** O servidor manda número (é a chave do banco); o
 *     componente espera texto, porque a escolha do paciente é gravada por
 *     chave de objeto.
 *  3. **A variante não tem resumo.** O servidor manda `refeicoes` inteiras;
 *     `VarianteDoDia` quer `nome` e um `resumo` curto ("4 refeições") — e sem
 *     ele trocar de pílula parece defeito, porque a lista encolhe sem
 *     explicação.
 *  4. **`medida` quer dizer coisas DIFERENTES nos dois lados.** No servidor,
 *     `descricao` é o equivalente inteiro, como estava no PDF —
 *     "2 escumadeiras médias cheias de arroz tipo 1 cozido (170 g)" — e
 *     `medida` é a medida caseira EXTRAÍDA dela: "2 escumadeiras médias
 *     cheias". É um PEDAÇO do texto, não um complemento. No componente,
 *     `textoDoEquivalente()` monta `"${texto} (${medida})"`, porque lá
 *     `medida` é a quantidade — "170 g". Ligar um no outro sem traduzir
 *     imprimiria:
 *
 *       2 escumadeiras médias cheias de arroz tipo 1 cozido (170 g)
 *         (2 escumadeiras médias cheias)
 *
 *     Uma linha errada, mais comprida, e com a gramagem no lugar errado — em
 *     TODAS as linhas do plano. Nada falharia: nem tipo, nem teste, nem lint.
 *
 * O conserto é deste lado, e só deste lado: a API já está documentada, já tem
 * teste e já está em uso. {@link separarMedida} desfaz o que o PDF juntou,
 * devolvendo o alimento e a quantidade separados, e usando a unidade COMO
 * ESTAVA ESCRITA — "200 ml" não vira "200 g" (o leitor do servidor guarda
 * mililitro em `gramas`, que é um atalho dele, não uma verdade).
 *
 * Sem React de propósito: é a parte que dá para testar, e é a parte que
 * estava errada.
 */
import type {
  ItemDoPlanoApi,
  OpcaoDoPlanoApi,
  RefeicaoDaVarianteApi,
  VarianteDoPlanoApi,
} from '@/api/tipos';
import { t } from '@/i18n';
/*
 * Direto de `@/ui/equivalentes`, e não do barril `@/ui`: o barril arrasta a
 * árvore inteira de componentes (React Native, Reanimated, ícones) e este
 * módulo precisa rodar no runner de nó, sem aparelho. `equivalentes.ts` é
 * puro de propósito — é a metade testável do contrato.
 */
import type { Equivalente, ItemDoPlano, VarianteDoDia } from '@/ui/equivalentes';

/**
 * A quantidade no fim do texto, entre parênteses: "(170 g)", "(200 ml)".
 *
 * Ancorada no FIM e restrita a número + unidade: "(ou 2 fatias)" e
 * "(sem açúcar)" não casam, e é por isso que a regra não é "o último
 * parêntese". Também aceita o `1/2` que aparece em plano escrito à mão.
 */
const QUANTIDADE_NO_FIM =
  /\s*\((\d+(?:[.,]\d+)?(?:\/\d+)?\s*(?:g|gr|gramas?|ml|mls|l|kg|un|unidades?)\.?)\)\s*$/i;

/**
 * Separa o alimento da quantidade, como o componente os espera.
 *
 * Devolve a `medida` com a unidade que estava escrita. Quando o texto não tem
 * quantidade entre parênteses, cai para `gramas` — e aí usa "g", porque é o
 * único caso em que o número chega sem unidade nenhuma.
 */
export function separarMedida(
  descricao: string,
  gramas: number | null = null,
): { texto: string; medida: string | null } {
  const bruto = descricao.trim();
  const casa = QUANTIDADE_NO_FIM.exec(bruto);
  if (casa) {
    const texto = bruto.slice(0, casa.index).trim();
    const medida = casa[1]!.replace(/\s+/g, ' ').replace(/\.$/, '').trim();
    // Um equivalente que é SÓ a quantidade ("(170 g)" sozinho) não vira texto
    // vazio: aí a quantidade é tudo o que há, e é ela que a linha mostra.
    return texto.length > 0 ? { texto, medida } : { texto: bruto, medida: null };
  }
  if (gramas !== null && Number.isFinite(gramas) && gramas > 0) {
    return { texto: bruto, medida: `${formatarGramas(gramas)} g` };
  }
  return { texto: bruto, medida: null };
}

function formatarGramas(valor: number): string {
  return Number.isInteger(valor) ? String(valor) : String(valor).replace('.', ',');
}

/** Uma opção do servidor vira um equivalente do componente. */
export function equivalenteDoServidor(opcao: OpcaoDoPlanoApi): Equivalente {
  const { texto, medida } = separarMedida(opcao.descricao, opcao.gramas);
  return { id: String(opcao.id), texto, medida };
}

/**
 * Uma linha do plano.
 *
 * `aVontade` vem de `semQuantidade`, e não de `opcoes.length === 1`: as duas
 * coisas são diferentes, e `equivalentes.ts` explica por quê — uma linha de
 * alternativa única ainda é uma quantidade a respeitar.
 */
export function itemDoServidor(item: ItemDoPlanoApi): ItemDoPlano {
  return {
    id: String(item.id),
    equivalentes: item.opcoes.map(equivalenteDoServidor),
    aVontade: item.semQuantidade,
  };
}

/** Uma refeição de uma variante, já pronta para a tela. */
export interface RefeicaoMontada {
  id: number;
  nome: string;
  horario: string | null;
  notas: string | null;
  /**
   * Ausente ou `null` quando a exibição de calorias está desligada. A tela
   * confere com `!= null` — nunca com `?? 0`, que imprimiria "0 kcal".
   */
  kcal?: number | null;
  /** As linhas, agrupadas pela seção que o PDF declarava. */
  secoes: { nome: string | null; itens: ItemDoPlano[] }[];
  /** O trecho original de cada linha, por id — para o "não entendido". */
  originais: Record<string, string>;
  /** Os ids das linhas que o leitor NÃO entendeu. Nunca são escondidos. */
  naoEntendidos: string[];
}

export interface VarianteMontada {
  /** O que vai para `<VariantesDoDia/>`. */
  seletor: VarianteDoDia;
  padrao: boolean;
  refeicoes: RefeicaoMontada[];
}

/**
 * As seções, na ordem em que vieram, sem perder a linha sem seção.
 *
 * Agrupa por seção CONSECUTIVA e não por nome: o PDF repete "ALMOÇO" e
 * "LANCHE" em refeições diferentes, e juntar tudo que se chama igual
 * embaralharia a ordem que a nutricionista escreveu.
 */
function agruparPorSecao(itens: ItemDoPlanoApi[]): RefeicaoMontada['secoes'] {
  const saida: RefeicaoMontada['secoes'] = [];
  for (const item of itens) {
    const ultima = saida[saida.length - 1];
    if (ultima && ultima.nome === item.secao) ultima.itens.push(itemDoServidor(item));
    else saida.push({ nome: item.secao, itens: [itemDoServidor(item)] });
  }
  return saida;
}

export function refeicaoDoServidor(refeicao: RefeicaoDaVarianteApi): RefeicaoMontada {
  const originais: Record<string, string> = {};
  const naoEntendidos: string[] = [];
  for (const item of refeicao.itens) {
    originais[String(item.id)] = item.original;
    if (!item.entendido) naoEntendidos.push(String(item.id));
  }
  return {
    id: refeicao.id,
    nome: refeicao.nome,
    horario: refeicao.horario,
    notas: refeicao.notas,
    ...(refeicao.kcal === undefined ? {} : { kcal: refeicao.kcal }),
    secoes: agruparPorSecao(refeicao.itens),
    originais,
    naoEntendidos,
  };
}

/**
 * O resumo que vai debaixo do nome da variante.
 *
 * Conta REFEIÇÕES, e nada além: é o que muda quando se troca de variante, e é
 * o que explica a lista encolher. Nada de "1 850 kcal" aqui, nem quando a
 * chave de calorias está ligada — o seletor não é lugar de número de energia,
 * e com a chave desligada seria vazamento.
 */
export function resumoDaVariante(refeicoes: readonly { nome: string }[]): string {
  const n = refeicoes.length;
  return n === 1 ? t('plano.umaRefeicao') : t('plano.nRefeicoes', { n });
}

export function varianteDoServidor(variante: VarianteDoPlanoApi): VarianteMontada {
  const refeicoes = variante.refeicoes.map(refeicaoDoServidor);
  return {
    seletor: {
      id: String(variante.id),
      nome: variante.nome,
      resumo: refeicoes.length > 0 ? resumoDaVariante(refeicoes) : null,
    },
    padrao: variante.padrao,
    refeicoes,
  };
}

export function variantesDoServidor(
  variantes: readonly VarianteDoPlanoApi[] | undefined,
): VarianteMontada[] {
  return (variantes ?? []).map(varianteDoServidor);
}

/**
 * A variante que a tela abre quando o paciente ainda não escolheu nenhuma.
 *
 * A marcada como padrão pela nutricionista; senão a primeira. Uma escolha
 * gravada que não existe mais no plano novo some sem alarde — a mesma
 * tolerância de `varianteEmVigor`, e pelo mesmo motivo: o plano novo manda.
 */
export function varianteInicial(
  variantes: readonly VarianteMontada[],
  escolhida?: string | null,
): string | null {
  if (variantes.length === 0) return null;
  const gravada = variantes.find((variante) => variante.seletor.id === escolhida);
  if (gravada) return gravada.seletor.id;
  const padrao = variantes.find((variante) => variante.padrao);
  return (padrao ?? variantes[0])?.seletor.id ?? null;
}

/**
 * O rótulo que vai ao leitor de tela em cada linha: "Almoço", "Almoço ·
 * Acompanhamentos". Sem ele, uma folha de equivalentes aberta no meio do
 * plano não diz de qual refeição é.
 */
export function contextoDaLinha(refeicao: string, secao: string | null): string {
  return secao ? `${refeicao} · ${secao}` : refeicao;
}
