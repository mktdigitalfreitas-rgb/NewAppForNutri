import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useWindowDimensions } from 'react-native';
import {
  ACESSIBILIDADE_PADRAO,
  TAMANHO_DO_ICONE,
  TETO_COMBINADO,
  escalaCombinada,
  fatorDoTextoDoApp,
  type Acessibilidade,
  type TamanhoDoIcone,
  type TamanhoDoTexto,
} from './acessibilidade';
import { ContextoDeAltoContraste } from './contexto';

/**
 * As quatro chaves de acessibilidade, ligadas no app inteiro.
 *
 * Mesmo desenho dos outros provedores de aparência: **não controlado**, recebe
 * `preferenciaInicial`, avisa por `aoMudar`, e **não toca em disco** (regra do
 * BOARD §1 — `tema/` e `ui/` não fazem I/O). Quem guarda é a raiz do app, na
 * mesma leitura de disco que já espera antes do primeiro pixel: assim o texto
 * grande já vale na primeira tela, sem piscada.
 *
 * **Sem provedor nada quebra**: `useAcessibilidade()` devolve o padrão, e é por
 * isso que as telas montadas soltas (galeria, teste manual) seguem iguais.
 */

type ControleDeAcessibilidade = {
  valor: Acessibilidade;
  definirTexto: (valor: TamanhoDoTexto) => void;
  definirIcone: (valor: TamanhoDoIcone) => void;
  definirAltoContraste: (valor: boolean) => void;
  definirDestaqueDeFoco: (valor: boolean) => void;
  /** A escala de fonte do aparelho, para a tela poder mostrar a conta. */
  escalaDoSistema: number;
  /** A escala de fato em vigor, já com piso do app e teto combinado. */
  escalaEmVigor: number;
};

const Contexto = createContext<ControleDeAcessibilidade | null>(null);

export function ProvedorDeAcessibilidade({
  children,
  preferencia,
  preferenciaInicial = ACESSIBILIDADE_PADRAO,
  aoMudar,
}: {
  children: ReactNode;
  /** Modo controlado, para a galeria mostrar os modos lado a lado. */
  preferencia?: Acessibilidade;
  preferenciaInicial?: Acessibilidade;
  aoMudar?: (valor: Acessibilidade) => void;
}) {
  const [interna, setInterna] = useState<Acessibilidade>(preferenciaInicial);
  const atual = preferencia ?? interna;
  const { fontScale } = useWindowDimensions();
  const escalaDoSistema = Number.isFinite(fontScale) && fontScale > 0 ? fontScale : 1;

  const trocar = useCallback(
    (parcial: Partial<Acessibilidade>) => {
      const proxima = { ...atual, ...parcial };
      setInterna(proxima);
      aoMudar?.(proxima);
    },
    [atual, aoMudar],
  );

  const controle = useMemo<ControleDeAcessibilidade>(
    () => ({
      valor: atual,
      definirTexto: (texto) => trocar({ texto }),
      definirIcone: (icone) => trocar({ icone }),
      definirAltoContraste: (altoContraste) => trocar({ altoContraste }),
      definirDestaqueDeFoco: (destacarFoco) => trocar({ destacarFoco }),
      escalaDoSistema,
      escalaEmVigor: escalaCombinada({ escalaDoSistema, escolha: atual.texto }),
    }),
    [atual, trocar, escalaDoSistema],
  );

  return (
    <Contexto.Provider value={controle}>
      <ContextoDeAltoContraste.Provider value={atual.altoContraste}>
        {children}
      </ContextoDeAltoContraste.Provider>
    </Contexto.Provider>
  );
}

/** O que está em vigor. Sem provedor, o padrão — nenhuma tela quebra. */
export function useAcessibilidade(): Acessibilidade {
  return useContext(Contexto)?.valor ?? ACESSIBILIDADE_PADRAO;
}

/**
 * Controles da tela de Acessibilidade. Lança sem provedor: um interruptor que
 * silenciosamente não faz nada é pior do que um erro em desenvolvimento.
 */
export function usePreferenciaDeAcessibilidade(): ControleDeAcessibilidade {
  const controle = useContext(Contexto);
  if (!controle) {
    throw new Error(
      'usePreferenciaDeAcessibilidade() exige <ProvedorDeAcessibilidade/> acima na árvore.',
    );
  }
  return controle;
}

/**
 * O fator que `Txt` aplica no `fontSize`.
 *
 * É só a DIFERENÇA que falta para chegar ao piso escolhido: o React Native já
 * multiplica pela escala do aparelho, e somar as duas é o defeito que esta
 * conta existe para evitar. Ver `acessibilidade.ts`, com teste.
 */
export function useFatorDoTexto(): number {
  const { fontScale } = useWindowDimensions();
  const { texto } = useAcessibilidade();
  const escalaDoSistema = Number.isFinite(fontScale) && fontScale > 0 ? fontScale : 1;
  return fatorDoTextoDoApp({ escalaDoSistema, escolha: texto });
}

/**
 * O `fontScale` do APARELHO, cru e saneado.
 *
 * Quase nenhuma tela precisa disto: o React Native já aplica esta escala
 * sozinho, e pedi-la de volta costuma ser sinal de que alguém vai multiplicar
 * duas vezes. Quem precisa é quem tem de saber **que tamanho o texto tem de
 * fato na tela** sem poder medi-lo — hoje, só a chave da medição do rótulo de
 * aba (`medicao-do-rotulo.ts`). Foi a falta deste número que deixou a chave
 * cega para a ampliação feita nos Ajustes do sistema (P1 da Rodada 11).
 */
export function useEscalaDoAparelho(): number {
  const { fontScale } = useWindowDimensions();
  return Number.isFinite(fontScale) && fontScale > 0 ? fontScale : 1;
}

/**
 * O tamanho de ícone de interface em vigor, em pixels.
 *
 * 24 → 28 → 32. O teto não é estético: 32 é o maior ícone com que a barra de
 * navegação ainda cabe no aparelho mais estreito com a letra grande junto
 * (`pilula.test.ts`, "o pior caso real").
 */
export function useTamanhoDeIcone(): number {
  return TAMANHO_DO_ICONE[useAcessibilidade().icone];
}

/** `true` quando o destaque de foco está ligado. Ver `src/ui/foco.ts`. */
export function useDestaqueDeFoco(): boolean {
  return useAcessibilidade().destacarFoco;
}

/**
 * Um tamanho de fonte já ampliado pela escolha do app.
 *
 * Por que isto existe, em vez de só confiar no `fontScale`: o React Native
 * aplica a escala do APARELHO sozinho, mas não conhece a chave do app. Este
 * hook devolve o `fontSize` que o componente deve pedir — e o `teto` é o mesmo
 * que o componente já passa em `maxFontSizeMultiplier`, para que os dois
 * caminhos de ampliação (aparelho e app) parem no MESMO lugar. Sem o teto
 * aqui, o rótulo de aba cresceria pela chave do app além do limite que a caixa
 * dele comporta, e a barra voltaria a transbordar por outro caminho.
 */
export function useFonteEscalada(base: number, teto = TETO_COMBINADO): number {
  const fator = useFatorDoTexto();
  return Math.round(base * Math.min(fator, teto));
}
