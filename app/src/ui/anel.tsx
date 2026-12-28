import { useEffect } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { espaco, molaSuave, useCores, useMovimento } from '@/tema';
import { AnimatedNumber } from './numero-animado';
import { Txt } from '@/componentes/base';

const CirculoAnimado = Animated.createAnimatedComponent(Circle);

/**
 * ProgressRing — progresso de uma meta.
 *
 * Decisões que não são estéticas:
 *
 *  1. Acima da meta o arco vira `aviso` (âmbar), NUNCA `alerta` (vermelho).
 *     Esta é a regra central do app: cor de orientação, não de punição. Passar
 *     da meta de calorias não é um erro, e o app não vai acusar ninguém disso.
 *  2. O leitor de tela não enxerga arco, então o componente é um
 *     `progressbar` com `accessibilityValue.text` em frase completa.
 *  3. Anima `strokeDashoffset`, que é um atributo — e não o `d` do caminho.
 *     Recalcular geometria por quadro é o que derruba fps em SVG.
 */
export function ProgressRing({
  valor,
  meta,
  unidade = 'kcal',
  tamanho = 180,
  espessura = 10,
  rotulo,
  style,
}: {
  valor: number;
  meta: number;
  unidade?: string;
  tamanho?: number;
  espessura?: number;
  /** Texto curto abaixo do número, dentro do anel. */
  rotulo?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const cores = useCores();
  const movimento = useMovimento();

  const fracao = meta > 0 ? valor / meta : 0;
  const acimaDaMeta = fracao > 1;
  const desenhada = Math.max(0, Math.min(1, fracao));

  const r = (tamanho - espessura) / 2;
  const perimetro = 2 * Math.PI * r;

  const progresso = useSharedValue(movimento.reduzido ? desenhada : 0);

  useEffect(() => {
    progresso.value = withSpring(desenhada, movimento.mola(molaSuave));
  }, [desenhada, progresso, movimento]);

  const props = useAnimatedProps(() => ({
    strokeDashoffset: perimetro * (1 - progresso.value),
  }));

  const corDoArco = acimaDaMeta ? cores.aviso : cores.principal;

  // A frase que o leitor de tela ouve. Sem culpa: descreve, não acusa.
  const frase = acimaDaMeta
    ? `${Math.round(valor)} de ${Math.round(meta)} ${unidade}. Acima do combinado hoje.`
    : `${Math.round(valor)} de ${Math.round(meta)} ${unidade}.`;

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: Math.round(meta), now: Math.round(valor), text: frase }}
      style={[{ width: tamanho, height: tamanho, alignItems: 'center', justifyContent: 'center' }, style]}
    >
      <Svg width={tamanho} height={tamanho} style={{ position: 'absolute' }}>
        {/* Trilho */}
        <Circle
          cx={tamanho / 2}
          cy={tamanho / 2}
          r={r}
          stroke={cores.neutroFraco}
          strokeWidth={espessura}
          fill="none"
        />
        {/* Arco. Rotacionado para começar no topo. */}
        <CirculoAnimado
          cx={tamanho / 2}
          cy={tamanho / 2}
          r={r}
          stroke={corDoArco}
          strokeWidth={espessura}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={perimetro}
          animatedProps={props}
          transform={`rotate(-90 ${tamanho / 2} ${tamanho / 2})`}
        />
      </Svg>

      {/* O número não é anunciado de novo: a frase do progressbar já o contém. */}
      <View style={{ alignItems: 'center', gap: espaco.hair }} importantForAccessibility="no-hide-descendants">
        <AnimatedNumber valor={valor} tipo={tamanho >= 200 ? 'heroi' : 'numeroGrande'} />
        <Txt tipo="legenda" cor="apagado">
          {rotulo ?? `de ${Math.round(meta)} ${unidade}`}
        </Txt>
      </View>
    </View>
  );
}
