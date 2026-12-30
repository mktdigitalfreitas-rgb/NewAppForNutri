import { Text, type ColorValue } from 'react-native';
import { tetoDeMoldura } from '@/tema';

/**
 * O rótulo de uma aba, desenhado por nós.
 *
 * POR QUE existe: no aparelho os rótulos apareciam cortados — "Me…", "Diá…",
 * "Pro…", "Co…".
 *
 * A causa NÃO era a fonte: medido no DOM do build web, com a barra do paciente
 * aberta, cada rótulo tinha 10 px e o texto mais largo ("Conversa") ocupava
 * 35 px. O que faltava era LARGURA — e a largura sumia porque a barra tinha
 * ONZE itens, não seis: as cinco telas sem aba própria (`registrar`,
 * `analisar-foto`, `medidas`, `lembretes`, `triagem`) continuavam ocupando um
 * item de `flex: 1` cada, só que vazio. Em 400 px isso dá 36 px por aba em vez
 * de 66 px. A correção está em `abaOculta`, abaixo.
 *
 * Com a largura recuperada, o rótulo cabe em UMA linha: quebrar palavra ao
 * meio ("Progr/esso") é pior do que cortar. Fica só o teto de ampliação de
 * fonte: até 1,3× o rótulo cresce com a configuração do sistema, e além disso
 * ele para de crescer para não voltar a estourar a largura da aba.
 */
export function rotuloDeAba(texto: string) {
  return function RotuloDeAba({
    color,
    position,
  }: {
    focused: boolean;
    color: ColorValue;
    position: 'below-icon' | 'beside-icon';
    children: string;
  }) {
    const deLado = position === 'beside-icon';
    return (
      <Text
        numberOfLines={1}
        maxFontSizeMultiplier={tetoDeMoldura.aba}
        style={{
          color,
          textAlign: 'center',
          fontSize: deLado ? 13 : 10,
          lineHeight: deLado ? 16 : 13,
          fontWeight: '500',
          /*
            Abaixo do ícone o rótulo recupera os 5 px de respiro que o item
            reserva de cada lado (`tabVerticalUiKit`, `padding: 5`, que não é
            configurável). A margem negativa devolve esses 10 px à palavra sem
            passar da borda da aba — o que decide entre "Progresso" inteiro e
            "Progres…" num aparelho de 320 px de largura.
          */
          marginHorizontal: deLado ? 0 : -5,
          marginStart: deLado ? 5 : -5,
          /*
            E o teto que viria junto: na web o `Text` de uma linha ganha
            `max-width: 100%`, que anularia a margem negativa (o rótulo pararia
            de crescer no limite de ANTES). Um teto alto o desliga sem efeito
            nenhum no nativo, onde esse limite não existe.
          */
          maxWidth: deLado ? undefined : 9999,
        }}
      >
        {texto}
      </Text>
    );
  };
}

/**
 * As opções de uma tela que EXISTE mas não tem aba.
 *
 * Duas coisas, e as duas são necessárias:
 *
 *  - `tabBarButton: () => null` não desenha o botão e **mantém a rota viva**.
 *    NÃO troque por `href: null`: no expo-router 58 isso virou `hidden: true`,
 *    que redireciona para fora da tela no instante em que ela ganha o foco —
 *    foi assim que seis telas ficaram inalcançáveis.
 *  - `tabBarItemStyle: { display: 'none' }` tira o item do LEIAUTE. Sem isto o
 *    botão não aparece, mas o invólucro (`styles.bottomItem`, `flex: 1`)
 *    continua lá dividindo a largura da barra com as abas de verdade. Era o
 *    que espremia os rótulos a 36 px e os cortava em "Pro…".
 */
export const abaOculta = {
  tabBarButton: () => null,
  tabBarItemStyle: { display: 'none' as const },
};
