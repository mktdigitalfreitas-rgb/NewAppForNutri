import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/**
 * O leitor de tela está ligado?
 *
 * POR QUE isto existe ao lado de `useMovimento`. Movimento reduzido e leitor
 * de tela são preferências diferentes, e a barra de abas respeita as duas pelo
 * mesmo motivo prático: quem navega com VoiceOver ou TalkBack percorre a tela
 * item a item, e um elemento que muda de tamanho sozinho enquanto o dedo
 * arrasta faz o foco escapar. Com leitor de tela ligado, a pílula fica aberta
 * e parada — igual ao que acontece com "reduzir movimento".
 *
 * A consulta é assíncrona (o sistema responde por ponte), então o primeiro
 * quadro assume `false`: assumir `true` faria a barra começar aberta e
 * encolher sozinha logo depois, que é exatamente o salto que queremos evitar.
 *
 * **Na web a pergunta não é feita, e isso foi medido.** O React Native Web
 * responde `true` a `isScreenReaderEnabled()` — ele não tem como saber se há
 * leitor de tela, e prefere errar para o lado cauteloso. Para nós isso
 * desligaria o recolher da barra no site publicado, para todo mundo, sem que
 * ninguém tivesse pedido. No navegador quem responde de verdade é
 * `prefers-reduced-motion`, que o `useMovimento` já lê; então aqui a web
 * devolve `false` e deixa a decisão com ela.
 */
export function useLeitorDeTela(): boolean {
  const [ligado, setLigado] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let vivo = true;
    AccessibilityInfo.isScreenReaderEnabled()
      .then((valor) => {
        if (vivo) setLigado(valor);
      })
      .catch(() => undefined);
    const inscricao = AccessibilityInfo.addEventListener('screenReaderChanged', setLigado);
    return () => {
      vivo = false;
      inscricao.remove();
    };
  }, []);

  return ligado;
}
