import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { espaco, molaPressao, raio, sombraDoTema, useCores, useMovimento } from '@/tema';
import { tato } from './tato';

const Pressionavel = Animated.createAnimatedComponent(Pressable);

/**
 * Card — superfície sólida.
 *
 * Pressionável: encolhe 1.5% com mola, em vez de piscar a opacidade. O toque
 * seguinte nunca espera a animação terminar.
 */
export function Card({
  children,
  onPress,
  selecionado = false,
  destaque = false,
  style,
  rotulo,
}: {
  children: ReactNode;
  onPress?: () => void;
  selecionado?: boolean;
  /** Eleva ao nível 2 e aumenta o raio. Para o cartão principal da tela. */
  destaque?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Nome acessível, quando o conteúdo do cartão não basta. */
  rotulo?: string;
}) {
  const cores = useCores();
  const movimento = useMovimento();
  const escala = useSharedValue(1);

  const base: ViewStyle = {
    backgroundColor: cores.cartao,
    borderColor: selecionado ? cores.principal : cores.borda,
    borderWidth: selecionado ? 2 : StyleSheet.hairlineWidth,
    borderRadius: destaque ? raio.xxl : raio.lg,
    padding: espaco.lg,
  };

  const animado = useAnimatedStyle(() => ({ transform: [{ scale: escala.value }] }));

  if (!onPress) {
    return <View style={[base, sombraDoTema(cores, destaque), style]}>{children}</View>;
  }

  return (
    <Pressionavel
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityState={{ selected: selecionado }}
      onPressIn={() => {
        escala.value = withSpring(0.985, movimento.mola(molaPressao));
      }}
      onPressOut={() => {
        escala.value = withSpring(1, movimento.mola(molaPressao));
      }}
      onPress={() => {
        tato.leve();
        onPress();
      }}
      style={[base, sombraDoTema(cores, destaque), animado, style]}
    >
      {children}
    </Pressionavel>
  );
}
