import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  FAIXA_DO_TOPO,
  espaco,
  molaPressao,
  raio,
  tetoDeMoldura,
  toque,
  useCores,
  useMovimento,
  usePreferenciaDeVisao,
} from '@/tema';
import { tato } from './tato';

const Pressionavel = Animated.createAnimatedComponent(Pressable);

/**
 * A faixa do topo da janela larga, e o botão que mora nela.
 *
 * **O pedido:** "adiciona um botão no topo, bem sutil, para trocar o layout de
 * Desktop, para Smartphone".
 *
 * **O que "bem sutil" virou aqui.** Sutileza é peso visual, não tamanho de
 * alvo. Em repouso o botão não tem preenchimento nem sombra: é um ícone de 18
 * px e uma palavra em `textoFraco`, dentro de um contorno de meio pixel que
 * só dá forma. Ao passar o mouse ou receber o foco do teclado ele ganha
 * superfície (`cartao`), contorno forte e texto cheio — é ali que ele diz "sou
 * um botão". O ALVO, esse, tem os 44 px de sempre: ninguém economiza alvo para
 * parecer discreto.
 *
 * **Onde ele vive, e por que não flutuando.** O canto superior direito de toda
 * tela já tem a engrenagem. Dois botões flutuando no mesmo canto é um cobrindo
 * o outro, então a faixa RESERVA 48 px no topo da janela e o cabeçalho da tela
 * começa abaixo (`forma.faixaDoTopo`, com teste). No modo telefone a faixa
 * fica fora do aparelho desenhado e não reserva nada — a pré-visualização
 * precisa ser a tela de celular inteira.
 *
 * **Só a partir de 1024 px e só na web** (`forma.podeAlternar`): num celular
 * "ver em celular" não quer dizer nada, e um botão sem sentido é pior do que
 * um botão que não existe.
 *
 * **O que ele NÃO é.** Não é "ver a conta de um paciente". Muda a largura do
 * leiaute, e nada mais: mesma sessão, mesma conta, mesmos dados. Por isso o
 * rótulo diz "Ver em celular" e nunca "ver como paciente", e a dica de
 * acessibilidade repete em palavras o que ele faz.
 */
export function FaixaDoTopo({ textos }: { textos?: TextosDoBotao }) {
  const { forma } = usePreferenciaDeVisao();
  const areaSegura = useSafeAreaInsets();

  if (!forma.podeAlternar) return null;

  return (
    <View
      // A faixa inteira não captura toque: só o botão dentro dela. Sem isto,
      // uma barra invisível engoliria o clique no topo do conteúdo.
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        top: areaSegura.top,
        left: 0,
        right: 0,
        height: FAIXA_DO_TOPO,
        flexDirection: 'row',
        justifyContent: 'flex-end',
        alignItems: 'center',
        paddingHorizontal: espaco.lg,
      }}
    >
      <BotaoDeVisao {...textos} />
    </View>
  );
}

/**
 * O botão em si, separado da faixa para a galeria poder mostrá-lo nos dois
 * estados sem precisar de uma janela de 1024 px.
 */
export type TextosDoBotao = {
  rotuloParaTelefone?: string;
  rotuloParaComputador?: string;
  dica?: string;
};

/**
 * Os textos entram por props porque `ui/` não conhece o catálogo de i18n. Os
 * padrões em português existem só para a galeria de componentes, que monta o
 * botão solto; no app quem passa é a raiz, com `t('visao.*')`.
 */
export function BotaoDeVisao({
  rotuloParaTelefone = 'Ver em celular',
  rotuloParaComputador = 'Ver em computador',
  dica = 'Muda só a largura do leiaute. Você continua na sua conta.',
}: TextosDoBotao) {
  const cores = useCores();
  const movimento = useMovimento();
  const { preferencia, alternar } = usePreferenciaDeVisao();
  const [realcado, setRealcado] = useState(false);
  const escala = useSharedValue(1);
  const animado = useAnimatedStyle(() => ({
    transform: [{ scale: escala.value }],
  }));

  const noTelefone = preferencia === 'telefone';
  // O rótulo diz PARA ONDE o botão leva, não onde a pessoa está: é a regra que
  // evita o clássico "o botão diz 'celular' e eu já estou no celular".
  const rotulo = noTelefone ? rotuloParaComputador : rotuloParaTelefone;

  return (
    <Pressionavel
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityHint={dica}
      // Na web, o título nativo do navegador diz o mesmo ao passar o mouse.
      {...(Platform.OS === 'web' ? ({ title: dica } as object) : null)}
      onHoverIn={() => setRealcado(true)}
      onHoverOut={() => setRealcado(false)}
      onFocus={() => setRealcado(true)}
      onBlur={() => setRealcado(false)}
      onPressIn={() => {
        escala.value = withSpring(0.97, movimento.mola(molaPressao));
      }}
      onPressOut={() => {
        escala.value = withSpring(1, movimento.mola(molaPressao));
      }}
      onPress={() => {
        tato.leve();
        alternar();
      }}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: espaco.sm,
          height: toque.minimo,
          paddingHorizontal: espaco.md,
          borderRadius: raio.cheio,
          borderWidth: realcado ? 2 : StyleSheet.hairlineWidth * 2,
          borderColor: realcado ? cores.bordaForte : cores.borda,
          backgroundColor: realcado ? cores.cartao : 'transparent',
        },
        animado,
      ]}
    >
      <Ionicons
        name={noTelefone ? 'desktop-outline' : 'phone-portrait-outline'}
        size={18}
        color={realcado ? cores.texto : cores.textoFraco}
      />
      <Text
        numberOfLines={1}
        maxFontSizeMultiplier={tetoDeMoldura.aba}
        style={{
          fontSize: 13,
          fontWeight: '600',
          color: realcado ? cores.texto : cores.textoFraco,
        }}
      >
        {rotulo}
      </Text>
    </Pressionavel>
  );
}
