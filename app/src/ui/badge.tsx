import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { espaco, fonte, raio, tetoDeFonte, useCores } from '@/tema';

export type TomDeBadge = 'neutro' | 'principal' | 'aviso' | 'alerta';

/**
 * Badge — contagem ou rótulo curto preso a outro elemento.
 *
 * O tom `alerta` existe para erro de sistema e estado offline. Nunca para um
 * dado nutricional do paciente — isso é `aviso`.
 *
 * Um badge nunca é a única forma de dizer algo: ele acompanha um elemento que
 * já tem nome. Por isso o texto entra no rótulo acessível do conjunto, em vez
 * de ser anunciado solto.
 */
export function Badge({
  texto,
  tom = 'neutro',
  style,
}: {
  texto: string | number;
  tom?: TomDeBadge;
  style?: StyleProp<ViewStyle>;
}) {
  const cores = useCores();

  const { cor, fundo } =
    tom === 'principal' ? { cor: cores.principal, fundo: cores.principalFraco }
    : tom === 'aviso' ? { cor: cores.aviso, fundo: cores.avisoFraco }
    : tom === 'alerta' ? { cor: cores.alerta, fundo: cores.alertaFraco }
    : { cor: cores.textoApagado, fundo: cores.neutroFraco };

  return (
    <View
      style={[
        {
          backgroundColor: fundo,
          borderRadius: raio.cheio,
          paddingHorizontal: espaco.sm,
          paddingVertical: 3,
          minWidth: 22,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      <Text
        maxFontSizeMultiplier={tetoDeFonte('legenda')}
        style={[fonte.legenda, { color: cor, fontWeight: '600' }]}
      >
        {texto}
      </Text>
    </View>
  );
}
