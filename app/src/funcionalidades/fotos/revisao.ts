import type { ItemDaRefeicao } from '@/api/tipos';

/**
 * A revisão dos itens de uma análise de foto.
 *
 * Esta regra morava dentro da tela e corrompia dado clínico em silêncio
 * (achado B4 do testador). A conta antiga era feita SOBRE O ITEM ATUAL:
 *
 *   fator = gramas novas / gramas atuais
 *
 * Apagar o campo — o que qualquer pessoa faz para digitar outro número —
 * zerava `grams`, e a partir daí o fator era sempre 0: digitar 150 de volta
 * dava 150 g e **0 kcal**, para sempre, e era isso que ia para o banco e para
 * a tela do nutricionista.
 *
 * A conta agora é feita sempre sobre a BASE, que é o item como a análise o
 * devolveu (gramas e nutrientes da tabela oficial). Nenhuma edição depende da
 * anterior, então nenhuma sequência de edições degrada o valor: o campo vazio
 * é um estado da TELA, não uma mutilação do dado.
 */
export interface ItemEmRevisao {
  /** O item como vai para o servidor. */
  item: ItemDaRefeicao;
  /** O item como a análise devolveu. A referência da regra de três. */
  base: ItemDaRefeicao;
  /** O que está escrito no campo de gramas. Texto, porque pode estar vazio. */
  texto: string;
}

export function emRevisao(itens: ItemDaRefeicao[]): ItemEmRevisao[] {
  return itens.map((item) => ({ item, base: item, texto: String(item.grams) }));
}

/** As gramas digitadas, ou `null` quando não dá para ler um número de verdade. */
export function lerGramas(texto: string): number | null {
  const limpo = texto.trim().replace(',', '.');
  if (limpo === '') return null;
  const valor = Number(limpo);
  if (!Number.isFinite(valor) || valor <= 0) return null;
  // 30 kg de arroz num prato é erro de digitação, não refeição.
  if (valor > 5000) return null;
  return valor;
}

/**
 * Aplica as gramas digitadas a um item em revisão.
 *
 * Com texto inválido o item fica com 0 g e sem valores — e a tela avisa, em
 * vez de salvar escondido. A base continua intacta, então basta digitar um
 * número para tudo voltar.
 */
export function ajustarGramas(linha: ItemEmRevisao, texto: string): ItemEmRevisao {
  const g = lerGramas(texto);
  if (g === null) {
    return {
      ...linha,
      texto,
      item: {
        ...linha.item,
        grams: 0,
        kcal: linha.base.kcal === undefined ? undefined : 0,
        protein_g: linha.base.protein_g === undefined ? undefined : 0,
        carb_g: linha.base.carb_g === undefined ? undefined : 0,
        fat_g: linha.base.fat_g === undefined ? undefined : 0,
      },
    };
  }
  const fator = linha.base.grams > 0 ? g / linha.base.grams : 0;
  return {
    ...linha,
    texto,
    item: {
      ...linha.item,
      grams: g,
      kcal: linha.base.kcal === undefined ? undefined : Math.round(linha.base.kcal * fator),
      protein_g: proporcional(linha.base.protein_g, fator),
      carb_g: proporcional(linha.base.carb_g, fator),
      fat_g: proporcional(linha.base.fat_g, fator),
    },
  };
}

function proporcional(valor: number | undefined, fator: number): number | undefined {
  if (valor === undefined) return undefined;
  return Math.round(valor * fator * 10) / 10;
}

/** Soma o que vai ser salvo. `undefined` quando a API omite as calorias. */
export function somarRevisao(
  linhas: ItemEmRevisao[],
): { kcal: number; protein_g: number; carb_g: number; fat_g: number } | undefined {
  if (linhas.length === 0) return undefined;
  if (linhas.every((linha) => linha.item.kcal === undefined)) return undefined;
  return linhas.reduce(
    (total, { item }) => ({
      kcal: total.kcal + (item.kcal ?? 0),
      protein_g: Math.round((total.protein_g + (item.protein_g ?? 0)) * 10) / 10,
      carb_g: Math.round((total.carb_g + (item.carb_g ?? 0)) * 10) / 10,
      fat_g: Math.round((total.fat_g + (item.fat_g ?? 0)) * 10) / 10,
    }),
    { kcal: 0, protein_g: 0, carb_g: 0, fat_g: 0 },
  );
}

/**
 * Quais itens estão com a quantidade por preencher. A tela usa isto para
 * impedir o salvamento: salvar "200 g de arroz, 0 kcal" sem avisar ninguém é
 * pior do que não salvar.
 */
export function itensSemQuantidade(linhas: ItemEmRevisao[]): string[] {
  return linhas.filter((linha) => lerGramas(linha.texto) === null).map((linha) => linha.item.name);
}
