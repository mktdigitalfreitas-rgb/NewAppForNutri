import { BlurView } from 'expo-blur';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import {
  sombraDoTema,
  useCores,
  useNomeDoTema,
  useVidro,
  vidro,
  type CamadaDeVidro,
} from '@/tema';

/**
 * GlassSurface — o vidro da MOLDURA.
 *
 * É aqui que o material de vidro passou a morar na Rodada 5: barra de abas,
 * cabeçalho e folha. Cartão de conteúdo é sólido (`Card`); a única exceção
 * declarada é o cartão herói de "Hoje" (`GlassCard`), que fica sobre a aurora.
 *
 * Três coisas que este componente garante, e por isso ninguém deve chamar
 * `<BlurView/>` direto em tela nenhuma:
 *
 *  1. **Uma superfície desfocada por vez**, decidido em `tema/vidro.tsx`.
 *  2. **Fundo sólido por baixo do desfoque.** O desfoque não é a superfície:
 *     a superfície é `molduraVidro`, cujo contraste foi medido contra o pior
 *     conteúdo possível. O desfoque só acrescenta o fosco. Sem isso o texto da
 *     moldura dependeria do que está rolando atrás, que é o par de contraste
 *     mais traiçoeiro que existe.
 *  3. **Degradação sem susto.** Sem permissão para desfocar — preferência da
 *     pessoa, "reduzir transparência" do sistema, ou fps abaixo de 55 —, a
 *     mesma caixa aparece opaca, no mesmo lugar e com o mesmo tamanho. Nada
 *     salta.
 *
 * **Android.** A versão instalada (`expo-blur@58.0.7`) só desfoca de verdade
 * com `blurMethod` + `blurTarget` apontando para uma `BlurTargetView` que
 * envolva o conteúdo a ser desfocado, e a própria biblioteca avisa do custo em
 * SDK ≤ 30. Nós não ligamos isso: no Android a moldura é translúcida e fosca
 * por cor, não por GPU. É uma escolha, está em `docs/DESIGN.md`, e é o que
 * mantém o orçamento de 60 fps honesto num aparelho intermediário.
 */
export function GlassSurface({
  children,
  camada = 'moldura',
  style,
  comSombra = true,
  intensidade,
}: {
  children?: ReactNode;
  camada?: CamadaDeVidro;
  style?: StyleProp<ViewStyle>;
  comSombra?: boolean;
  intensidade?: number;
}) {
  const cores = useCores();
  const tema = useNomeDoTema();
  const estado = useVidro(camada);

  const sombra = comSombra ? sombraDoTema(cores, true) : null;
  const base: ViewStyle = {
    backgroundColor: cores.molduraVidro,
    borderColor: cores.bordaVidro,
    borderWidth: StyleSheet.hairlineWidth * 2,
    overflow: 'hidden',
  };

  if (!estado.desfocar || !vidro.desfoqueRealNoAndroid) {
    return <View style={[base, sombra, style]}>{children}</View>;
  }

  return (
    <BlurView
      intensity={intensidade ?? vidro.intensidade[camada]}
      tint={tema === 'escuro' ? 'dark' : 'light'}
      // A cor fica numa camada POR DENTRO do desfoque: `BlurView` renderiza o
      // desfoque em posição absoluta e os filhos por cima. Pôr a cor no
      // `style` apagaria o desfoque inteiro.
      style={[base, { backgroundColor: 'transparent' }, sombra, style]}
    >
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: cores.molduraVidro }]}
      />
      {children}
    </BlurView>
  );
}
