import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { espaco, useCores } from '@/tema';
import { Txt } from '@/componentes/base';
import { Button } from './botao';

/**
 * Ilustrações de estado vazio. Originais, em SVG, deliberadamente simples:
 * uma forma e um traço. Acolhedoras, não engraçadinhas — não há mascote.
 */
function Ilustracao({ tipo, cor, fraco }: { tipo: Figura; cor: string; fraco: string }) {
  return (
    <Svg width={92} height={92} viewBox="0 0 92 92" accessibilityRole="image" accessible={false}>
      <Circle cx="46" cy="46" r="40" fill={fraco} />
      {tipo === 'prato' ? (
        <>
          <Circle cx="46" cy="46" r="23" stroke={cor} strokeWidth={2.5} fill="none" />
          <Circle cx="46" cy="46" r="12" stroke={cor} strokeWidth={2} fill="none" opacity={0.5} />
        </>
      ) : tipo === 'busca' ? (
        <>
          <Circle cx="42" cy="42" r="15" stroke={cor} strokeWidth={2.5} fill="none" />
          <Path d="M53 53 L64 64" stroke={cor} strokeWidth={2.5} strokeLinecap="round" />
        </>
      ) : tipo === 'nuvem' ? (
        <Path
          d="M32 54h28a9 9 0 0 0 0-18 13 13 0 0 0-25-3 8 8 0 0 0-3 21Z"
          stroke={cor}
          strokeWidth={2.5}
          strokeLinejoin="round"
          fill="none"
        />
      ) : (
        <>
          <Path
            d="M30 34h32v28a4 4 0 0 1-4 4H34a4 4 0 0 1-4-4V34Z"
            stroke={cor}
            strokeWidth={2.5}
            strokeLinejoin="round"
            fill="none"
          />
          <Path d="M38 44h16M38 53h10" stroke={cor} strokeWidth={2.5} strokeLinecap="round" />
        </>
      )}
    </Svg>
  );
}

export type Figura = 'prato' | 'busca' | 'nuvem' | 'folha';

/**
 * EmptyState — ausência de conteúdo, com um caminho de saída.
 *
 * Regra de escrita: diga o que FAZER, não só que está vazio. "Nenhum registro"
 * deixa a pessoa parada; "Toque em Registrar para anotar a primeira refeição"
 * não. Nenhum texto atribui falha à pessoa.
 *
 * Título em até 6 palavras; corpo em frases de 8 a 14 palavras.
 */
export function EmptyState({
  figura = 'folha',
  titulo,
  texto,
  acao,
  extra,
  style,
}: {
  figura?: Figura;
  titulo: string;
  texto: string;
  acao?: { titulo: string; onPress: () => void };
  /** Conteúdo adicional abaixo da ação (um link de ajuda, por exemplo). */
  extra?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const cores = useCores();

  return (
    <View
      style={[
        { alignItems: 'center', gap: espaco.sm, paddingVertical: espaco.xxl },
        style,
      ]}
    >
      <Ilustracao tipo={figura} cor={cores.principal} fraco={cores.principalFraco} />
      <Txt tipo="secao" style={{ marginTop: espaco.sm, textAlign: 'center' }}>
        {titulo}
      </Txt>
      <Txt tipo="corpo" cor="fraco" style={{ textAlign: 'center', maxWidth: 300, lineHeight: 22 }}>
        {texto}
      </Txt>
      {acao ? (
        <Button
          titulo={acao.titulo}
          onPress={acao.onPress}
          variante="suave"
          style={{ marginTop: espaco.md }}
        />
      ) : null}
      {extra}
    </View>
  );
}
