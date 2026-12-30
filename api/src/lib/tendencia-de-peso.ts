/**
 * Peso em tendência (spec 09).
 *
 * O peso cru de um dia é quase todo ruído: sal, água, horário da balança.
 * A tendência é uma média móvel exponencial com MEIA-VIDA de 7 dias — um
 * quilo a mais num dia só desloca a linha alguns gramas, e uma mudança
 * sustentada aparece em poucos dias.
 *
 * Três regras que vêm da spec e não são negociáveis:
 *
 *  - Dias sem pesagem NÃO interpolam valor. O peso de um dia qualquer entre
 *    duas pesagens não é inventado; o que muda é o PESO da pesagem seguinte,
 *    proporcional ao tempo decorrido (daí a meia-vida, e não um "alfa" fixo
 *    por amostra).
 *  - Com menos de `minimoDePontos` pesagens não existe tendência: devolve
 *    `trendKg: null` e a tela explica que ainda está calculando.
 *  - Um intervalo maior que `diasParaReiniciar` REINICIA a conta. Misturar
 *    um peso de dois meses atrás com o de hoje não descreve nada.
 *
 * Nada disto é armazenado: a tendência é derivada na consulta (PRD §3).
 * As constantes moram em `config.weightTrend`, arquivo único, como o PRD
 * §2.2.3 já exige para os limites de aderência.
 */
import { config } from '../config.js';
import { daysBetween } from './dates.js';

export interface PontoDePeso {
  date: string;
  weightKg: number;
}

export interface PontoComTendencia extends PontoDePeso {
  /** `null` enquanto não há pesagens suficientes para uma tendência. */
  trendKg: number | null;
  /**
   * Verdadeiro no primeiro ponto depois de uma lacuna longa (e no primeiro
   * ponto da série). A tela usa isto para NÃO atravessar o vazio com uma
   * linha — não há informação nenhuma naquele trecho.
   */
  trendReset?: true;
}

export interface OpcoesDeTendencia {
  meiaVidaEmDias?: number;
  diasParaReiniciar?: number;
  minimoDePontos?: number;
}

function arredondar(valor: number): number {
  return Math.round(valor * 1000) / 1000;
}

/**
 * Devolve a série de pesos em ordem de data, cada ponto com a sua tendência.
 *
 * A entrada pode vir em qualquer ordem; a saída vem sempre crescente por data.
 */
export function serieComTendencia(
  pontos: readonly PontoDePeso[],
  opcoes: OpcoesDeTendencia = {},
): PontoComTendencia[] {
  const meiaVida = opcoes.meiaVidaEmDias ?? config.weightTrend.halfLifeDays;
  const lacuna = opcoes.diasParaReiniciar ?? config.weightTrend.resetGapDays;
  const minimo = opcoes.minimoDePontos ?? config.weightTrend.minPoints;

  const ordenados = [...pontos].sort((a, b) => a.date.localeCompare(b.date));

  // Poucas pesagens: o valor cru é o que existe, e a tela diz isso em
  // palavras. Inventar uma "tendência" de duas medidas seria só o peso cru
  // com outro nome.
  if (ordenados.length < minimo) {
    return ordenados.map((ponto) => ({ ...ponto, trendKg: null }));
  }

  const saida: PontoComTendencia[] = [];
  let tendencia: number | null = null;
  let dataAnterior: string | null = null;

  for (const ponto of ordenados) {
    const distancia = dataAnterior === null ? Infinity : daysBetween(dataAnterior, ponto.date);
    const reinicia = tendencia === null || distancia > lacuna;

    if (reinicia || tendencia === null) {
      tendencia = ponto.weightKg;
      saida.push({ ...ponto, trendKg: arredondar(tendencia), trendReset: true });
    } else {
      // Peso da nova leitura: 1 - (1/2)^(dias/meia-vida). Com um dia de
      // intervalo e meia-vida de 7, são ~9,4% — é o que filtra o ruído.
      const dias = Math.max(distancia, 0);
      const fator = 1 - Math.pow(0.5, dias / meiaVida);
      tendencia = tendencia + fator * (ponto.weightKg - tendencia);
      saida.push({ ...ponto, trendKg: arredondar(tendencia) });
    }
    dataAnterior = ponto.date;
  }

  return saida;
}

/**
 * A tendência de hoje: a do último ponto da série, se houver.
 */
export function tendenciaAtual(pontos: readonly PontoDePeso[]): number | null {
  const serie = serieComTendencia(pontos);
  return serie[serie.length - 1]?.trendKg ?? null;
}
