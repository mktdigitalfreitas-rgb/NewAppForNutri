/**
 * A lista de compras da semana, montada a partir do plano.
 *
 * ---------------------------------------------------------------------------
 * POR QUE A LISTA NÃO É GUARDADA
 * ---------------------------------------------------------------------------
 *
 * Ela é derivada do plano a CADA leitura. Se fosse uma cópia gravada, o plano
 * que o nutricionista muda na quarta-feira deixaria a lista velha no aparelho
 * da pessoa, e uma lista de compras errada é pior do que lista nenhuma — ela
 * manda comprar.
 *
 * O que precisa de banco é o que a PESSOA marcou, porque ela marca no mercado
 * e precisa reencontrar no mesmo estado. A marcação é por semana e presa à
 * chave do item (nome normalizado), não a um id de linha do plano: assim
 * renomear "Arroz integral" para "arroz integral" não desmarca nada.
 *
 * ---------------------------------------------------------------------------
 * OS DOIS CASOS REAIS DE PLANO QUE MUDA NO MEIO DA SEMANA
 * ---------------------------------------------------------------------------
 *
 *  1. **Refeição acrescentada na quarta.** Ela vale a partir da quarta
 *     (`effective_from`, migração 8), então conta 5 dias na semana, não 7. A
 *     lista é montada dia a dia, e é isso que faz a conta certa sozinha.
 *  2. **Item que SAI do plano depois de a pessoa já ter marcado.** Ele some
 *     da lista — mas a marcação dele fica, e volta em `foraDoPlano`: "você
 *     marcou isto e ele não está mais no plano desta semana". Sumir em
 *     silêncio faria a pessoa achar que esqueceu de marcar; apagar a marca
 *     faria pior, porque ela já comprou.
 */
import type { Db } from '../db/index.js';
import { addDays, datesBetween, weekdayOf } from '../lib/dates.js';
import { esconderNumerosSeNecessario } from '../lib/numeros-de-dieta.js';
import {
  agruparItens,
  chaveDoItem,
  itensDoTextoDoPlano,
  porSetor,
  setorDoGrupo,
  type CitacaoDeItem,
  type SetorDaLista,
} from '../lib/lista-de-compras.js';
import { minMatchScore, searchFoods } from './foods.js';
import { listDietMealsOn, mealsOnDate } from './plan.js';

export interface ListaDeCompras {
  weekStart: string;
  weekEnd: string;
  setores: Array<SetorDaLista & { itens: Array<SetorDaLista['itens'][number] & { marcado: boolean }> }>;
  /** Itens marcados que não estão mais no plano desta semana. */
  foraDoPlano: Array<{ chave: string; marcadoEm: string }>;
  /** Quantas refeições do plano não citaram alimento nenhum no texto. */
  refeicoesSemTexto: number;
}

/**
 * Monta a lista da semana que começa em `weekStart` (segunda-feira).
 *
 * O setor de cada item vem do grupo do alimento na base TACO, quando o nome
 * casa com ela acima do mesmo limiar usado pela análise de foto. Não casou:
 * setor "Conferir". Em nenhum caso a base é usada para número de caloria aqui
 * — lista de compras não tem caloria.
 */
export async function montarListaDeCompras(
  db: Db,
  patientId: number,
  weekStart: string,
  opcoes: { mostraNumeros: boolean },
): Promise<ListaDeCompras> {
  const weekEnd = addDays(weekStart, 6);
  const dias = datesBetween(weekStart, weekEnd);

  /**
   * Conta quantas vezes cada texto de refeição aparece na semana. Duas
   * refeições diferentes com o mesmo texto somam, e a mesma refeição em sete
   * dias conta sete — que é a conta que a pessoa faz no mercado.
   */
  const vezesPorTexto = new Map<string, number>();
  /** Refeições do plano cujo texto não cita alimento nenhum, contadas uma vez. */
  const semTexto = new Set<number>();

  for (const dia of dias) {
    const doDia = mealsOnDate(await listDietMealsOn(db, patientId, dia), dia, weekdayOf(dia));
    for (const refeicao of doDia) {
      // Arquivada deixa de ser comprada: `listDietMealsOn` traz as arquivadas
      // que valiam naquele dia, e para a lista de compras o que importa é o
      // que ainda vale.
      if (refeicao.archived_at) continue;
      /**
       * O FILTRO DE NÚMEROS ENTRA AQUI, ANTES DE QUALQUER COISA.
       *
       * Esta lista nasce do texto cru do plano, e o número de caloria vem
       * escrito dentro dele: "Café de 400 kcal com 30 g de proteína" virava
       * o NOME de um item da lista — e também a `chave` dele, que é o nome
       * normalizado. Com `show_calories` desligada, `/me/plan` e `/me/today`
       * escondiam o número e a lista de compras o devolvia inteiro, na
       * mesma semana, para a mesma pessoa.
       *
       * Filtrar na ENTRADA, e não na saída, é de propósito: o número
       * contamina o nome, a chave e `foraDoPlano`, e filtrar só o que a tela
       * desenha deixaria a chave vazando. A porção de comida em gramas
       * sobrevive ao filtro ("150 g de arroz" continua inteiro), que é o que
       * a lista de compras precisa para ter quantidade.
       */
      const texto = (
        esconderNumerosSeNecessario(refeicao.description, opcoes.mostraNumeros) ?? ''
      ).trim();
      if (texto === '' || itensDoTextoDoPlano(texto).length === 0) {
        semTexto.add(refeicao.id);
        continue;
      }
      vezesPorTexto.set(texto, (vezesPorTexto.get(texto) ?? 0) + 1);
    }
  }

  const citacoes: CitacaoDeItem[] = [];
  const limiar = minMatchScore();
  for (const [texto, vezes] of vezesPorTexto) {
    for (const item of itensDoTextoDoPlano(texto)) {
      const [melhor] = await searchFoods(db, item.nome, { limit: 1 });
      const setor =
        melhor && melhor.score >= limiar ? setorDoGrupo(melhor.food.group_name) : 'outros';
      citacoes.push({ ...item, setor, vezes });
    }
  }

  const itens = agruparItens(citacoes);
  const marcados = await lerMarcacoes(db, patientId, weekStart);
  const chavesDoPlano = new Set(itens.map((item) => item.chave));

  return {
    weekStart,
    weekEnd,
    setores: porSetor(itens).map((grupo) => ({
      ...grupo,
      itens: grupo.itens.map((item) => ({ ...item, marcado: marcados.has(item.chave) })),
    })),
    /**
     * As marcações que saíram do plano. A chave passa pelo filtro também:
     * uma marcação gravada ANTES de a chave ser desligada guarda o nome como
     * ele era ("cafe de 400 kcal com 30 g de proteina"), e devolvê-la aqui
     * reabriria a mesma porta por outro campo.
     */
    foraDoPlano: [...marcados.entries()]
      .filter(([chave]) => !chavesDoPlano.has(chave))
      .map(([chave, marcadoEm]) => ({
        chave: esconderNumerosSeNecessario(chave, opcoes.mostraNumeros) ?? chave,
        marcadoEm,
      })),
    refeicoesSemTexto: semTexto.size,
  };
}

/** As marcações daquela semana: chave do item → quando foi marcado. */
export async function lerMarcacoes(
  db: Db,
  patientId: number,
  weekStart: string,
): Promise<Map<string, string>> {
  const linhas = await db.all<{ item_key: string; checked_at: string }>(
    `SELECT item_key, checked_at FROM shopping_checks
      WHERE patient_id = @patientId AND week_start = @weekStart`,
    { patientId, weekStart },
  );
  return new Map(linhas.map((linha) => [linha.item_key, linha.checked_at]));
}

/**
 * Marca ou desmarca um item.
 *
 * A chave é normalizada aqui também, e não só na montagem: o app manda a
 * chave que recebeu, mas uma chamada escrita à mão não pode criar uma
 * marcação que a lista nunca reencontra.
 */
/**
 * Teto de marcações por semana.
 *
 * Uma semana de plano alimentar de verdade tem dezenas de itens — nunca
 * centenas. O teto não existe para a pessoa que faz compras: existe porque a
 * marcação é a ÚNICA coisa que o paciente grava sem nenhuma revisão, e sem
 * teto ele grava linhas sem fim em `shopping_checks`.
 */
export const MAX_MARCACOES_POR_SEMANA = 200;

/** Quantos itens já estão marcados nesta semana. */
export async function contarMarcacoes(
  db: Db,
  patientId: number,
  weekStart: string,
): Promise<number> {
  const linha = await db.get<{ total: number }>(
    `SELECT COUNT(*)::int AS total FROM shopping_checks
      WHERE patient_id = @patientId AND week_start = @weekStart`,
    { patientId, weekStart },
  );
  return Number(linha?.total ?? 0);
}

export async function marcarItem(
  db: Db,
  entrada: { patientId: number; weekStart: string; itemKey: string; checked: boolean },
): Promise<string> {
  const chave = chaveDoItem(entrada.itemKey);
  if (entrada.checked) {
    await db.run(
      `INSERT INTO shopping_checks (patient_id, week_start, item_key)
       VALUES (@patientId, @weekStart, @chave)
       ON CONFLICT (patient_id, week_start, item_key) DO NOTHING`,
      { patientId: entrada.patientId, weekStart: entrada.weekStart, chave },
    );
  } else {
    await db.run(
      `DELETE FROM shopping_checks
        WHERE patient_id = @patientId AND week_start = @weekStart AND item_key = @chave`,
      { patientId: entrada.patientId, weekStart: entrada.weekStart, chave },
    );
  }
  return chave;
}
