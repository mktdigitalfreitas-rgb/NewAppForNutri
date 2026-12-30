import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { curva, duracao, espaco, molaViva, raio, toque, useCores, useMovimento } from '@/tema';
import { Txt } from '@/componentes/base';
import { Button } from './botao';
import { tato } from './tato';

/**
 * Celebração de fim de dia.
 *
 * O desenho vem de uma pergunta: o que esta pessoa ganha ao fechar o dia? Ela
 * não ganha pontos nem medalha — ela ganha a confirmação de que o dia está
 * registrado e de que amanhã começa limpo. A celebração diz isso, e só isso.
 *
 * Limites que vêm do prompt do dono ("discreto, nunca infantil"):
 *
 *  - **Nada de confete, mascote nem som.** Dois halos que se abrem uma vez e
 *    um sinal de confirmado. Acabou.
 *  - **Nada em laço.** Toda a sequência dura ~1,1 s e termina parada.
 *  - **Nunca bloqueia.** Some sozinha, e qualquer toque fecha antes. Fechar o
 *    dia não pode virar um diálogo para despachar.
 *  - **Não pontua a pessoa.** O texto fala do dia registrado, não de "meta
 *    batida": quem não bateu a meta também fechou o dia, e merece o mesmo
 *    fecho. É a regra "cor de orientação, não de punição" aplicada ao elogio.
 *  - **Custo de movimento:** três `transform`/`opacity` em três views. Nada de
 *    sombra, blur nem leiaute animados — é o que mantém o Android
 *    intermediário em 60 fps.
 *
 * Com movimento reduzido: aparece pronta, sem halo e sem mola, e some no mesmo
 * tempo. A informação é idêntica; só o movimento sai.
 */
export function Celebracao({
  visivel,
  titulo = 'Dia fechado',
  texto = 'Tudo o que você registrou hoje já está com a sua nutricionista.',
  resumo,
  acao,
  onFechar,
  duracaoMs = 3600,
  style,
}: {
  visivel: boolean;
  titulo?: string;
  texto?: string;
  /** Uma linha de número, opcional: "1.840 kcal · 6 refeições". */
  resumo?: string;
  /** Se existir, a celebração NÃO some sozinha: um botão que foge é inútil. */
  acao?: { titulo: string; onPress: () => void };
  onFechar?: () => void;
  duracaoMs?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const cores = useCores();
  const movimento = useMovimento();

  const fundo = useSharedValue(0);
  const cartao = useSharedValue(movimento.reduzido ? 1 : 0.92);
  const halo = useSharedValue(0);

  useEffect(() => {
    if (!visivel) {
      fundo.value = withTiming(0, movimento.tempo(duracao.rapido, curva.entrada));
      return;
    }

    tato.sucesso();

    fundo.value = withTiming(1, movimento.tempo(duracao.normal, curva.saida));

    if (movimento.reduzido) {
      cartao.value = 1;
      halo.value = 0;
      return;
    }

    cartao.value = withSpring(1, movimento.mola(molaViva));
    halo.value = 0;
    halo.value = withDelay(120, withTiming(1, { duration: 900, easing: curva.saida }));

    return () => {
      cancelAnimation(halo);
      cancelAnimation(cartao);
    };
  }, [visivel, fundo, cartao, halo, movimento]);

  useEffect(() => {
    if (!visivel || acao || !onFechar) return;
    const id = setTimeout(onFechar, duracaoMs);
    return () => clearTimeout(id);
  }, [visivel, acao, onFechar, duracaoMs]);

  const estiloDoFundo = useAnimatedStyle(() => ({ opacity: fundo.value }));
  const estiloDoCartao = useAnimatedStyle(() => ({
    opacity: fundo.value,
    transform: [{ scale: cartao.value }],
  }));
  const estiloDoHalo = useAnimatedStyle(() => ({
    opacity: 0.35 * (1 - halo.value),
    transform: [{ scale: 0.6 + halo.value * 1.5 }],
  }));
  const estiloDoHalo2 = useAnimatedStyle(() => ({
    opacity: 0.25 * (1 - halo.value),
    transform: [{ scale: 0.6 + halo.value * 2.2 }],
  }));

  if (!visivel) return null;

  const frase = [titulo, texto, resumo].filter(Boolean).join('. ');

  return (
    <Animated.View
      // Anunciado de uma vez, em frase inteira: quem usa leitor de tela recebe
      // a mesma notícia que quem vê o halo.
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      accessibilityLabel={frase}
      pointerEvents="box-none"
      style={[
        {
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          alignItems: 'center',
          justifyContent: 'center',
          padding: espaco.xl,
          zIndex: 200,
        },
        style,
      ]}
    >
      <Animated.View
        style={[
          { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: cores.fundo, opacity: 0.86 },
          estiloDoFundo,
        ]}
      />

      {/* Fechar tocando em qualquer lugar. Sem "Tem certeza?". */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Fechar"
        onPress={onFechar}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
      />

      <View pointerEvents="box-none" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              width: 180,
              height: 180,
              borderRadius: raio.cheio,
              backgroundColor: cores.principalFraco,
            },
            estiloDoHalo,
          ]}
        />
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              width: 180,
              height: 180,
              borderRadius: raio.cheio,
              backgroundColor: cores.principal,
            },
            estiloDoHalo2,
          ]}
        />

        <Animated.View
          style={[
            {
              backgroundColor: cores.cartao,
              borderColor: cores.borda,
              borderWidth: 1,
              borderRadius: raio.xxl,
              padding: espaco.xl,
              alignItems: 'center',
              gap: espaco.sm,
              maxWidth: 360,
            },
            estiloDoCartao,
          ]}
        >
          <View
            style={{
              width: toque.grande,
              height: toque.grande,
              borderRadius: raio.cheio,
              backgroundColor: cores.principalFraco,
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: espaco.xs,
            }}
          >
            <Ionicons name="checkmark" size={28} color={cores.principal} />
          </View>

          <Txt tipo="secao" style={{ textAlign: 'center' }}>{titulo}</Txt>
          <Txt tipo="corpo" cor="fraco" style={{ textAlign: 'center', lineHeight: 22 }}>
            {texto}
          </Txt>
          {resumo ? (
            <Txt tipo="corpoForte" cor="principal" style={{ textAlign: 'center' }}>{resumo}</Txt>
          ) : null}

          {acao ? (
            <Button
              titulo={acao.titulo}
              onPress={acao.onPress}
              variante="suave"
              style={{ marginTop: espaco.md }}
            />
          ) : null}
        </Animated.View>
      </View>
    </Animated.View>
  );
}
