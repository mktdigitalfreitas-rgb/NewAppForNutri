import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Txt } from '@/componentes/base';
import {
  espaco,
  molaPressao,
  raio,
  sombraDoTema,
  tetoDeMoldura,
  toque,
  useCores,
  useMovimento,
} from '@/tema';
import { tato } from './tato';

export type OpcaoDeSegmento = {
  /** Identidade da opção. Quem chama decide o que fazer com ela. */
  chave: string;
  rotulo: string;
};

/**
 * Segmento — duas ou três faces da mesma casa, no topo da tela.
 *
 * POR QUE existe: a barra de abas tinha seis destinos e o dono disse que
 * estava poluída. O corte juntou Diário e Evolução num destino só, porque são
 * a mesma pergunta vista de dois lados ("o que eu comi" e "no que deu"). Este
 * é o controle que troca entre eles — e ele fica NO TOPO, onde a pessoa está
 * lendo, não embaixo junto da navegação do app: trocar de face não é mudar de
 * lugar.
 *
 * Acessibilidade: cada face é um `tab` com estado `selected`, alvo de
 * {@link toque.confortavel} px de altura, e a escolhida se distingue por
 * FUNDO e PESO, nunca só por cor.
 */
export function Segmento({
  opcoes,
  escolhida,
  onEscolher,
}: {
  opcoes: readonly OpcaoDeSegmento[];
  escolhida: string;
  onEscolher: (chave: string) => void;
}) {
  const cores = useCores();
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        backgroundColor: cores.neutroFraco,
        borderRadius: raio.cheio,
        padding: espaco.xs,
        gap: espaco.xs,
      }}
    >
      {opcoes.map((opcao) => (
        <FaceDoSegmento
          key={opcao.chave}
          opcao={opcao}
          escolhida={opcao.chave === escolhida}
          onPress={() => onEscolher(opcao.chave)}
        />
      ))}
    </View>
  );
}

function FaceDoSegmento({
  opcao,
  escolhida,
  onPress,
}: {
  opcao: OpcaoDeSegmento;
  escolhida: boolean;
  onPress: () => void;
}) {
  const cores = useCores();
  const movimento = useMovimento();
  const escala = useSharedValue(1);
  const animado = useAnimatedStyle(() => ({ transform: [{ scale: escala.value }] }));

  return (
    <Animated.View style={[{ flex: 1 }, animado]}>
      <Pressable
        accessibilityRole="tab"
        accessibilityLabel={opcao.rotulo}
        accessibilityState={{ selected: escolhida }}
        /*
          `aria-selected` ESCRITO, e não só `accessibilityState`.
          `react-native-web` não encaminha `accessibilityState` para o DOM
          (`forwardedProps/index.js` lista `aria-selected` e o antigo
          `accessibilitySelected`, e nenhum `accessibilityState`): o resultado
          publicado era quatro `[role="tab"]` sem nenhum `aria-selected`, isto
          é, um leitor de tela na web em que ABA NENHUMA é a atual. No nativo o
          `accessibilityState` funciona; os dois ficam, porque o React Native
          aceita `aria-selected` desde a 0.71 e os dois dizem a mesma coisa.
        */
        aria-selected={escolhida}
        onPressIn={() => {
          escala.value = withSpring(0.97, movimento.mola(molaPressao));
        }}
        onPressOut={() => {
          escala.value = withSpring(1, movimento.mola(molaPressao));
        }}
        onPress={() => {
          if (!escolhida) tato.leve();
          onPress();
        }}
        style={[
          {
            minHeight: toque.confortavel,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: raio.cheio,
            backgroundColor: escolhida ? cores.cartao : 'transparent',
          },
          escolhida ? sombraDoTema(cores) : null,
        ]}
      >
        <Txt
          tipo={escolhida ? 'corpoForte' : 'corpo'}
          cor={escolhida ? 'texto' : 'fraco'}
          numberOfLines={1}
          tetoDeTexto={tetoDeMoldura.aba}
        >
          {opcao.rotulo}
        </Txt>
      </Pressable>
    </Animated.View>
  );
}
