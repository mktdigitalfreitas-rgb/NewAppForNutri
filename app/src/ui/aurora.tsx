import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useCores } from '@/tema';

/**
 * Aurora — lavagem de gradiente no fundo da tela.
 *
 * Feita com `react-native-svg` (já instalado, e funciona na web) em vez de
 * `expo-linear-gradient`, que não está instalado. O resultado visual é o mesmo:
 * três paradas de baixa saturação.
 *
 * REGRA: Aurora é fundo e só fundo. Texto NUNCA fica diretamente sobre ela —
 * medido, texto apagado sobre a aurora crua dá 3.88:1 e reprova no AA; sobre
 * um `GlassCard` a 72% dá 4.67:1 e passa. Por isso o componente não aceita
 * filhos e é `pointerEvents="none"`.
 */
export function Aurora({
  intensidade = 1,
}: {
  /** 0 a 1. Abaixo de 1 a lavagem fica mais discreta ainda. */
  intensidade?: number;
}) {
  const cores = useCores();
  const o = Math.max(0, Math.min(1, intensidade));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="aurora" x1="0" y1="0" x2="0.6" y2="1">
            <Stop offset="0" stopColor={cores.auroraA} stopOpacity={0.9 * o} />
            <Stop offset="0.55" stopColor={cores.auroraB} stopOpacity={0.55 * o} />
            <Stop offset="1" stopColor={cores.auroraC} stopOpacity={0.35 * o} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#aurora)" />
      </Svg>
    </View>
  );
}
