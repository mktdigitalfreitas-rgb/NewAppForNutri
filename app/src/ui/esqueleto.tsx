import { useEffect } from 'react';
import { View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { curva, espaco, raio, useCores, useMovimento } from '@/tema';

/**
 * Skeleton — a forma do conteúdo que está chegando.
 *
 * Entra IMEDIATAMENTE, sem tempo de carência: acima de ~1 s sem retorno
 * nenhum a interface parece quebrada.
 *
 * É a ÚNICA animação em laço infinito do sistema, e por isso para assim que o
 * conteúdo chega — e fica estática com movimento reduzido, porque pulsação é o
 * caso mais incômodo para quem tem sensibilidade vestibular.
 */
export function Skeleton({
  largura = '100%',
  altura = 16,
  arredondado = false,
  style,
}: {
  largura?: DimensionValue;
  altura?: number;
  /** Para avatar e anel. */
  arredondado?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const cores = useCores();
  const movimento = useMovimento();
  const pulso = useSharedValue(1);

  useEffect(() => {
    if (movimento.reduzido) {
      pulso.value = 1;
      return;
    }
    pulso.value = withRepeat(
      withTiming(0.45, { duration: 750, easing: curva.suave }),
      -1,
      true,
    );
  }, [pulso, movimento.reduzido]);

  const animado = useAnimatedStyle(() => ({ opacity: pulso.value }));

  return (
    <Animated.View
      accessibilityRole="progressbar"
      accessibilityLabel="Carregando"
      style={[
        {
          width: largura,
          height: altura,
          borderRadius: arredondado ? raio.cheio : raio.sm,
          backgroundColor: cores.neutroFraco,
        },
        animado,
        style,
      ]}
    />
  );
}

/**
 * A forma de um cartão de conteúdo: título, duas linhas e um rodapé.
 * Usar isto, e não um spinner solto, numa tela que vai ficar cheia.
 */
export function SkeletonCartao({ linhas = 2 }: { linhas?: number }) {
  const cores = useCores();
  return (
    <View
      accessible
      accessibilityLabel="Carregando"
      style={{
        backgroundColor: cores.cartao,
        borderRadius: raio.lg,
        padding: espaco.lg,
        gap: espaco.md,
      }}
    >
      <Skeleton largura="55%" altura={20} />
      {Array.from({ length: linhas }).map((_, i) => (
        <Skeleton key={i} largura={i === linhas - 1 ? '70%' : '100%'} altura={13} />
      ))}
    </View>
  );
}
