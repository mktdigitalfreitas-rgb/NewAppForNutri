/**
 * As contas da lista de compras. Sem React: é a parte que dá para testar.
 *
 * A lista vem do servidor já agrupada por setor do mercado e já somada por
 * unidade. O que falta é o que só a tela sabe: como se escreve "300 g e 2
 * unidades" numa linha só, quanto já foi para o carrinho, e qual semana a
 * pessoa está olhando.
 *
 * **Nenhuma destas funções fala de caloria.** A lista de compras é a função
 * em que a tentação é maior ("o carrinho da semana soma tanto") e seria
 * exatamente o número que a chave `show_calories` existe para esconder. O
 * servidor não manda, e aqui não se calcula.
 */
import type { ItemDaCompra, ListaDeCompras } from '@/api/tipos';

/** Os rótulos das unidades que o leitor do plano reconhece, no plural certo. */
const PLURAL_DA_UNIDADE: Record<string, { um: string; outros: string }> = {
  g: { um: 'g', outros: 'g' },
  kg: { um: 'kg', outros: 'kg' },
  ml: { um: 'ml', outros: 'ml' },
  l: { um: 'l', outros: 'l' },
  unidade: { um: 'unidade', outros: 'unidades' },
  fatia: { um: 'fatia', outros: 'fatias' },
  colher: { um: 'colher', outros: 'colheres' },
  xicara: { um: 'xícara', outros: 'xícaras' },
  concha: { um: 'concha', outros: 'conchas' },
  copo: { um: 'copo', outros: 'copos' },
};

function numeroCurto(valor: number): string {
  return Number.isInteger(valor) ? String(valor) : String(valor).replace('.', ',');
}

/**
 * "300 g · 2 unidades".
 *
 * Unidades diferentes NÃO viram um número só, e é de propósito: somar "2
 * colheres" com "300 g" exigiria uma tabela de densidade que o app não tem, e
 * errar a conta de uma compra é mandar a pessoa ao mercado com a quantidade
 * errada. Separar é honesto; somar seria chute.
 */
export function textoDaQuantidade(item: ItemDaCompra): string | null {
  const partes = item.quantidades
    .filter((quantidade) => Number.isFinite(quantidade.valor) && quantidade.valor > 0)
    .map((quantidade) => {
      const formas = PLURAL_DA_UNIDADE[quantidade.unidade];
      const rotulo = formas
        ? quantidade.valor === 1
          ? formas.um
          : formas.outros
        : quantidade.unidade;
      return `${numeroCurto(quantidade.valor)} ${rotulo}`;
    });
  return partes.length > 0 ? partes.join(' · ') : null;
}

/** Quantos itens já foram para o carrinho, e de quantos. */
export function contagemDeMarcados(lista: ListaDeCompras | null): {
  marcados: number;
  total: number;
} {
  let marcados = 0;
  let total = 0;
  for (const setor of lista?.setores ?? []) {
    for (const item of setor.itens) {
      total += 1;
      if (item.marcado) marcados += 1;
    }
  }
  return { marcados, total };
}

/** `true` quando não há uma linha sequer para comprar. */
export function listaVazia(lista: ListaDeCompras | null): boolean {
  return contagemDeMarcados(lista).total === 0;
}

/**
 * A segunda-feira da semana de uma data ISO.
 *
 * A mesma conta do servidor (`segundaDaSemana`), repetida aqui porque a tela
 * precisa saber para qual semana pedir ANTES de receber a resposta — senão o
 * botão "semana anterior" não teria o que mandar na primeira vez.
 *
 * Em UTC, como todo o resto das datas do app: `new Date('2026-12-31')` é
 * meia-noite UTC, e usar a hora local faria a semana virar um dia antes para
 * quem está no Brasil.
 */
export function segundaDaSemana(data: string): string {
  const d = new Date(`${data}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) return data;
  // `getUTCDay()`: 0 é domingo. A semana da compra começa na segunda, então
  // domingo pertence à semana que começou SEIS dias antes.
  const dia = d.getUTCDay();
  const recuo = dia === 0 ? 6 : dia - 1;
  d.setUTCDate(d.getUTCDate() - recuo);
  return d.toISOString().slice(0, 10);
}

/** Anda uma semana para trás ou para a frente, sempre caindo numa segunda. */
export function somarSemanas(data: string, semanas: number): string {
  const d = new Date(`${segundaDaSemana(data)}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) return data;
  d.setUTCDate(d.getUTCDate() + semanas * 7);
  return d.toISOString().slice(0, 10);
}

/**
 * A marcação aplicada na tela, sem esperar a resposta do servidor.
 *
 * No corredor do mercado a rede cai, e um visto que só aparece depois de uma
 * ida ao servidor faz a pessoa tocar duas vezes. A tela marca na hora e
 * desfaz se o servidor recusar — e ele recusa em um caso previsto: o teto de
 * marcações por semana.
 */
export function comItemMarcado(
  lista: ListaDeCompras,
  chave: string,
  marcado: boolean,
): ListaDeCompras {
  return {
    ...lista,
    setores: lista.setores.map((setor) => ({
      ...setor,
      itens: setor.itens.map((item) => (item.chave === chave ? { ...item, marcado } : item)),
    })),
  };
}
