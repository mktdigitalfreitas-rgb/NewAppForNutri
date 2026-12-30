import type { ReactNode } from 'react';
import { Platform, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { espaco, molaPressao, raio, sombraDoTema, useCores, useMovimento } from '@/tema';
import { tato } from './tato';

const Pressionavel = Animated.createAnimatedComponent(Pressable);

/**
 * GlassCard — a EXCEÇÃO declarada: o cartão herói sobre a aurora.
 *
 * Desde a Rodada 5 o vidro é material de MOLDURA (`GlassSurface`: barra de
 * abas, cabeçalho, folha) e o conteúdo é sólido (`Card`). Este componente
 * sobrevive para um caso só, e é um por tela: o cartão herói de uma tela que
 * tenha `<Aurora/>` atrás.
 *
 * **Por que ele não usa `expo-blur`, mesmo com a biblioteca instalada.**
 * Desfocar um degradê suave devolve o mesmo degradê suave: a aurora não tem
 * detalhe para borrar. O que este cartão precisa é da camada translúcida a 72%
 * (medida: `textoApagado` sobre ela dá 4.67:1 e passa, contra 3.88:1 sobre a
 * aurora crua) e da borda luminosa. Gastar uma superfície desfocada aqui
 * tomaria a única que o cinto de segurança permite — e ela vale muito mais na
 * barra de abas, onde há conteúdo de verdade passando por baixo.
 *
 * Use SÓ sobre `<Aurora/>`: sobre fundo liso isto vira um cartão desbotado.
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
