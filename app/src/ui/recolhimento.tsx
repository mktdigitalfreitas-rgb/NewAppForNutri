import { createContext, useContext, type ReactNode } from 'react';
import {
  useAnimatedScrollHandler,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { molaDaBarra, useLeitorDeTela, useMovimento } from '@/tema';
import { proximoEstadoDaBarra } from './recolher';

/**
 * O fio entre a rolagem da tela e a pílula de navegação.
 *
 * A pílula encolhe quando a pessoa rola para baixo e se abre quando ela sobe.
 * Quem sabe da rolagem é a tela; quem encolhe é a barra; e as duas vivem em
 * ramos diferentes da árvore. Em vez de passar `onScroll` de mão em mão por
 * 18 telas, o provedor fica em volta do navegador de abas e as duas pontas
 * conversam por um valor compartilhado.
 *
 * **Tudo acontece na thread de UI.** O manipulador de rolagem é um worklet do
 * Reanimated: a cada quadro, nada atravessa a ponte para o JavaScript. Era o
 * requisito de desempenho desta rodada — 60 fps em Android intermediário com o
 * dedo na tela.
 *
 * **O valor é 0 ou 1, animado por mola.** `0` é aberta, `1` é encolhida; o
 * caminho entre eles é a mola de ~260 ms (`molaDaBarra`), e a pílula interpola
 * largura e altura a partir dele.
 */
const ContextoDeRecolhimento = createContext<SharedValue<number> | null>(null);

export function ProvedorDeRecolhimento({ children }: { children: ReactNode }) {
  const recolhida = useSharedValue(0);
  return (
    <ContextoDeRecolhimento.Provider value={recolhida}>{children}</ContextoDeRecolhimento.Provider>
  );
}

/**
 * O estado de recolhimento, para quem DESENHA a barra.
 *
 * `null` fora do navegador de abas — a ficha de um paciente, por exemplo, é
 * uma pilha e não tem barra para encolher.
 */
export function useRecolhimentoDaBarra(): SharedValue<number> | null {
  return useContext(ContextoDeRecolhimento);
}

/**
 * A barra deve ficar parada?
 *
 * Duas preferências do sistema mandam nela: "reduzir movimento" e o leitor de
 * tela. Em qualquer uma das duas a pílula fica ABERTA e PARADA — não encolhe,
 * não volta, não pisca. É a mesma regra que vale no resto do app, e aqui ela
 * tem um motivo extra: barra que muda de tamanho enquanto o leitor de tela
 * percorre os itens faz o foco escapar da mão de quem está navegando.
 */
export function useBarraParada(): boolean {
  const movimento = useMovimento();
  const leitorDeTela = useLeitorDeTela();
  return movimento.reduzido || leitorDeTela;
}

/**
 * O manipulador de rolagem que `Screen` e `Tela` penduram no ScrollView.
 *
 * Devolve sempre um manipulador (hooks não podem ser condicionais); ele é que
 * decide não fazer nada quando não há barra ou quando a barra está parada.
 */
export function useRolagemQueRecolheABarra() {
  const recolhida = useRecolhimentoDaBarra();
  const parada = useBarraParada();
  // A ÂNCORA do movimento: o ponto de onde a distância rolada está sendo
  // medida, e não o `y` do quadro anterior. Mora num valor compartilhado
  // porque é lida e escrita dentro do worklet, nunca no JavaScript.
  //
  // Guardar o `y` de cada evento era o defeito: o deslocamento comparado com
  // os 6 px era sempre o de um quadro só, o que transforma o limiar numa
  // exigência de VELOCIDADE (360 px/s a 60 Hz, 720 px/s a 120 Hz). Em tela de
  // 120 Hz a pílula podia nunca encolher. Ver `recolher.ts`.
  const ancora = useSharedValue(0);

  return useAnimatedScrollHandler(
    {
      onScroll: (evento) => {
        if (!recolhida || parada) return;
        const y = evento.contentOffset.y;
        const estavaRecolhida = recolhida.value > 0.5;
        const proximo = proximoEstadoDaBarra({
          y,
          ancora: ancora.value,
          recolhida: estavaRecolhida,
        });
        ancora.value = proximo.ancora;
        // Só dispara a mola quando o estado MUDA: reiniciar a mesma animação a
        // cada quadro de rolagem é o jeito mais fácil de ela nunca terminar.
        if (proximo.recolhida !== estavaRecolhida) {
          recolhida.value = withSpring(proximo.recolhida ? 1 : 0, molaDaBarra);
        }
      },
    },
    [recolhida, parada],
  );
}
