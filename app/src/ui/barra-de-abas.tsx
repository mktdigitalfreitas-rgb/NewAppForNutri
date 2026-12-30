import { StyleSheet, type ViewStyle } from 'react-native';
import { ALTURA_DA_BARRA_DE_ABAS, raio, type Cores } from '@/tema';
import { GlassSurface } from './superficie-de-vidro';

/**
 * A barra de abas de vidro.
 *
 * Dois pedaços que andam juntos e por isso moram no mesmo arquivo: o estilo
 * que faz a barra FLUTUAR e o fundo que a faz ser de VIDRO. Um sem o outro dá
 * errado — barra flutuante sem fundo fica transparente de verdade (o texto
 * passa a ler-se sobre o conteúdo), e fundo de vidro sem flutuar não desfoca
 * nada, porque não há nada por baixo.
 *
 * **O que isto substitui.** O botão "+" central com menu em leque, que estava
 * na direção criativa original e foi descartado com o aval do dono: barra de
 * abas é NAVEGAÇÃO, não lugar de ação, e um gesto radial no centro da tela é
 * exatamente o tipo de gesto personalizado que custa caro para quem usa leitor
 * de tela ou controle por acionamento. O registro rápido ficou onde a pessoa
 * já está: um botão "Registrar" largo e rotulado na tela "Hoje", que abre a
 * folha. Quase toda a sensação de "app novo" que o leque prometia vem daqui —
 * do conteúdo deslizando por baixo de uma barra que flutua.
 *
 * **A altura.** 58 + área segura, como antes (28 do ícone + 13 do rótulo + 10
 * de respiro, com folga para fonte ampliada). Quando a altura é informada, o
 * navegador NÃO soma a área segura: ela entra na conta aqui.
 */

/**
 * A altura vem de `tema/respiro.ts`, e não daqui: é o MESMO número que
 * `Screen` reserva no fim do conteúdo. Dois números separados seriam duas
 * verdades, e a segunda a divergir seria a que ninguém vê — o último cartão da
 * lista debaixo da barra.
 */
export const ALTURA_DA_BARRA = ALTURA_DA_BARRA_DE_ABAS;

export function estiloDaBarraDeAbas(cores: Cores, areaSeguraEmbaixo: number): ViewStyle {
  return {
    position: 'absolute',
    // Sem cor e sem borda: quem desenha as duas é `<FundoDeAbasDeVidro/>`,
    // que precisa ser a camada de baixo para o desfoque pegar.
    backgroundColor: 'transparent',
    borderTopWidth: 0,
    borderTopColor: cores.borda,
    height: ALTURA_DA_BARRA + areaSeguraEmbaixo,
    elevation: 0,
  };
}

export function FundoDeAbasDeVidro() {
  return (
    <GlassSurface
      camada="moldura"
      style={{
        ...StyleSheet.absoluteFill,
        borderTopLeftRadius: raio.xl,
        borderTopRightRadius: raio.xl,
        borderBottomWidth: 0,
      }}
    />
  );
}
