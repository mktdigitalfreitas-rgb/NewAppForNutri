import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { curva, duracao, espaco, fonte, mola, raio, sombraMedia, useCores, useMovimento } from '@/tema';
import { tato } from './tato';

export type TomDeToast = 'ok' | 'erro' | 'atencao' | 'info';

/**
 * Toast — confirmação efêmera que NÃO interrompe.
 *
 * Substitui o diálogo de "pronto!" para tudo que é reversível ou rotineiro.
 * Para ação destrutiva, o caminho certo é oferecer desfazer, não perguntar
 * antes — por isso o toast aceita uma ação.
 *
 * Acessibilidade: `role="alert"` faz o leitor de tela anunciar o texto quando
 * ele aparece; sem isso o toast é invisível para quem não olha a tela. O toast
 * NÃO some sozinho quando traz uma ação: um botão que desaparece em 3 s é
 * inútil para quem navega devagar.
 */
export function Toast({
  texto,
  tom = 'ok',
  acao,
  aoFechar,
  duracaoMs = 3200,
}: {
  texto: string;
  tom?: TomDeToast;
  /** Normalmente "Desfazer". Enquanto existe, o toast não some sozinho. */
  acao?: { titulo: string; onPress: () => void };
  aoFechar?: () => void;
  duracaoMs?: number;
}) {
  const cores = useCores();
  const movimento = useMovimento();
  const y = useSharedValue(movimento.reduzido ? 0 : -24);
  const opacidade = useSharedValue(movimento.reduzido ? 1 : 0);

  const { cor, fundo, icone } =
    tom === 'erro' ? { cor: cores.alerta, fundo: cores.alertaFraco, icone: 'alert-circle' as const }
    : tom === 'atencao' ? { cor: cores.aviso, fundo: cores.avisoFraco, icone: 'information-circle' as const }
    : tom === 'info' ? { cor: cores.textoFraco, fundo: cores.neutroFraco, icone: 'information-circle' as const }
    : { cor: cores.sucesso, fundo: cores.sucessoFraco, icone: 'checkmark-circle' as const };

  useEffect(() => {
    if (tom === 'ok') tato.sucesso();
    else if (tom === 'erro') tato.medio();

    y.value = withSpring(0, movimento.mola(mola));
    opacidade.value = withTiming(1, movimento.tempo(duracao.normal, curva.saida));
  }, [tom, y, opacidade, movimento]);

  useEffect(() => {
    // Com ação na tela, não some sozinho.
    if (acao || !aoFechar) return;
    const id = setTimeout(() => {
      opacidade.value = withTiming(
        0,
        movimento.tempo(duracao.rapido, curva.entrada),
        (terminou) => {
          if (terminou && aoFechar) runOnJS(aoFechar)();
        },
      );
    }, duracaoMs);
    return () => clearTimeout(id);
  }, [acao, aoFechar, duracaoMs, opacidade, movimento]);

  const animado = useAnimatedStyle(() => ({
    opacity: opacidade.value,
    transform: [{ translateY: y.value }],
  }));

  return (
    <Animated.View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        {
          backgroundColor: fundo,
          borderRadius: raio.xl,
          borderWidth: 1,
          borderColor: cor,
          paddingVertical: espaco.md,
          paddingHorizontal: espaco.lg,
          flexDirection: 'row',
          alignItems: 'center',
          gap: espaco.sm,
        },
        sombraMedia,
        animado,
      ]}
    >
      <Ionicons name={icone} size={19} color={cor} />
      <Text style={[fonte.corpo, { color: cor, flex: 1, lineHeight: 21 }]}>{texto}</Text>
      {acao ? (
        <Pressable
          onPress={() => {
            tato.leve();
            acao.onPress();
          }}
          accessibilityRole="button"
          accessibilityLabel={acao.titulo}
          // Alvo de toque: o texto é pequeno, a área não pode ser.
          hitSlop={12}
          style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: espaco.sm }}
        >
          <Text style={[fonte.corpoForte, { color: cor, textDecorationLine: 'underline' }]}>
            {acao.titulo}
          </Text>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

/** Ancoragem no topo da tela, acima de tudo. Use com `<Toast/>` dentro. */
export function AncoraDeToast({ children }: { children: React.ReactNode }) {
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        top: espaco.lg,
        left: espaco.lg,
        right: espaco.lg,
        zIndex: 100,
        gap: espaco.sm,
      }}
    >
      {children}
    </View>
  );
}
