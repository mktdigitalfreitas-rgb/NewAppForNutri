import { BlurView } from 'expo-blur';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import {
  sombraDoTema,
  superficieOpaca,
  useCores,
  useNomeDoTema,
  useVidro,
  vidro,
  type CamadaDeVidro,
} from '@/tema';

/**
 * GlassSurface — o vidro da MOLDURA.
 *
 * É aqui que o material de vidro passou a morar na Rodada 5. Hoje o usuário
 * de verdade é a FOLHA: a barra de abas saiu do vidro na Rodada 7, quando
 * virou pílula opaca (o contraste sobre a aurora reprovava). Cartão de
 * conteúdo é sólido (`Card`); a única exceção declarada é o cartão herói de
 * "Hoje" (`GlassCard`), que fica sobre a aurora.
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
 *  3. **Degradação sem susto, e opaca quando foi opaca que pediram.** Sem
 *     permissão para desfocar, a mesma caixa aparece no mesmo lugar e com o
 *     mesmo tamanho — nada salta. E a superfície muda de material conforme o
 *     MOTIVO (`superficieOpaca`, com teste em `tema/decisao-do-vidro.test.ts`):
 *     recusa da pessoa, do aparelho ou do medidor de fps → `molduraOpaca`, sem
 *     translucidez nenhuma; apenas "não é a sua vez de desfocar", ou Android →
 *     segue translúcida, que é o material certo, só sem GPU. Até a Rodada 5
 *     os dois casos pintavam translúcido, e "Sem vidro" não era sem vidro.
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
  const opaca = superficieOpaca(estado.motivo);
  const base: ViewStyle = {
    // Opaca de verdade quando a translucidez foi recusada; a borda luminosa do
    // vidro também sai, senão sobra um brilho de 85% de branco explicando um
    // material que não está mais lá.
    backgroundColor: opaca ? cores.molduraOpaca : cores.molduraVidro,
    borderColor: opaca ? cores.borda : cores.bordaVidro,
    borderWidth: StyleSheet.hairlineWidth * 2,
    overflow: 'hidden',
  };

  if (!estado.desfocar) {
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
