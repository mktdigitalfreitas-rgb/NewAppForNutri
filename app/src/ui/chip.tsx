import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useEffect } from 'react';
import { curva, duracao, espaco, fonte, raio, toque, useCores, useMovimento } from '@/tema';
import { tato } from './tato';

const Pressionavel = Animated.createAnimatedComponent(Pressable);

/**
 * Chip — escolher uma entre poucas opções.
 *
 * A troca de cor é interpolada em worklet (`interpolateColor`), não por
 * re-render: o chip não pisca quando a seleção muda.
 *
 * `minHeight` 44 é o mínimo absoluto de alvo de toque. Nas telas atuais existem
 * seletores iguais a este com 40 px — registrado em DESIGN.md como desvio a
 * corrigir pelo agente funcional.
 */
export function Chip({
  texto,
  selecionado = false,
  onPress,
  desabilitado = false,
  style,
}: {
  texto: string;
  selecionado?: boolean;
  onPress?: () => void;
  desabilitado?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const cores = useCores();
  const movimento = useMovimento();
  const progresso = useSharedValue(selecionado ? 1 : 0);

  useEffect(() => {
    progresso.value = withTiming(
      selecionado ? 1 : 0,
      movimento.tempo(duracao.rapido, curva.suave),
    );
  }, [selecionado, progresso, movimento]);

  const animado = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      progresso.value,
      [0, 1],
      [cores.cartao, cores.principal],
    ),
    borderColor: interpolateColor(
      progresso.value,
      [0, 1],
      [cores.bordaForte, cores.principal],
    ),
  }));

  const estiloDoTexto = useAnimatedStyle(() => ({
    color: interpolateColor(progresso.value, [0, 1], [cores.texto, cores.principalTexto]),
  }));

  return (
    <Pressionavel
      accessibilityRole="radio"
      accessibilityState={{ selected: selecionado, disabled: desabilitado }}
      accessibilityLabel={texto}
      onPress={
        desabilitado || !onPress
          ? undefined
          : () => {
              tato.leve();
              onPress();
            }
      }
      style={[
        {
          minHeight: toque.minimo,
          paddingHorizontal: espaco.lg,
          justifyContent: 'center',
          borderRadius: raio.cheio,
          borderWidth: StyleSheet.hairlineWidth,
          opacity: desabilitado ? 0.5 : 1,
        },
        animado,
        style,
      ]}
    >
      <Animated.Text style={[fonte.corpoForte, estiloDoTexto]}>{texto}</Animated.Text>
    </Pressionavel>
  );
}
