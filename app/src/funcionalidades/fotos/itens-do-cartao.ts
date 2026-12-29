import type { ItemDaRefeicao } from '@/api/tipos';
import type { Confianca, ItemDeRefeicao, OrigemDoItem } from '@/ui';
import { gramas } from '@/formato';

/**
 * De `ItemDaRefeicao` (o que a API devolve) para `ItemDeRefeicao` (o que
 * `MealCard` e `PhotoReview` desenham).
 *
 * A tradução não é cosmética: a API distingue quatro fontes (`taco`, `tbca`,
 * `ia`, `manual`) e o componente três (`taco`, `ia`, `manual`), porque o que
 * muda na tela é "veio de tabela oficial" x "foi estimado" x "você digitou".
 * TBCA é tabela oficial igual à TACO, então entra como conferido — o nome da
 * tabela aparece no rodapé da tela, não em etiqueta por item.
 */
export function origemDoApi(source: ItemDaRefeicao['source']): OrigemDoItem {
  if (source === 'ia') return 'ia';
  if (source === 'manual') return 'manual';
  return 'taco';
}

const confiancaDoApi: Record<'high' | 'medium' | 'low', Confianca> = {
  high: 'alta',
  medium: 'media',
  low: 'baixa',
};

/** Itens de uma refeição já registrada, para o `MealCard`. */
export function itensDoCartao(itens: ItemDaRefeicao[]): ItemDeRefeicao[] {
  return itens.map((item) => ({
    nome: item.name,
    medida: item.grams > 0 ? gramas(item.grams) : undefined,
    kcal: item.kcal,
    origem: origemDoApi(item.source),
  }));
}

/**
 * Itens de uma análise em revisão, para o `PhotoReview`. O `id` é o índice:
 * nada identifica um item analisado antes de ele virar linha no banco, e o
 * índice é o que a tela usa para editar e remover.
 */
export function itensDaAnalise(itens: ItemDaRefeicao[]) {
  return itens.map((item, indice) => ({
    id: String(indice),
    nome: item.name,
    medida: item.grams > 0 ? gramas(item.grams) : undefined,
    kcal: item.kcal,
    origem: origemDoApi(item.source),
    confianca: item.confidence ? confiancaDoApi[item.confidence] : undefined,
  }));
}
