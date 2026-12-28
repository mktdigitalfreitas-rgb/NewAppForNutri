import { useEffect } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { espaco, molaSuave, raio, useCores, useMovimento } from '@/tema';
import { Txt } from '@/componentes/base';

export type Macro = {
  rotulo: string;
  valor: number;
  meta: number;
  /** Cor do preenchimento. Se faltar, usa `principal`. */
  cor?: string;
};

/**
 * Uma barra. A escala em X é animada por `transform`, nunca por `width`:
 * animar largura dispara leiaute a cada quadro e é o caminho mais rápido para
 * perder fps numa lista.
 */
function Barra({ macro, atraso }: { macro: Macro; atraso: number }) {
  const cores = useCores();
  const movimento = useMovimento();

  const fracao = macro.meta > 0 ? macro.valor / macro.meta : 0;
  const acima = fracao > 1;
  const desenhada = Math.max(0, Math.min(1, fracao));

  const escala = useSharedValue(movimento.reduzido ? desenhada : 0);

  useEffect(() => {
    const id = setTimeout(() => {
      escala.value = withSpring(desenhada, movimento.mola(molaSuave));
    }, movimento.ms(atraso));
    return () => clearTimeout(id);
  }, [desenhada, escala, movimento, atraso]);

  const animado = useAnimatedStyle(() => ({ transform: [{ scaleX: escala.value }] }));

  const frase = acima
    ? `${macro.rotulo}: ${Math.round(macro.valor)} de ${Math.round(macro.meta)} gramas. Acima do combinado.`
    : `${macro.rotulo}: ${Math.round(macro.valor)} de ${Math.round(macro.meta)} gramas.`;

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{
        min: 0,
        max: Math.round(macro.meta),
        now: Math.round(macro.valor),
        text: frase,
      }}
      style={{ gap: espaco.xs }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Txt tipo="legenda" cor="fraco">{macro.rotulo}</Txt>
        <Txt tipo="legenda" cor="apagado">
          {Math.round(macro.valor)} / {Math.round(macro.meta)} g
        </Txt>
      </View>
      <View
        style={{
          height: 10,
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
              // Âmbar acima da meta, nunca vermelho.
              backgroundColor: acima ? cores.aviso : (macro.cor ?? cores.principal),
              // A origem à esquerda faz a barra crescer da esquerda para a
              // direita; sem isto ela cresceria a partir do centro.
              transformOrigin: 'left',
            },
            animado,
          ]}
        />
      </View>
    </View>
  );
}

/**
 * MacroBars — proteína, carboidrato e gordura lado a lado.
 *
 * As barras entram escalonadas em 60 ms: a leitura acompanha de cima para
 * baixo em vez de receber tudo de uma vez. Com movimento reduzido o atraso
 * é zero e as três já aparecem preenchidas.
 */
export function MacroBars({
  macros,
  style,
}: {
  macros: Macro[];
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ gap: espaco.md }, style]}>
      {macros.map((macro, i) => (
        <Barra key={macro.rotulo} macro={macro} atraso={i * 60} />
      ))}
    </View>
  );
}
