import { useCallback, useMemo, useState } from 'react';
import { Platform, type ViewStyle } from 'react-native';
import { useCores, useDestaqueDeFoco } from '@/tema';

/**
 * DESTACAR O FOCO — o contorno de quem navega sem tocar na tela.
 *
 * Pedido do dono, na lista dele: "destacar o foco". É para três públicos que
 * existem de verdade neste app: quem usa teclado no site publicado, quem usa
 * **Acesso por Switch** no Android (um botão físico que anda de controle em
 * controle) e quem liga um teclado Bluetooth no celular. Para os três, "onde eu
 * estou agora" é uma pergunta que a cor de pressionado não responde — ela só
 * aparece DEPOIS de acionar.
 *
 * **O que o modo muda, exatamente:**
 *
 *  - um contorno de 3 px na cor `foco` do tema, com 2 px de afastamento, em
 *    todo controle que o adotou (botões, chips, itens da barra, gavetas);
 *  - o contorno é `outline`, e não borda: `outline` não ocupa espaço de
 *    leiaute, então ligar o modo **não desloca um pixel** da tela. Era a
 *    condição para isto poder ser um modo, e não uma reforma;
 *  - nada acontece até algo receber foco de teclado/switch. No toque comum a
 *    tela fica idêntica.
 *
 * **Por que é uma chave, e não sempre ligado.** O padrão da plataforma já
 * desenha um foco discreto no navegador, e um anel de 3 px permanente em volta
 * de cada chip deixa a interface nervosa para quem não precisa dele. Quem
 * precisa, liga uma vez — e aí o anel é grosso de propósito, porque meio-termo
 * não ajuda ninguém.
 *
 * Uso:
 *
 * ```tsx
 * const foco = useAnelDeFoco();
 * <Pressable {...foco.props} style={[estilo, foco.estilo]} />
 * ```
 */
export type AnelDeFoco = {
  /** `onFocus`/`onBlur` para espalhar no `Pressable`. */
  props: { onFocus: () => void; onBlur: () => void };
  /** O contorno, ou `null` quando não há foco ou o modo está desligado. */
  estilo: ViewStyle | null;
  /** `true` quando o controle está com o foco agora. */
  focado: boolean;
};

/** Espessura do anel. 3 px é o que se enxerga sem lupa num celular. */
export const ESPESSURA_DO_FOCO = 3;

/** Afastamento entre o controle e o anel, para o anel não "colar" na cor dele. */
export const AFASTAMENTO_DO_FOCO = 2;

export function useAnelDeFoco(): AnelDeFoco {
  const cores = useCores();
  const ligado = useDestaqueDeFoco();
  const [focado, setFocado] = useState(false);

  const onFocus = useCallback(() => setFocado(true), []);
  const onBlur = useCallback(() => setFocado(false), []);

  const estilo = useMemo<ViewStyle | null>(() => {
    if (!focado) return null;
    /*
      Sem o modo ligado, o anel continua existindo só onde há Tab — a web é o
      site publicado —, e fino, como sempre foi. Era o comportamento de
      `botao.tsx` e `trilho.tsx` antes desta rodada, e ele está certo: no
      celular, sem teclado, um anel permanente em volta de cada chip seria ruído
      para quem nunca vai focar nada.

      Com o modo ligado, o anel vale EM TODA PLATAFORMA: no Android o Acesso por
      Switch e um teclado Bluetooth movem foco de verdade, e é justamente quem
      usa isso que ligou a chave.
    */
    if (!ligado && Platform.OS !== 'web') return null;
    return {
      outlineStyle: 'solid',
      outlineWidth: ligado ? ESPESSURA_DO_FOCO : 2,
      outlineColor: cores.foco,
      outlineOffset: ligado ? AFASTAMENTO_DO_FOCO : 1,
    };
  }, [ligado, focado, cores.foco]);

  return useMemo(
    () => ({ props: { onFocus, onBlur }, estilo, focado }),
    [onFocus, onBlur, estilo, focado],
  );
}
