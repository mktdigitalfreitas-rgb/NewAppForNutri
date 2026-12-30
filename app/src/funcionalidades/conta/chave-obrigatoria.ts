import { useRouter, type Href } from 'expo-router';
import { useEffect } from 'react';

/**
 * Uma tela que só existe quando a chave daquele paciente está ligada.
 *
 * POR QUE existe: até a Rodada 7, Diário e Conversa eram abas, e a aba
 * desligada usava `href: null` — que, no expo-router 58, além de esconder o
 * item, manda a pessoa de volta se a tela ganhar foco. Com a barra em pílula
 * não há mais `href: null`: a barra desenha DESTINOS, não rotas. A porta
 * fechada precisava continuar fechada, então ela virou isto, explícito.
 *
 * `undefined` não fecha nada: enquanto as chaves não chegaram, o certo é
 * deixar a tela abrir. Só o `false` dito pela API fecha a porta.
 */
export function useExigeChave(ligada: boolean | undefined, destino: Href): void {
  const router = useRouter();
  useEffect(() => {
    if (ligada === false) router.replace(destino);
  }, [ligada, destino, router]);
}
