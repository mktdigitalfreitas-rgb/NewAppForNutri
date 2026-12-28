import type { ReactNode } from 'react';
import { Platform, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { espaco, molaPressao, raio, sombraDoTema, useCores, useMovimento } from '@/tema';
import { tato } from './tato';

const Pressionavel = Animated.createAnimatedComponent(Pressable);

/**
 * GlassCard — superfície translúcida com borda luminosa.
 *
 * `expo-blur` NÃO está instalado (pedido no BOARD §6). No lugar dele: camada
 * translúcida a 72% + `bordaVidro`. Na web ainda damos o desfoque de verdade,
 * porque `backdropFilter` é CSS nativo e o site publicado é o build web; no
 * nativo o vidro fica um pouco menos fosco, e só.
 *
 * Use SÓ sobre `<Aurora/>`: sobre fundo liso isto vira um cartão desbotado.
 * No máximo duas camadas de vidro visíveis ao mesmo tempo.
 */
export function GlassCard({
  children,
  onPress,
  style,
  rotulo,
}: {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  rotulo?: string;
}) {
  const cores = useCores();
  const movimento = useMovimento();
  const escala = useSharedValue(1);

  const desfoqueNaWeb =
    Platform.OS === 'web'
      ? ({ backdropFilter: 'blur(18px)', WebkitBackdropFilter: 'blur(18px)' } as unknown as ViewStyle)
      : null;

  const base: ViewStyle = {
    backgroundColor: cores.cartaoVidro,
    borderColor: cores.bordaVidro,
    borderWidth: 1,
    borderRadius: raio.xl,
    padding: espaco.lg,
    overflow: 'hidden',
  };

  const animado = useAnimatedStyle(() => ({ transform: [{ scale: escala.value }] }));

  if (!onPress) {
    return <View style={[base, desfoqueNaWeb, sombraDoTema(cores, true), style]}>{children}</View>;
  }

  return (
    <Pressionavel
      accessibilityRole="button"
      accessibilityLabel={rotulo}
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
      style={[base, desfoqueNaWeb, sombraDoTema(cores, true), animado, style]}
    >
      {children}
    </Pressionavel>
  );
}
