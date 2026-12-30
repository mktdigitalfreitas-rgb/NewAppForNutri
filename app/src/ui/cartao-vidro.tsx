import type { ReactNode } from 'react';
import { Platform, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import {
  espaco,
  molaPressao,
  raio,
  sombraDoTema,
  superficieOpaca,
  useCores,
  useMotivoDoVidro,
  useMovimento,
} from '@/tema';
import { tato } from './tato';

const Pressionavel = Animated.createAnimatedComponent(Pressable);

/**
 * GlassCard — a EXCEÇÃO declarada: o cartão herói sobre a aurora.
 *
 * Desde a Rodada 5 o vidro é material de MOLDURA (`GlassSurface`: hoje a
 * folha — a barra de abas virou pílula opaca na Rodada 7) e o conteúdo é
 * sólido (`Card`). Este componente
 * sobrevive para um caso só, e é um por tela: o cartão herói de uma tela que
 * tenha `<Aurora/>` atrás.
 *
 * **Por que ele não usa `expo-blur`, mesmo com a biblioteca instalada.**
 * Desfocar um degradê suave devolve o mesmo degradê suave: a aurora não tem
 * detalhe para borrar. O que este cartão precisa é da camada translúcida a 72%
 * (medida: `textoApagado` sobre ela dá 4.67:1 e passa, contra 3.88:1 sobre a
 * aurora crua) e da borda luminosa. Gastar uma superfície desfocada aqui
 * tomaria a única que o cinto de segurança permite — e ela vale muito mais na
 * folha, que abre por cima de conteúdo de verdade.
 *
 * Use SÓ sobre `<Aurora/>`: sobre fundo liso isto vira um cartão desbotado.
 *
 * **A chave de conforto visual também vale aqui** (Rodada 6). Quem escolhe
 * "Sem vidro", ou liga "Reduzir transparência" no aparelho, recebe este cartão
 * **sólido** — mesma forma, mesma sombra, cor de cartão. Seria estranho a
 * folha obedecer à chave e o cartão herói da primeira tela ignorá-la. Ele não
 * entra na fila do desfoque para descobrir isso (`useMotivoDoVidro`): o desfoque
 * é um só no app e vale mais na barra, onde há conteúdo passando por baixo.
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
  const motivo = useMotivoDoVidro();
  const escala = useSharedValue(1);

  // `?? 'ocupado'` = sem provedor, segue de vidro, que é o padrão de hoje.
  const opaco = superficieOpaca(motivo ?? 'ocupado');

  const desfoqueNaWeb =
    Platform.OS === 'web' && !opaco
      ? ({ backdropFilter: 'blur(18px)', WebkitBackdropFilter: 'blur(18px)' } as unknown as ViewStyle)
      : null;

  const base: ViewStyle = {
    backgroundColor: opaco ? cores.cartao : cores.cartaoVidro,
    borderColor: opaco ? cores.borda : cores.bordaVidro,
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
