import { View, type StyleProp, type ViewStyle } from 'react-native';
import { espaco, raio, useCores } from '@/tema';
import { Txt } from '@/componentes/base';

export type ChipDeMacro = {
  /** A letra ou palavra curta que vai na pílula: "P", "C", "G". */
  sigla: string;
  /** O que a sigla quer dizer, por extenso, só para o leitor de tela. */
  nome: string;
  /** Já formatado pela tela: "38 g". */
  valor: string;
};

/**
 * MacroChips — proteína, carboidrato e gordura em pílulas, numa linha só.
 *
 * Quando usar isto e não `MacroBars`: aqui não há meta. É o retrato de UMA
 * refeição ("o que tem neste prato"), e barra sem meta mente — sugere um
 * limite que ninguém combinou. A barra fica para o dia, que tem meta.
 *
 * A sigla é acompanhada SEMPRE do nome por extenso no rótulo acessível: "P"
 * sozinho não é texto, é abreviação, e quem ouve a tela não adivinha.
 */
export function MacroChips({
  macros,
  style,
}: {
  macros: ChipDeMacro[];
  style?: StyleProp<ViewStyle>;
}) {
  const cores = useCores();

  return (
    <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: espaco.sm }, style]}>
      {macros.map((macro) => (
        <View
          key={macro.sigla + macro.nome}
          accessible
          accessibilityLabel={`${macro.nome}: ${macro.valor}`}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: espaco.xs,
            paddingHorizontal: espaco.md,
            paddingVertical: espaco.xs,
            borderRadius: raio.cheio,
            backgroundColor: cores.neutroFraco,
          }}
        >
          <Txt tipo="legenda" cor="apagado">{macro.sigla}</Txt>
          <Txt tipo="legenda" style={{ fontWeight: '600' }}>{macro.valor}</Txt>
        </View>
      ))}
    </View>
  );
}
