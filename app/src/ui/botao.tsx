import Ionicons from '@expo/vector-icons/Ionicons';
import { type ComponentProps } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { espaco, fonte, molaPressao, raio, tetoDeFonte, toque, useCores, useMovimento } from '@/tema';
import { useAnelDeFoco } from './foco';
import { tato } from './tato';

const Pressionavel = Animated.createAnimatedComponent(Pressable);

export type VarianteDeBotao = 'principal' | 'secundario' | 'suave' | 'texto';

/**
 * Button — ação.
 *
 * Quatro variantes, não mais: acima de cinco a pessoa deixa de saber qual é a
 * ação principal da tela.
 *
 * Acessibilidade:
 *  - `minHeight` 48 (piso de alvo de toque), nunca `height`: fonte ampliada
 *    precisa crescer.
 *  - anel de foco de 2 px em `cores.foco`, afastado 2 px. Sobre o botão
 *    `principal` o afastamento é preenchido com `fundo`, para o anel ter 3:1
 *    contra os dois lados.
 *  - estado desabilitado e de carga vão para o leitor de tela por
 *    `accessibilityState`, nunca só pela opacidade.
 *  - carregando preserva a largura: o botão não encolhe sob o dedo.
 */
export function Button({
  titulo,
  onPress,
  variante = 'principal',
  carregando = false,
  desabilitado = false,
  icone,
  largura = 'auto',
  style,
}: {
  titulo: string;
  onPress: () => void;
  variante?: VarianteDeBotao;
  carregando?: boolean;
  desabilitado?: boolean;
  icone?: ComponentProps<typeof Ionicons>['name'];
  largura?: 'auto' | 'cheia';
  style?: StyleProp<ViewStyle>;
}) {
  const cores = useCores();
  const movimento = useMovimento();
  const escala = useSharedValue(1);
  const foco = useAnelDeFoco();
  const inativo = desabilitado || carregando;

  const fundo =
    variante === 'principal' ? cores.principal
    : variante === 'suave' ? cores.principalFraco
    : variante === 'secundario' ? cores.cartao
    : 'transparent';

  const corDoTexto = variante === 'principal' ? cores.principalTexto : cores.principal;

  const animado = useAnimatedStyle(() => ({ transform: [{ scale: escala.value }] }));

  /*
    O anel de foco vem de `useAnelDeFoco()` (Rodada 9).

    Duas coisas mudaram. A primeira: era `borderWidth: 2` sobre `borderWidth:
    0`, e borda OCUPA espaço — focar um botão deslocava 2 px do conteúdo dele.
    Agora é `outline`, que não entra no leiaute. A segunda: com "Destacar o
    foco" ligado em Configurações → Acessibilidade, o anel engrossa para 3 px e
    passa a valer também no celular, onde o Acesso por Switch e um teclado
    Bluetooth movem foco de verdade.
  */

  return (
    <Pressionavel
      accessibilityRole="button"
      accessibilityLabel={titulo}
      accessibilityState={{ disabled: inativo, busy: carregando }}
      onPress={
        inativo
          ? undefined
          : () => {
              tato.leve();
              onPress();
            }
      }
      onPressIn={() => {
        if (!inativo) escala.value = withSpring(0.97, movimento.mola(molaPressao));
      }}
      onPressOut={() => {
        escala.value = withSpring(1, movimento.mola(molaPressao));
      }}
      onFocus={foco.props.onFocus}
      onBlur={foco.props.onBlur}
      style={[
        {
          backgroundColor: fundo,
          borderRadius: raio.md,
          minHeight: toque.confortavel,
          paddingHorizontal: espaco.xl,
          paddingVertical: espaco.md,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: espaco.sm,
          alignSelf: largura === 'cheia' ? 'stretch' : 'flex-start',
          opacity: inativo ? 0.5 : 1,
          borderWidth: variante === 'secundario' ? StyleSheet.hairlineWidth : 0,
          borderColor: cores.bordaForte,
        },
        foco.estilo,
        animado,
        style,
      ]}
    >
      {/* O rótulo fica na árvore mesmo carregando, invisível, para a largura
          do botão não mudar quando o indicador entra. */}
      {carregando ? (
        <>
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <ActivityIndicator color={corDoTexto} />
            </View>
          </View>
          <Text
            maxFontSizeMultiplier={tetoDeFonte('corpoForte')}
            style={[fonte.corpoForte, { color: 'transparent' }]}
            importantForAccessibility="no"
          >
            {titulo}
          </Text>
        </>
      ) : (
        <>
          {icone ? <Ionicons name={icone} size={19} color={corDoTexto} /> : null}
          <Text
            maxFontSizeMultiplier={tetoDeFonte('corpoForte')}
            style={[fonte.corpoForte, { color: corDoTexto }]}
          >
            {titulo}
          </Text>
        </>
      )}
    </Pressionavel>
  );
}
