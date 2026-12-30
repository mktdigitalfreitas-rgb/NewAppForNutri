import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { espaco, raio, toque, useCores, useTextoAmpliado } from '@/tema';
import { Txt } from '@/componentes/base';
import { tato } from './tato';

/**
 * PlanMealRow — uma refeição do plano, em UMA linha.
 *
 * O cartão alto por refeição empurrava o resto do dia para fora da tela: com
 * cinco refeições era preciso rolar para saber se faltava alguma. A linha
 * compacta mostra o dia inteiro de uma vez — o círculo de marcação à
 * esquerda, nome e horário juntos, as calorias alinhadas à direita.
 *
 * Decisões que não são estéticas:
 *
 *  1. O círculo tem 44 px de alvo (WCAG 2.5.8) mesmo desenhando 28: o `hitSlop`
 *     não substitui área real em lista densa, então a área clicável é a linha
 *     inteira e o círculo é parte dela.
 *  2. `proxima` desenha CONTORNO, nunca fundo cheio: o destaque não pode
 *     competir com o estado "feita", que é a informação principal.
 *  3. Nada de vermelho para refeição não feita. Uma refeição pendente não é
 *     erro — é o resto do dia.
 *  4. O detalhe (descrição, substituição) entra por `children`, para a linha
 *     continuar sendo linha quando não há nada a dizer.
 *  5. **Com o texto do aparelho em 130% ou mais, a linha deixa de ser linha**
 *     (Rodada 6): o nome ganha a largura inteira e duas linhas, e horário e
 *     calorias descem. Truncar o nome da refeição é perder exatamente a
 *     informação que a pessoa ampliou a fonte para ler. Ver
 *     `tema/tipografia.ts` e The Stack Before Truncate Rule em DESIGN.md.
 */
export function PlanMealRow({
  nome,
  horario,
  kcal,
  feita = false,
  proxima = false,
  ocupado = false,
  rotuloDeAcao,
  onAlternar,
  children,
  style,
}: {
  nome: string;
  /** Hora combinada, como veio do plano ("07:30"). */
  horario?: string | null;
  /** Texto já formatado das calorias previstas ("320 kcal"). */
  kcal?: string | null;
  feita?: boolean;
  /** A refeição da vez: contorno verde, sem fundo cheio. */
  proxima?: boolean;
  ocupado?: boolean;
  /** O que o leitor de tela anuncia no lugar de "caixa de seleção". */
  rotuloDeAcao?: string;
  onAlternar?: () => void;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const cores = useCores();
  const { empilhar } = useTextoAmpliado();

  const corpo = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.md }}>
      <View
        style={{
          width: 28,
          height: 28,
          borderRadius: raio.cheio,
          borderWidth: feita ? 0 : 2,
          borderColor: proxima ? cores.principal : cores.bordaForte,
          backgroundColor: feita ? cores.principal : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {feita ? <Ionicons name="checkmark" size={18} color={cores.principalTexto} /> : null}
      </View>

      {/*
        Com texto ampliado, a linha deixa de ser linha (Rodada 6).

        HIG, *Typography*: itens em linha (horário, calorias) espremem o texto
        em contexto estreito e causam truncamento; a saída é empilhar, com o
        texto acima dos itens secundários. Aqui o nome da refeição vinha com
        `numberOfLines={1}` entre um horário e um valor de calorias — a 130% de
        fonte, "Lanche da tarde" virava "Lanche da…" num celular de 360 px.
        Empilhado, o nome ganha a largura inteira e duas linhas, e horário e
        calorias descem para a linha de baixo, na mesma ordem de leitura.
      */}
      <View style={{ flex: 1, gap: espaco.hair }}>
        <View
          style={{
            flexDirection: empilhar ? 'column' : 'row',
            alignItems: empilhar ? 'flex-start' : 'center',
            gap: empilhar ? espaco.hair : espaco.sm,
          }}
        >
          <Txt
            tipo="corpoForte"
            style={{ flexShrink: 1 }}
            numberOfLines={empilhar ? 2 : 1}
          >
            {nome}
          </Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.sm }}>
            {horario ? <Txt tipo="legenda" cor="apagado">{horario}</Txt> : null}
            {empilhar && kcal ? <Txt tipo="legenda" cor="fraco">{kcal}</Txt> : null}
          </View>
        </View>
      </View>

      {!empilhar && kcal ? <Txt tipo="legenda" cor="fraco">{kcal}</Txt> : null}
    </View>
  );

  const moldura: StyleProp<ViewStyle> = [
    {
      minHeight: toque.minimo,
      justifyContent: 'center',
      paddingVertical: espaco.sm,
      paddingHorizontal: espaco.md,
      borderRadius: raio.md,
      borderWidth: proxima ? 1 : StyleSheet.hairlineWidth,
      borderColor: proxima ? cores.principal : 'transparent',
      backgroundColor: proxima ? cores.principalFraco : 'transparent',
      gap: espaco.sm,
    },
    style,
  ];

  if (!onAlternar) {
    return (
      <View style={moldura}>
        {corpo}
        {children}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: feita, disabled: ocupado, busy: ocupado }}
      accessibilityLabel={rotuloDeAcao ?? nome}
      disabled={ocupado}
      onPress={() => {
        tato.leve();
        onAlternar();
      }}
      style={({ pressed }) => [moldura, pressed ? { opacity: 0.7 } : null]}
    >
      {corpo}
      {children}
    </Pressable>
  );
}
