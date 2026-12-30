import { useContext } from 'react';
import { Easing, ReduceMotion, useReducedMotion } from 'react-native-reanimated';
import type { WithSpringConfig, WithTimingConfig } from 'react-native-reanimated';
import { ContextoDeMovimento } from './contexto';

/**
 * Movimento.
 *
 * Regra que organiza tudo: animação é RESPOSTA, não enfeite. Toda animação
 * responde a algo que a pessoa fez, ou revela algo que chegou. Nada se mexe
 * sozinho em laço — a única exceção declarada é o `Skeleton`.
 *
 * Nenhum componente consulta a preferência de movimento reduzido por conta
 * própria: todos recebem a configuração pronta de `useMovimento()`, para que
 * não exista um esquecido.
 */

export const duracao = {
  /** Abaixo de 100 ms a pessoa sente como instantâneo. */
  instantaneo: 90,
  rapido: 140,
  normal: 220,
  lento: 360,
  contagem: 900,
  anel: 1100,
} as const;

export const curva = {
  /** Desacelera forte no fim. Tudo que ENTRA na tela. */
  saida: Easing.bezier(0.2, 0, 0, 1),
  /** Acelera. Tudo que SAI da tela. */
  entrada: Easing.bezier(0.4, 0, 1, 1),
  /** Simétrica. Troca de cor e de opacidade. */
  suave: Easing.bezier(0.4, 0, 0.2, 1),
};

/**
 * Molas. Mola física em tudo que a pessoa tocou ou arrastou: ela responde ao
 * gesto, uma curva de duração fixa não.
 *
 * Teto do app: nada ultrapassa ~6% do valor final. É saúde, não um jogo.
 */
export const mola: WithSpringConfig = { damping: 18, stiffness: 180, mass: 1 };
export const molaSuave: WithSpringConfig = { damping: 26, stiffness: 120, mass: 1 };
export const molaViva: WithSpringConfig = { damping: 13, stiffness: 260, mass: 0.9 };
export const molaPressao: WithSpringConfig = { damping: 20, stiffness: 400, mass: 0.7 };
/**
 * A mola da barra de abas que encolhe e volta a abrir.
 *
 * ~260 ms até o repouso visual: com `mass: 1`, a frequência natural é
 * √300 ≈ 17,3 rad/s e o amortecimento 30 / (2·√300) ≈ 0,87, o que dá
 * 4 / (0,87 · 17,3) ≈ 0,26 s. Menos de 1% de ultrapassagem — a barra chega e
 * para, não quica. O teto do app é 6%.
 */
export const molaDaBarra: WithSpringConfig = { damping: 30, stiffness: 300, mass: 1 };

export type Movimento = {
  /** `true` quando o sistema pede menos movimento. */
  reduzido: boolean;
  /** Mola já ajustada: com movimento reduzido, salta direto para o valor final. */
  mola: (config?: WithSpringConfig) => WithSpringConfig;
  /** Temporização já ajustada. */
  tempo: (ms?: number, easing?: WithTimingConfig['easing']) => WithTimingConfig;
  /** Quanto tempo uma entrada deve durar (0 com movimento reduzido). */
  ms: (valor: number) => number;
};

/**
 * Resolve a preferência do sistema uma vez e entrega a configuração pronta.
 *
 * Com movimento reduzido ligado: `duration: 0` em tudo — o estado final aparece
 * de uma vez, em vez de não aparecer. `ReduceMotion.Never` é proposital: nós já
 * zeramos a duração, e deixar o Reanimated decidir de novo produziria saltos
 * inconsistentes entre plataformas.
 */
export function useMovimento(): Movimento {
  // `<ProvedorDeMovimento/>` tem a última palavra; sem ele, vale o aparelho.
  // É esse override que permite demonstrar lado a lado, na galeria, que o
  // movimento reduzido realmente desliga a animação.
  const imposto = useContext(ContextoDeMovimento);
  const doSistema = useReducedMotion();
  const reduzido = imposto ?? doSistema;

  if (reduzido) {
    return {
      reduzido: true,
      mola: () => ({ duration: 0, reduceMotion: ReduceMotion.Never }),
      tempo: () => ({ duration: 0, reduceMotion: ReduceMotion.Never }),
      ms: () => 0,
    };
  }

  return {
    reduzido: false,
    mola: (config = mola) => ({ ...config, reduceMotion: ReduceMotion.Never }),
    tempo: (ms = duracao.normal, easing = curva.saida) => ({
      duration: ms,
      easing,
      reduceMotion: ReduceMotion.Never,
    }),
    ms: (valor: number) => valor,
  };
}
