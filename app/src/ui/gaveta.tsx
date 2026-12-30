import Ionicons from '@expo/vector-icons/Ionicons';
import { useId, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  espaco,
  fonte,
  molaSuave,
  raio,
  sombraDoTema,
  toque,
  useCores,
  useFonteEscalada,
  useMovimento,
  useTamanhoDeIcone,
} from '@/tema';
import { useAnelDeFoco } from './foco';
import { tato } from './tato';

/**
 * Uma GAVETA — seção que abre e fecha, com o título sempre visível.
 *
 * **O pedido.** O dono olhou a tela da engrenagem e disse: "na engrenagem
 * quero gavetas: Sua conta, Aparência, Acessibilidade, Sobre nós". Era uma
 * lista corrida de cartões, e ele quer as seções separadas.
 *
 * **Por que gaveta serve aqui, e não em toda tela.** Esconder conteúdo atrás de
 * um toque é quase sempre ruim: some da busca visual e custa uma ação. Em
 * Configurações o balanço se inverte, por duas razões concretas:
 *
 *  1. As seções são INDEPENDENTES — quem veio trocar o tema não quer rolar por
 *     cinco controles de acessibilidade para chegar lá. Fechadas, as quatro
 *     cabem na primeira tela sem rolagem nenhuma, inclusive com letra grande.
 *  2. Cada gaveta é uma pergunta inteira, não um item. Abrir uma e ler só ela é
 *     mais fácil do que varrer uma parede de controles — e configuração é
 *     justamente o lugar onde a pessoa chega sabendo o que quer.
 *
 * **O que ela promete em acessibilidade.** Papel de botão com
 * `accessibilityState.expanded` (o leitor de tela anuncia "recolhido"/
 * "expandido"), alvo de 56 px de altura, o estado também desenhado pela seta
 * (e não só pela posição), e `aria-controls`/`aria-expanded` no build web pelo
 * mesmo `accessibilityState`. Nada aqui depende de cor para dizer se está
 * aberta.
 *
 * **Movimento.** A seta gira com mola e o conteúdo aparece; com "Reduzir
 * movimento" a seta troca de ângulo sem animação. Não há animação de ALTURA de
 * propósito: medir altura de conteúdo que cresce com a fonte do sistema é
 * exatamente o tipo de medição que produziu o defeito da barra de navegação
 * nesta mesma rodada.
 *
 * Componente de `ui/`: não sabe o que vai dentro, recebe tudo por props.
 */
export function Gaveta({
  titulo,
  resumo,
  icone,
  aberta,
  onAlternar,
  children,
  style,
}: {
  titulo: string;
  /** Uma linha do que mora aqui dentro, visível com a gaveta fechada. */
  resumo?: string;
  icone: keyof typeof Ionicons.glyphMap;
  /** Controlada por quem usa: a tela decide se abre uma ou várias de uma vez. */
  aberta: boolean;
  onAlternar: () => void;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const cores = useCores();
  const movimento = useMovimento();
  const foco = useAnelDeFoco();
  const tamanhoDoIcone = useTamanhoDeIcone();
  const tamanhoDoTitulo = useFonteEscalada(fonte.secao.fontSize, 1.9);
  const tamanhoDoResumo = useFonteEscalada(fonte.legenda.fontSize, 2);
  const id = useId();

  const progresso = useDerivedValue(
    () =>
      movimento.reduzido
        ? (aberta ? 1 : 0)
        : withSpring(aberta ? 1 : 0, movimento.mola(molaSuave)),
    [aberta, movimento.reduzido],
  );

  const estiloDaSeta = useAnimatedStyle(() => ({
    transform: [{ rotate: `${progresso.value * 90}deg` }],
  }));

  const estiloDoConteudo = useAnimatedStyle(
    () => ({ opacity: movimento.reduzido ? 1 : withTiming(aberta ? 1 : 0) }),
    [aberta, movimento.reduzido],
  );

  return (
    <View
      style={[
        {
          backgroundColor: cores.cartao,
          borderColor: cores.borda,
          borderWidth: StyleSheet.hairlineWidth,
          borderRadius: raio.lg,
          overflow: 'hidden',
        },
        sombraDoTema(cores),
        style,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={titulo}
        accessibilityHint={resumo}
        accessibilityState={{ expanded: aberta }}
        aria-controls={id}
        onFocus={foco.props.onFocus}
        onBlur={foco.props.onBlur}
        onPress={() => {
          tato.leve();
          onAlternar();
        }}
        style={({ pressed }) => [
          {
            minHeight: toque.grande,
            flexDirection: 'row',
            alignItems: 'center',
            gap: espaco.md,
            paddingHorizontal: espaco.lg,
            paddingVertical: espaco.md,
            backgroundColor: pressed ? cores.neutroFraco : 'transparent',
          },
          foco.estilo,
        ]}
      >
        <Ionicons name={icone} size={tamanhoDoIcone} color={cores.principal} />
        <View style={{ flex: 1, minWidth: 0, gap: espaco.hair }}>
          <Text
            style={[fonte.secao, { fontSize: tamanhoDoTitulo, color: cores.texto }]}
            maxFontSizeMultiplier={1.9}
          >
            {titulo}
          </Text>
          {resumo ? (
            <Text
              style={[fonte.legenda, { fontSize: tamanhoDoResumo, color: cores.textoFraco }]}
              maxFontSizeMultiplier={2}
            >
              {resumo}
            </Text>
          ) : null}
        </View>
        {/* A seta diz o estado por FORMA (deitada/em pé), não por cor. */}
        <Animated.View style={estiloDaSeta}>
          <Ionicons name="chevron-forward" size={tamanhoDoIcone} color={cores.textoFraco} />
        </Animated.View>
      </Pressable>

      {aberta ? (
        <Animated.View
          nativeID={id}
          style={[
            {
              paddingHorizontal: espaco.lg,
              paddingBottom: espaco.lg,
              paddingTop: espaco.xs,
              gap: espaco.lg,
              borderTopColor: cores.borda,
              borderTopWidth: StyleSheet.hairlineWidth,
            },
            estiloDoConteudo,
          ]}
        >
          {children}
        </Animated.View>
      ) : null}
    </View>
  );
}
