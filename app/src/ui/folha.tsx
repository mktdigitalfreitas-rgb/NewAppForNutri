import { t } from '@/i18n';
import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  curva,
  duracao,
  espaco,
  fonte,
  molaSuave,
  raio,
  tetoDeMoldura,
  useCores,
  useMovimento,
} from '@/tema';
import { IconButton } from './botao-de-icone';
import { GlassSurface } from './superficie-de-vidro';
import { tato } from './tato';

/**
 * Sheet — a folha que sobe de baixo.
 *
 * É a peça de maior retorno por esforço do app: resolve o registro rápido sem
 * inventar gesto nenhum, e é o motivo de o botão "+" central ter sido
 * descartado.
 *
 * O que ela garante:
 *
 *  - **Alça no topo** — não é enfeite: é o que o leitor de tela anuncia e o
 *    que diz "isto se arrasta".
 *  - **Arrastar para baixo fecha, E existe um botão de fechar visível.** Gesto
 *    é atalho, nunca o único caminho: quem usa controle por acionamento não
 *    arrasta.
 *  - **Toque fora fecha**, salvo quando quem chama disser que há alteração não
 *    salva (`confirmarAoFechar`) — aí o fechamento acidental some.
 *  - **Movimento reduzido**: a folha aparece sem deslizar, e o arrasto
 *    continua funcionando. Reduzir movimento não é remover controle.
 *
 * Nada aqui anima leiaute: só `translateY` e `opacity`.
 */
export function Sheet({
  visivel,
  titulo,
  children,
  aoFechar,
  rotuloFechar = t('comum.fechar'),
  confirmarAoFechar = false,
  aoPedirConfirmacao,
}: {
  visivel: boolean;
  titulo: string;
  children: ReactNode;
  aoFechar: () => void;
  rotuloFechar?: string;
  /** Há algo digitado e não salvo: o fechamento acidental passa a perguntar. */
  confirmarAoFechar?: boolean;
  /** Chamado no lugar de `aoFechar` quando há alteração não salva. */
  aoPedirConfirmacao?: () => void;
}) {
  const cores = useCores();
  const movimento = useMovimento();
  const areaSegura = useSafeAreaInsets();
  const { height: alturaDaTela } = useWindowDimensions();

  const y = useSharedValue(alturaDaTela);
  const escurecimento = useSharedValue(0);

  function fechar() {
    tato.leve();
    if (confirmarAoFechar && aoPedirConfirmacao) {
      aoPedirConfirmacao();
      return;
    }
    aoFechar();
  }

  useEffect(() => {
    if (visivel) {
      y.value = movimento.reduzido ? 0 : alturaDaTela;
      y.value = withSpring(0, movimento.mola(molaSuave));
      escurecimento.value = withTiming(1, movimento.tempo(duracao.normal, curva.saida));
    } else {
      escurecimento.value = withTiming(0, movimento.tempo(duracao.rapido, curva.entrada));
    }
  }, [visivel, y, escurecimento, movimento, alturaDaTela]);

  const arrasto = Gesture.Pan()
    .onChange((evento) => {
      // Só para baixo: puxar a folha para cima não a faz crescer, e deixar o
      // valor ficar negativo a descolaria do rodapé.
      y.value = Math.max(0, y.value + evento.changeY);
    })
    .onEnd((evento) => {
      const longe = y.value > 120 || evento.velocityY > 900;
      if (longe) {
        runOnJS(fechar)();
        y.value = withSpring(0, molaSuave);
      } else {
        y.value = withSpring(0, molaSuave);
      }
    });

  const estiloDaFolha = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const estiloDoFundo = useAnimatedStyle(() => ({ opacity: escurecimento.value }));

  if (!visivel) return null;

  return (
    <Modal
      visible={visivel}
      transparent
      animationType="none"
      onRequestClose={fechar}
      statusBarTranslucent
    >
      {/*
        O `GestureHandlerRootView` por DENTRO do `Modal` não é redundante: no
        Android o modal do React Native monta a própria janela nativa, fora da
        árvore do root view do app — sem este invólucro o arrasto da folha
        simplesmente não chega ao gesto, e o único sintoma é uma alça que não
        responde. Na web e no iOS ele é inofensivo.
      */}
      <GestureHandlerRootView style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View style={[StyleSheet.absoluteFill, estiloDoFundo]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={rotuloFechar}
            onPress={fechar}
            style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(8,16,12,0.45)' }]}
          />
        </Animated.View>

        <GestureDetector gesture={arrasto}>
          <Animated.View style={estiloDaFolha}>
            <GlassSurface
              camada="folha"
              style={{
                borderTopLeftRadius: raio.xl,
                borderTopRightRadius: raio.xl,
                borderBottomWidth: 0,
                paddingBottom: espaco.lg + areaSegura.bottom,
              }}
            >
              {/* A alça. `adjustable` deixa o VoiceOver redimensionar/fechar. */}
              <View
                accessible
                accessibilityRole="adjustable"
                accessibilityLabel={titulo}
                accessibilityActions={[{ name: 'decrement', label: rotuloFechar }]}
                onAccessibilityAction={(evento) => {
                  if (evento.nativeEvent.actionName === 'decrement') fechar();
                }}
                style={{ alignItems: 'center', paddingTop: espaco.md }}
              >
                <View
                  style={{
                    width: 44,
                    height: 5,
                    borderRadius: raio.cheio,
                    backgroundColor: cores.bordaForte,
                  }}
                />
              </View>

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: espaco.sm,
                  paddingHorizontal: espaco.lg,
                  paddingTop: espaco.sm,
                }}
              >
                <Text
                  accessibilityRole="header"
                  maxFontSizeMultiplier={tetoDeMoldura.folha}
                  style={[fonte.secao, { color: cores.texto, flex: 1 }]}
                >
                  {titulo}
                </Text>
                <IconButton icone="close" rotulo={rotuloFechar} onPress={fechar} />
              </View>

              <View style={{ padding: espaco.lg, gap: espaco.md }}>{children}</View>
            </GlassSurface>
          </Animated.View>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}

/**
 * Um alvo da folha de registro: ícone, rótulo e 56 px de altura.
 *
 * É o que substitui cada pétala do menu em leque — empilhado, rotulado e
 * alcançável por leitor de tela, sem nada para aprender.
 */
export function ItemDeFolha({
  titulo,
  descricao,
  icone,
  onPress,
}: {
  titulo: string;
  descricao?: string;
  icone: ReactNode;
  onPress: () => void;
}) {
  const cores = useCores();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={descricao ? `${titulo}. ${descricao}` : titulo}
      onPress={() => {
        tato.leve();
        onPress();
      }}
      style={({ pressed }) => ({
        minHeight: 56,
        flexDirection: 'row',
        alignItems: 'center',
        gap: espaco.md,
        paddingHorizontal: espaco.lg,
        paddingVertical: espaco.md,
        borderRadius: raio.lg,
        backgroundColor: pressed ? cores.principalFraco : cores.cartao,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: cores.borda,
      })}
    >
      <View
        accessible={false}
        style={{
          width: 40,
          height: 40,
          borderRadius: raio.cheio,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: cores.principalFraco,
        }}
      >
        {icone}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text maxFontSizeMultiplier={tetoDeMoldura.folha} style={[fonte.corpoForte, { color: cores.texto }]}>
          {titulo}
        </Text>
        {descricao ? (
          <Text maxFontSizeMultiplier={tetoDeMoldura.folha} style={[fonte.legenda, { color: cores.textoFraco }]}>
            {descricao}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}
