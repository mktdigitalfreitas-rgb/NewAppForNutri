import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { espaco, mola, raio, useCores, useMovimento } from '@/tema';
import { Txt } from '@/componentes/base';
import { Button } from './botao';
import { ProvedorDeMovimento } from '@/tema';

/**
 * A prova, em tela, de que "reduzir movimento" é respeitado.
 *
 * O prompt do dono exige respeitar a preferência do sistema; dizer que o
 * código respeita não é prova. Aqui a MESMA barra, com a MESMA chamada
 * (`withSpring(1, movimento.mola())`), roda sob duas preferências ao mesmo
 * tempo: à esquerda ela desliza com mola, à direita ela já está no lugar.
 *
 * Não há `if` nenhum no componente da barra — a diferença inteira vem de
 * `useMovimento()`, que é o ponto único por onde toda animação do app passa.
 *
 * Feito para a galeria `/dev/gallery`. Mora em `ui/` porque é meu, e porque
 * assim o funcional só o posiciona na tela.
 */
function BarraDeProva({ repetir }: { repetir: number }) {
  const cores = useCores();
  const movimento = useMovimento();
  const progresso = useSharedValue(movimento.reduzido ? 1 : 0);

  useEffect(() => {
    progresso.value = 0;
    progresso.value = withSpring(1, movimento.mola(mola));
  }, [repetir, progresso, movimento]);

  const animado = useAnimatedStyle(() => ({ transform: [{ scaleX: progresso.value }] }));

  return (
    <View style={{ flex: 1, gap: espaco.xs }}>
      <Txt tipo="micro" cor="apagado">
        {movimento.reduzido ? 'REDUZIDO' : 'NORMAL'}
      </Txt>
      <View
        style={{
          height: 12,
          borderRadius: raio.cheio,
          backgroundColor: cores.neutroFraco,
          overflow: 'hidden',
        }}
      >
        <Animated.View
          style={[
            { height: 12, borderRadius: raio.cheio, backgroundColor: cores.principal, transformOrigin: 'left' },
            animado,
          ]}
        />
      </View>
      <Txt tipo="legenda" cor="apagado">
        entrada: {movimento.ms(220)} ms
      </Txt>
    </View>
  );
}

export function DemoDeMovimento() {
  const [repetir, setRepetir] = useState(0);
  const doSistema = useReducedMotion();

  return (
    <View style={{ gap: espaco.md }}>
      <Txt tipo="legenda" cor="fraco">
        Este aparelho pede movimento reduzido: {doSistema ? 'sim' : 'não'}. Sem
        provedor, é este valor que vale em todo o app.
      </Txt>

      <View style={{ flexDirection: 'row', gap: espaco.lg }}>
        <ProvedorDeMovimento preferencia="normal">
          <BarraDeProva repetir={repetir} />
        </ProvedorDeMovimento>
        <ProvedorDeMovimento preferencia="reduzido">
          <BarraDeProva repetir={repetir} />
        </ProvedorDeMovimento>
      </View>

      <Button
        titulo="Repetir animação"
        variante="suave"
        icone="refresh"
        onPress={() => setRepetir((n) => n + 1)}
      />
    </View>
  );
}
