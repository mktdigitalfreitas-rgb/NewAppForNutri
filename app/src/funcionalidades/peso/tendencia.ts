/**
 * Peso em tendência — a parte que é só conta (spec 09).
 *
 * A tendência em si vem pronta da API (`trendKg` por ponto, calculada em
 * `api/src/lib/tendencia-de-peso.ts`). Aqui ficam as três perguntas que a
 * tela faz sobre essa série, e que precisam de teste:
 *
 *  - qual é a leitura principal de hoje (tendência) e a secundária (peso cru);
 *  - quanto a tendência andou em 7 e em 30 dias;
 *  - onde a linha do gráfico precisa ser interrompida, porque houve uma
 *    lacuna longa e o trecho não descreve nada.
 *
 * Nada aqui decide SE o peso aparece: isso é da chave `show_weight`, e a API
 * simplesmente não manda `weights` para quem está com ela desligada.
 */
import type { Peso } from '@/api/tipos';

export type EstadoDaTendencia = 'sem_pesagem' | 'calculando' | 'pronta';

export interface LeituraDePeso {
  estado: EstadoDaTendencia;
  /** A tendência de hoje, quando existe. */
  tendenciaKg: number | null;
  /** O último peso cru registrado, que continua visível sempre. */
  ultimoPesoKg: number | null;
  /** A data do último registro. */
  ultimaData: string | null;
}

function ordenados(pesos: readonly Peso[]): Peso[] {
  return [...pesos].sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * O que o topo da tela mostra.
 *
 * `calculando` é o estado honesto de quem tem uma ou duas pesagens: existe
 * peso, ainda não existe tendência. A tela não finge uma linha com dois
 * pontos — ela diz que ainda está juntando.
 */
export function leituraDePeso(pesos: readonly Peso[]): LeituraDePeso {
  const serie = ordenados(pesos);
  const ultimo = serie[serie.length - 1];
  if (!ultimo) {
    return { estado: 'sem_pesagem', tendenciaKg: null, ultimoPesoKg: null, ultimaData: null };
  }
  const tendencia = ultimo.trendKg ?? null;
  return {
    estado: tendencia === null ? 'calculando' : 'pronta',
    tendenciaKg: tendencia,
    ultimoPesoKg: ultimo.weightKg,
    ultimaData: ultimo.date,
  };
}

/**
 * Quanto a tendência andou nos últimos `dias`.
 *
 * Compara a tendência de hoje com a do primeiro ponto dentro da janela. Sem
 * percentual e sem cor: devolve o número com sinal, e quem formata é a tela.
 * `null` quando não há dois pontos com tendência dentro da janela — e aí a
 * tela não mostra a linha, em vez de mostrar um zero que não é verdade.
 */
export function variacaoDaTendencia(pesos: readonly Peso[], dias: number): number | null {
  const comTendencia = ordenados(pesos).filter((p) => typeof p.trendKg === 'number');
  const fim = comTendencia[comTendencia.length - 1];
  if (!fim) return null;

  const limite = somarDiasISO(fim.date, -dias);
  const dentro = comTendencia.filter((p) => p.date >= limite);
  const inicio = dentro[0];
  if (!inicio || inicio.date === fim.date) return null;

  return Number((fim.trendKg! - inicio.trendKg!).toFixed(2));
}

/** Soma dias a uma data `AAAA-MM-DD` sem passar por fuso. */
function somarDiasISO(data: string, dias: number): string {
  const [ano = 0, mes = 1, dia = 1] = data.split('-').map(Number);
  const base = Date.UTC(ano, mes - 1, dia) + dias * 86_400_000;
  return new Date(base).toISOString().slice(0, 10);
}

/**
 * Parte a série nos trechos em que a linha de tendência pode ser desenhada.
 *
 * Quem marca a interrupção é a API (`trendReset`), que conhece o limite de
 * dias — a constante mora lá, num arquivo só, e não é copiada para cá.
 * Trechos de um ponto só continuam na lista: o ponto cru é desenhado, a linha
 * não.
 */
export function trechosDaTendencia(pesos: readonly Peso[]): Peso[][] {
  const trechos: Peso[][] = [];
  for (const ponto of ordenados(pesos)) {
    if (ponto.trendKg === null || ponto.trendKg === undefined) continue;
    if (ponto.trendReset || trechos.length === 0) trechos.push([ponto]);
    else trechos[trechos.length - 1]!.push(ponto);
  }
  return trechos;
}
