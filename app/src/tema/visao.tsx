import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import { formaDaJanela, type Forma, type Visao } from './computador';
import { larguraMaxima } from './medidas';

/**
 * A visão escolhida: o app com leiaute de computador, ou na largura de um
 * telefone dentro da janela larga.
 *
 * **O pedido, nas palavras do dono:** "adiciona um botão no topo, bem sutil,
 * para trocar o layout de Desktop, para Smartphone". Ele usa os dois papéis no
 * mesmo computador e quer ver o leiaute de celular sem pegar o telefone.
 *
 * **O que este módulo NÃO é.** Não é "ver a conta de um paciente". A visão de
 * telefone muda a LARGURA e nada mais: a mesma sessão, a mesma conta, os
 * mesmos dados. O rótulo do botão diz isso de propósito ("Ver em celular", e
 * nunca "ver como paciente"), e a dica de acessibilidade repete em palavras.
 * Ver a conta de outra pessoa seria uma funcionalidade inteira, com
 * autorização no servidor, e não existe.
 *
 * **Persistência não mora aqui** — `tema/` e `ui/` não tocam em disco (BOARD
 * §1). O provedor aceita `preferenciaInicial` e avisa por `aoMudar`; quem
 * guarda é a raiz do app, junto da aparência, na mesma leitura de disco que
 * ela já faz. Por isso não há piscada de leiaute na abertura: a escolha já está
 * lida antes do primeiro pixel.
 */

type ControleDeVisao = {
  /** O que a pessoa escolheu. Vale mesmo onde a janela é estreita demais. */
  preferencia: Visao;
  /** A forma de fato desenhada agora, já cruzada com a largura da janela. */
  forma: Forma;
  definirPreferencia: (valor: Visao) => void;
  alternar: () => void;
};

const ContextoDeVisao = createContext<ControleDeVisao | null>(null);

export function ProvedorDeVisao({
  children,
  preferencia,
  preferenciaInicial = 'computador',
  aoMudar,
}: {
  children: ReactNode;
  /** Modo controlado, para a galeria mostrar as duas formas lado a lado. */
  preferencia?: Visao;
  preferenciaInicial?: Visao;
  aoMudar?: (valor: Visao) => void;
}) {
  const [interna, setInterna] = useState<Visao>(preferenciaInicial);
  const atual = preferencia ?? interna;
  const { width } = useWindowDimensions();

  const definirPreferencia = useCallback(
    (valor: Visao) => {
      setInterna(valor);
      aoMudar?.(valor);
    },
    [aoMudar],
  );

  const forma = useMemo(
    () =>
      formaDaJanela({
        largura: width,
        visao: atual,
        naWeb: Platform.OS === 'web',
        larguraMaximaDeTelefone: larguraMaxima,
      }),
    [width, atual],
  );

  const controle = useMemo<ControleDeVisao>(
    () => ({
      preferencia: atual,
      forma,
      definirPreferencia,
      alternar: () => definirPreferencia(atual === 'telefone' ? 'computador' : 'telefone'),
    }),
    [atual, forma, definirPreferencia],
  );

  return <ContextoDeVisao.Provider value={controle}>{children}</ContextoDeVisao.Provider>;
}

/**
 * A forma da janela, para quem só quer desenhar.
 *
 * **Sem provedor nada quebra**, e isso é deliberado: as 31 telas que já
 * existiam, a galeria e qualquer teste montado solto caem na visão de
 * computador, que é o padrão. O que elas ganham é o palco e o trilho pela
 * largura da janela; o que elas não ganham é o botão de alternar, que depende
 * do provedor para ter onde guardar a escolha.
 */
export function useForma(): Forma {
  const controle = useContext(ContextoDeVisao);
  const { width } = useWindowDimensions();
  const semProvedor = useMemo(
    () =>
      formaDaJanela({
        largura: width,
        visao: 'computador',
        // Sem provedor não há onde guardar a escolha, então não há botão.
        naWeb: false,
        larguraMaximaDeTelefone: larguraMaxima,
      }),
    [width],
  );
  return controle?.forma ?? semProvedor;
}

/**
 * Controles do botão de trocar de leiaute. Lança sem provedor: um botão que
 * silenciosamente não faz nada é pior do que um erro em desenvolvimento.
 */
export function usePreferenciaDeVisao(): ControleDeVisao {
  const controle = useContext(ContextoDeVisao);
  if (!controle) {
    throw new Error('usePreferenciaDeVisao() exige <ProvedorDeVisao/> acima na árvore.');
  }
  return controle;
}
