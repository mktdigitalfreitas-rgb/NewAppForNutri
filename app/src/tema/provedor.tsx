import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useColorScheme } from 'react-native';
import { ProvedorDeAcessibilidade } from './provedor-de-acessibilidade';
import type { Acessibilidade } from './acessibilidade';
import { ProvedorDeVidro, type PreferenciaDeTransparencia } from './vidro';
import { ProvedorDeVisao } from './visao';
import type { Visao } from './computador';
import {
  ContextoDeMovimento,
  ContextoDeTema,
  type NomeDeTema,
  type PreferenciaDeMovimento,
  type PreferenciaDeTema,
} from './contexto';

/**
 * Provedores de aparência.
 *
 * Duas coisas que eles resolvem, e que `useColorScheme()` sozinho não resolve:
 *
 *  1. **Escolha manual.** O sistema é o padrão, mas a pessoa pode fixar claro
 *     ou escuro. Exigido pelo prompt do dono (modo escuro de verdade, item M).
 *  2. **Mostrar os dois ao mesmo tempo.** A galeria precisa renderizar claro e
 *     escuro lado a lado, na MESMA tela. Isso é impossível enquanto o tema sai
 *     de um hook global; com um contexto, é um provedor aninhado:
 *
 *     ```tsx
 *     <ProvedorDeTema preferencia="claro"><Amostras/></ProvedorDeTema>
 *     <ProvedorDeTema preferencia="escuro"><Amostras/></ProvedorDeTema>
 *     ```
 *
 * **Sem provedor nada quebra.** `useCores()` e `useMovimento()` caem no
 * aparelho quando o contexto está vazio — é por isso que as 31 telas que já
 * existiam seguem iguais.
 *
 * **Persistência não mora aqui.** Guardar a escolha é I/O, e componente de
 * `tema/`/`ui/` não faz I/O (regra do BOARD §1). O provedor aceita
 * `preferenciaInicial` e avisa por `aoMudar`: quem guarda é o agente funcional,
 * na raiz do app.
 */

type ControleDeTema = {
  /** O que a pessoa escolheu: `'sistema'`, `'claro'` ou `'escuro'`. */
  preferencia: PreferenciaDeTema;
  /** O tema que está de fato pintado agora, já resolvido. */
  nome: NomeDeTema;
  definirPreferencia: (valor: PreferenciaDeTema) => void;
  /** Atalho para um interruptor: claro ⇄ escuro, saindo de `'sistema'`. */
  alternar: () => void;
};

const ControleDeTemaContexto = createContext<ControleDeTema | null>(null);

export function ProvedorDeTema({
  children,
  preferencia,
  preferenciaInicial = 'sistema',
  aoMudar,
}: {
  children: ReactNode;
  /**
   * Modo controlado: quem chama é dono do valor. Usado pela galeria para fixar
   * um tema, e por quem já guarda a escolha em disco.
   */
  preferencia?: PreferenciaDeTema;
  /** Modo não controlado: o estado vive aqui dentro. */
  preferenciaInicial?: PreferenciaDeTema;
  /** Chamado a cada troca — é o gancho para persistir. */
  aoMudar?: (valor: PreferenciaDeTema) => void;
}) {
  const [interna, setInterna] = useState<PreferenciaDeTema>(preferenciaInicial);
  const doSistema = useColorScheme();

  const atual = preferencia ?? interna;
  const nome: NomeDeTema =
    atual === 'sistema' ? (doSistema === 'dark' ? 'escuro' : 'claro') : atual;

  const definirPreferencia = useCallback(
    (valor: PreferenciaDeTema) => {
      // No modo controlado o estado interno é ignorado, mas atualizá-lo é
      // inofensivo e evita um salto se quem chama parar de controlar.
      setInterna(valor);
      aoMudar?.(valor);
    },
    [aoMudar],
  );

  const controle = useMemo<ControleDeTema>(
    () => ({
      preferencia: atual,
      nome,
      definirPreferencia,
      alternar: () => definirPreferencia(nome === 'escuro' ? 'claro' : 'escuro'),
    }),
    [atual, nome, definirPreferencia],
  );

  // `null` quando a preferência é `'sistema'`: assim cada consumidor continua
  // lendo `useColorScheme()` e a tela acompanha o aparelho em tempo real, sem
  // este provedor precisar se re-renderizar primeiro.
  const imposto = atual === 'sistema' ? null : nome;

  return (
    <ControleDeTemaContexto.Provider value={controle}>
      <ContextoDeTema.Provider value={imposto}>{children}</ContextoDeTema.Provider>
    </ControleDeTemaContexto.Provider>
  );
}

/**
 * Controles do seletor de tema. Lança se não houver provedor: um seletor de
 * tema que silenciosamente não faz nada é pior do que um erro em
 * desenvolvimento.
 */
export function usePreferenciaDeTema(): ControleDeTema {
  const controle = useContext(ControleDeTemaContexto);
  if (!controle) {
    throw new Error('usePreferenciaDeTema() exige <ProvedorDeTema/> acima na árvore.');
  }
  return controle;
}

type ControleDeMovimento = {
  preferencia: PreferenciaDeMovimento;
  /** `true` quando o movimento está de fato reduzido agora. */
  reduzido: boolean;
  definirPreferencia: (valor: PreferenciaDeMovimento) => void;
};

const ControleDeMovimentoContexto = createContext<ControleDeMovimento | null>(null);

/**
 * ProvedorDeMovimento.
 *
 * O padrão é `'sistema'`: **a configuração de acessibilidade do aparelho
 * ganha**, e nenhuma tela precisa pedir permissão para isso. O override existe
 * para dois casos legítimos: demonstrar o efeito na galeria e deixar a pessoa
 * desligar a animação mesmo com o sistema permitindo.
 *
 * Não existe o caminho contrário: ninguém aqui pode LIGAR animação pesada em
 * quem pediu menos movimento no sistema a não ser por escolha explícita
 * (`'normal'`), que é da pessoa, não do app.
 */
export function ProvedorDeMovimento({
  children,
  preferencia,
  preferenciaInicial = 'sistema',
  aoMudar,
}: {
  children: ReactNode;
  preferencia?: PreferenciaDeMovimento;
  preferenciaInicial?: PreferenciaDeMovimento;
  aoMudar?: (valor: PreferenciaDeMovimento) => void;
}) {
  const [interna, setInterna] = useState<PreferenciaDeMovimento>(preferenciaInicial);
  const atual = preferencia ?? interna;

  const definirPreferencia = useCallback(
    (valor: PreferenciaDeMovimento) => {
      setInterna(valor);
      aoMudar?.(valor);
    },
    [aoMudar],
  );

  const imposto = atual === 'sistema' ? null : atual === 'reduzido';

  const controle = useMemo<ControleDeMovimento>(
    () => ({ preferencia: atual, reduzido: imposto ?? false, definirPreferencia }),
    [atual, imposto, definirPreferencia],
  );

  return (
    <ControleDeMovimentoContexto.Provider value={controle}>
      <ContextoDeMovimento.Provider value={imposto}>{children}</ContextoDeMovimento.Provider>
    </ControleDeMovimentoContexto.Provider>
  );
}

export function usePreferenciaDeMovimento(): ControleDeMovimento {
  const controle = useContext(ControleDeMovimentoContexto);
  if (!controle) {
    throw new Error('usePreferenciaDeMovimento() exige <ProvedorDeMovimento/> acima na árvore.');
  }
  return controle;
}

/**
 * Os dois de uma vez, para a raiz do app. Um `<ProvedorDeAparencia/>` em
 * `app/_layout.tsx` liga tema e movimento no app inteiro.
 */
export function ProvedorDeAparencia({
  children,
  tema,
  movimento,
  transparencia,
  visao,
  acessibilidade,
  aoMudarTema,
  aoMudarMovimento,
  aoMudarTransparencia,
  aoMudarVisao,
  aoMudarAcessibilidade,
}: {
  children: ReactNode;
  tema?: PreferenciaDeTema;
  movimento?: PreferenciaDeMovimento;
  /** Terceira chave de conforto visual: desliga o vidro e volta ao opaco. */
  transparencia?: PreferenciaDeTransparencia;
  /** O leiaute do computador ou a largura de um telefone (Rodada 8). */
  visao?: Visao;
  /** Letra, ícone, alto contraste e destaque de foco (Rodada 9). */
  acessibilidade?: Acessibilidade;
  aoMudarTema?: (valor: PreferenciaDeTema) => void;
  aoMudarMovimento?: (valor: PreferenciaDeMovimento) => void;
  aoMudarTransparencia?: (valor: PreferenciaDeTransparencia) => void;
  aoMudarVisao?: (valor: Visao) => void;
  aoMudarAcessibilidade?: (valor: Acessibilidade) => void;
}) {
  return (
    <ProvedorDeTema preferenciaInicial={tema ?? 'sistema'} aoMudar={aoMudarTema}>
      <ProvedorDeMovimento preferenciaInicial={movimento ?? 'sistema'} aoMudar={aoMudarMovimento}>
        <ProvedorDeVidro
          preferenciaInicial={transparencia ?? 'sistema'}
          aoMudar={aoMudarTransparencia}
        >
          <ProvedorDeVisao preferenciaInicial={visao ?? 'computador'} aoMudar={aoMudarVisao}>
            {/*
              A acessibilidade fica por DENTRO, e não por fora: ela é a camada
              que mais gente consulta (`useCores` lê o alto contraste, `Txt` lê
              o fator do texto, a barra lê o tamanho do ícone), e pô-la aqui
              deixa claro que ela pode depender das outras — nunca o contrário.
            */}
            <ProvedorDeAcessibilidade
              preferenciaInicial={acessibilidade}
              aoMudar={aoMudarAcessibilidade}
            >
              {children}
            </ProvedorDeAcessibilidade>
          </ProvedorDeVisao>
        </ProvedorDeVidro>
      </ProvedorDeMovimento>
    </ProvedorDeTema>
  );
}
