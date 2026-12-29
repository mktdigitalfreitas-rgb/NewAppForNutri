import { useEffect } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { espaco, molaSuave, raio, useCores, useMovimento } from '@/tema';
import { Txt } from '@/componentes/base';

/**
 * ProgressBar — uma barra só, com rótulo à esquerda e valor à direita.
 *
 * Existe separada de `MacroBars` porque o uso é outro: ali são três barras
 * comparáveis entre si (proteína, carbo, gordura); aqui é UMA medida de uma
 * pessoa contra o plano DELA. É a diferença que impede a barra de virar
 * classificação: nunca há duas barras lado a lado para comparar, e quem
 * desenha a lista não ordena por ela (PRD: sem ranking, sem comparação entre
 * pacientes).
 *
 * Como `MacroBars`, anima `scaleX` por `transform` e não `width`: animar
 * largura dispara leiaute por quadro e derruba fps numa lista.
 *
 * Acima do combinado o preenchimento vira `aviso` (âmbar), jamais `alerta`
 * (vermelho) — regra do app inteira: cor de orientação, não de punição.
 */
export function ProgressBar({
  fracao,
  rotulo,
  valorTexto,
  frase,
  cor,
  altura = 8,
  atraso = 0,
  style,
}: {
  /** 0 a 1. Acima de 1 a barra enche e muda de cor, sem estourar o desenho. */
  fracao: number;
  /** Texto curto acima da barra, à esquerda. */
  rotulo?: string;
  /** Texto curto acima da barra, à direita (normalmente a porcentagem). */
  valorTexto?: string;
  /** Frase completa para o leitor de tela. Sem ela, usa rótulo e valor. */
  frase?: string;
  cor?: string;
  altura?: number;
  /** Entrada escalonada em lista. Zerado com movimento reduzido. */
  atraso?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const cores = useCores();
  const movimento = useMovimento();

  const segura = Number.isFinite(fracao) ? fracao : 0;
  const acima = segura > 1;
  const desenhada = Math.max(0, Math.min(1, segura));

  const escala = useSharedValue(movimento.reduzido ? desenhada : 0);

  useEffect(() => {
    const id = setTimeout(() => {
      escala.value = withSpring(desenhada, movimento.mola(molaSuave));
    }, movimento.ms(atraso));
    return () => clearTimeout(id);
  }, [desenhada, escala, movimento, atraso]);

  const animado = useAnimatedStyle(() => ({ transform: [{ scaleX: escala.value }] }));

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{
        min: 0,
        max: 100,
        now: Math.round(desenhada * 100),
        text: frase ?? [rotulo, valorTexto].filter(Boolean).join(': '),
      }}
      style={[{ gap: espaco.xs }, style]}
    >
      {rotulo || valorTexto ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: espaco.sm }}>
          {rotulo ? (
            <Txt tipo="legenda" cor="fraco" style={{ flexShrink: 1 }} numberOfLines={1}>
              {rotulo}
            </Txt>
          ) : null}
          {valorTexto ? <Txt tipo="legenda" cor="fraco">{valorTexto}</Txt> : null}
        </View>
      ) : null}
      <View
        style={{
          height: altura,
          borderRadius: raio.cheio,
          backgroundColor: cores.neutroFraco,
          overflow: 'hidden',
        }}
      >
        <Animated.View
          style={[
            {
              height: '100%',
              borderRadius: raio.cheio,
              backgroundColor: acima ? cores.aviso : (cor ?? cores.principal),
              transformOrigin: 'left',
            },
            animado,
          ]}
        />
      </View>
    </View>
  );
}
