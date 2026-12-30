import type { ReactNode } from 'react';
import { RefreshControl, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { espaco, respiroDaTela, useCores, useForma } from '@/tema';
import { Aurora } from './aurora';
import { useRolagemQueRecolheABarra } from './recolhimento';

/**
 * Screen — a moldura de toda tela.
 *
 * Três coisas que ela resolve de uma vez:
 *
 *  1. Aurora opcional no fundo, atrás do conteúdo, sem capturar toque.
 *  2. **A largura do conteúdo, nas três formas da janela** (Rodada 8). Até
 *     1023 px continua tudo como sempre: 720 px de teto, nenhuma linha
 *     diferente. A partir de 1024 o teto vira o palco de 1120 px e a tela
 *     reserva à esquerda o espaço do trilho lateral, que flutua por cima do
 *     conteúdo do mesmo jeito que a pílula flutua embaixo. No modo telefone o
 *     teto é 412 px — a largura de um celular de verdade. A conta inteira mora
 *     em `tema/computador.ts`, com teste, e a promessa que o teste trava é:
 *     **abaixo de 1024 px nada muda**.
 *  3. Área segura embaixo, somada ao respiro da barra de abas — a conta mora em
 *     `tema/respiro.ts` e tem teste, porque ela é a única coisa que impede o
 *     último cartão de toda lista de terminar debaixo da pílula flutuante.
 *
 * "Puxar para atualizar" NÃO troca o conteúdo por esqueleto: o conteúdo antigo
 * fica na tela até o novo chegar, senão a tela pisca a cada atualização.
 *
 * A rolagem é de `Animated.ScrollView` por um motivo só: é ela que encolhe a
 * pílula de navegação ao descer e a abre de volta ao subir. O cálculo roda na
 * thread de UI (`useRolagemQueRecolheABarra`), então rolar não custa uma
 * travessia de ponte por quadro.
 */
export function Screen({
  children,
  aurora = false,
  atualizando,
  onAtualizar,
  semRolagem = false,
  comBarraDeAbas = true,
  style,
}: {
  children: ReactNode;
  /** Liga a lavagem de gradiente no fundo. Para telas de destaque. */
  aurora?: boolean;
  atualizando?: boolean;
  onAtualizar?: () => void;
  /** Para telas que gerenciam a própria rolagem (conversa, lista virtualizada). */
  semRolagem?: boolean;
  /**
   * Reservar espaço para a barra de abas flutuante. Telas fora das abas
   * (entrada, modal) podem desligar. Padrão: reserva.
   */
  comBarraDeAbas?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const cores = useCores();
  const insets = useSafeAreaInsets();
  const aoRolar = useRolagemQueRecolheABarra();
  const forma = useForma();

  /**
   * `gap` e `alignItems` descem para o invólucro do palco.
   *
   * Elas falam dos FILHOS, e os filhos moram aqui dentro desde que existe o
   * teto de largura. Sem isto, uma tela que passa `style={{ gap }}` não ganha
   * vão nenhum — o contêiner da rolagem tem um filho só, e `gap` entre um filho
   * e nenhum outro não espaça coisa alguma. Era um defeito antigo deste
   * componente, achado ao dar o mesmo invólucro ao `Tela` das 28 telas.
   */
  const aplicado: ViewStyle = StyleSheet.flatten(style) ?? {};

  const conteudo = (
    <View
      style={{
        width: '100%',
        maxWidth: forma.palco,
        alignSelf: 'center',
        flex: semRolagem ? 1 : 0,
        gap: aplicado.gap ?? espaco.lg,
        rowGap: aplicado.rowGap,
        columnGap: aplicado.columnGap,
        alignItems: aplicado.alignItems,
      }}
    >
      {children}
    </View>
  );

  // A conta está em `tema/respiro.ts`, com teste: o respiro de baixo nunca
  // pode ser menor do que a barra de abas, que flutua por cima do conteúdo.
  const preenchimento: ViewStyle = respiroDaTela({
    areaSeguraEmbaixo: insets.bottom,
    base: espaco.lg,
    // Com trilho lateral a barra de baixo não existe, então não há o que
    // reservar embaixo. Sem este `&&`, toda tela do computador terminaria com
    // 86 px de vão por causa de uma pílula que ali não está.
    comBarraDeAbas: comBarraDeAbas && forma.trilho === 'nenhum',
  });

  /**
   * O que a janela larga acrescenta ao respiro: o trilho à esquerda e a faixa
   * do topo. Os dois flutuam por cima do conteúdo (como a pílula), então é a
   * tela que reserva o espaço deles — e é por isso que nenhuma das 31 telas
   * precisou ser editada para ganhar o leiaute de computador.
   */
  const respiroDaJanelaLarga: ViewStyle = {
    // O trilho só é reservado por quem vive DENTRO das abas. As telas de fora
    // (entrada, ficha de um paciente) não têm trilho nenhum à esquerda, e
    // reservar 240 px ali empurraria o formulário de entrada para o meio do
    // nada. É o mesmo `comBarraDeAbas` que já distinguia as duas famílias.
    paddingLeft: espaco.lg + (comBarraDeAbas ? forma.larguraDoTrilho : 0),
    paddingTop: espaco.lg + forma.faixaDoTopo,
    // No computador o respiro lateral cresce com o palco: 16 px de margem num
    // monitor de 1440 pareceria conteúdo encostado na borda.
    paddingRight: forma.computador ? espaco.xxl : espaco.lg,
  };

  return (
    <View style={{ flex: 1, backgroundColor: cores.fundo }}>
      {aurora ? <Aurora /> : null}
      {semRolagem ? (
        <View style={[{ flex: 1 }, preenchimento, respiroDaJanelaLarga, style]}>{conteudo}</View>
      ) : (
        <Animated.ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[preenchimento, respiroDaJanelaLarga, style]}
          keyboardShouldPersistTaps="handled"
          onScroll={aoRolar}
          scrollEventThrottle={16}
          refreshControl={
            onAtualizar ? (
              <RefreshControl
                refreshing={atualizando ?? false}
                onRefresh={onAtualizar}
                tintColor={cores.principal}
                colors={[cores.principal]}
              />
            ) : undefined
          }
        >
          {conteudo}
        </Animated.ScrollView>
      )}
    </View>
  );
}
