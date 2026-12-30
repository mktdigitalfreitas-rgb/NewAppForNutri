import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { runOnJS, useFrameCallback, useSharedValue } from 'react-native-reanimated';

/**
 * O vidro, e o cinto de segurança dele.
 *
 * **A regra de hierarquia (Rodada 5).** O vidro é material de MOLDURA — barra
 * de abas, cabeçalho, folha —, e não de conteúdo. Translucidez é informação:
 * ela diz "há conteúdo passando por baixo de mim". Quando todo cartão é
 * translúcido, essa informação some e sobra complexidade. Antes desta rodada
 * nós fazíamos o contrário: `GlassCard` era cartão de conteúdo e a moldura era
 * opaca. A inversão está em `docs/DESIGN.md` §Elevation.
 *
 * **O cinto, em três fivelas.** Desfoque é a única coisa deste design que pode
 * custar quadro, então ele vive sob condição e não sob promessa:
 *
 *  1. **Uma superfície desfocada por vez.** Quem registra primeiro na camada
 *     ganha; as outras seguem translúcidas, sem desfoque, o que não custa
 *     GPU nenhuma. Uma folha aberta toma o desfoque da moldura — a moldura está atrás
 *     do escurecimento, ninguém a vê.
 *  2. **Medição, não estimativa.** Enquanto houver vidro desfocado na tela, o
 *     provedor conta quadros na thread de UI por ~3 s. Abaixo de **55 fps** o
 *     desfoque sai do app inteiro pelo resto da sessão e o app fica opaco. O
 *     número medido fica visível na galeria. **Rodada 6:** o medidor só liga
 *     onde existe desfoque para medir. No Android, que não pinta desfoque, ele
 *     não liga — eram 3,5 s de contagem de quadros a cada abertura do app
 *     medindo o custo de uma coisa que não existe.
 *  3. **A pessoa manda.** "Reduzir transparência" do sistema (iOS) desliga o
 *     desfoque, e a chave de conforto visual do app desliga também, em
 *     qualquer plataforma — e aí a superfície fica **opaca de verdade**
 *     (`molduraOpaca`), não translúcida a 94%.
 *
 * **O que este arquivo NÃO faz:** desenhar. Quem desenha é
 * `src/ui/superficie-de-vidro.tsx`. Aqui só mora a decisão, para que ela seja
 * uma só no app inteiro.
 */

import {
  deveMedirFps,
  ehASuperficieDaVez,
  motivoGlobalDoVidro,
  FIM_DA_MEDIDA,
  INICIO_DA_MEDIDA,
  PISO_DE_FPS,
  type CamadaDeVidro,
  type MotivoGlobal,
  type MotivoSemVidro,
  type PreferenciaDeTransparencia,
  type Registro,
} from './decisao-do-vidro';

export {
  superficieOpaca,
  PISO_DE_FPS,
  type CamadaDeVidro,
  type MotivoGlobal,
  type MotivoSemVidro,
  type PreferenciaDeTransparencia,
} from './decisao-do-vidro';

type ContextoDoVidro = {
  /** O desfoque é permitido no app agora? (preferência + sistema + fps) */
  permitido: boolean;
  motivoGlobal: MotivoGlobal | null;
  /** fps medido com vidro na tela. `null` enquanto ninguém mediu. */
  fpsMedido: number | null;
  reservar: (registro: Registro) => void;
  liberar: (id: number) => void;
  /** `true` se este id é o único que pode desfocar agora. */
  ehODaVez: (id: number, camada: CamadaDeVidro) => boolean;
};

const PADRAO: ContextoDoVidro = {
  permitido: false,
  motivoGlobal: null,
  fpsMedido: null,
  reservar: () => undefined,
  liberar: () => undefined,
  ehODaVez: () => false,
};

const Contexto = createContext<ContextoDoVidro>(PADRAO);

type ControleDeTransparencia = {
  preferencia: PreferenciaDeTransparencia;
  definirPreferencia: (valor: PreferenciaDeTransparencia) => void;
  /** O desfoque está pintado agora? */
  vidroAtivo: boolean;
  fpsMedido: number | null;
  motivo: ContextoDoVidro['motivoGlobal'];
};

const ControleContexto = createContext<ControleDeTransparencia | null>(null);

let proximoId = 1;
/** Um identificador estável por superfície montada. */
export function idDeSuperficie(): number {
  return proximoId++;
}

export function ProvedorDeVidro({
  children,
  preferencia,
  preferenciaInicial = 'sistema',
  aoMudar,
  /** Só para a galeria: demonstra o vidro sem o medidor interferir. */
  semMedidor = false,
}: {
  children: ReactNode;
  preferencia?: PreferenciaDeTransparencia;
  preferenciaInicial?: PreferenciaDeTransparencia;
  aoMudar?: (valor: PreferenciaDeTransparencia) => void;
  semMedidor?: boolean;
}) {
  const [interna, setInterna] = useState<PreferenciaDeTransparencia>(preferenciaInicial);
  const atual = preferencia ?? interna;

  const [reduzirDoSistema, setReduzirDoSistema] = useState(false);
  const [travadoPorFps, setTravadoPorFps] = useState(false);
  const [fpsMedido, setFpsMedido] = useState<number | null>(null);
  const [registros, setRegistros] = useState<Registro[]>([]);

  // "Reduzir transparência" é um ajuste de acessibilidade do iOS. No Android e
  // na web a chamada devolve `false`, e aí vale só a chave do app.
  useEffect(() => {
    let vivo = true;
    AccessibilityInfo.isReduceTransparencyEnabled?.()
      .then((valor) => {
        if (vivo) setReduzirDoSistema(Boolean(valor));
      })
      .catch(() => undefined);
    const assinatura = AccessibilityInfo.addEventListener(
      'reduceTransparencyChanged',
      (valor: boolean) => setReduzirDoSistema(Boolean(valor)),
    );
    return () => {
      vivo = false;
      assinatura?.remove();
    };
  }, []);

  const definirPreferencia = useCallback(
    (valor: PreferenciaDeTransparencia) => {
      setInterna(valor);
      aoMudar?.(valor);
    },
    [aoMudar],
  );

  const motivoGlobal = motivoGlobalDoVidro({
    preferencia: atual,
    reduzirDoSistema,
    travadoPorFps,
    plataformaDesfoca: vidro.desfoqueRealNoAndroid,
  });

  const permitido = motivoGlobal === null;

  const reservar = useCallback((registro: Registro) => {
    setRegistros((anteriores) =>
      anteriores.some((r) => r.id === registro.id) ? anteriores : [...anteriores, registro],
    );
  }, []);

  const liberar = useCallback((id: number) => {
    setRegistros((anteriores) => anteriores.filter((r) => r.id !== id));
  }, []);

  /**
   * Uma superfície desfocada por vez. A folha tem precedência sobre a moldura:
   * quando ela está aberta, a barra de abas está atrás do escurecimento e
   * desfocá-la seria pagar GPU por um pixel que ninguém vê.
   */
  const ehODaVez = useCallback(
    (id: number, camada: CamadaDeVidro) => {
      if (!permitido) return false;
      return ehASuperficieDaVez(registros, id, camada);
    },
    [permitido, registros],
  );

  // ----- o medidor -----
  const medir = deveMedirFps({
    permitido,
    superficies: registros.length,
    jaMediu: fpsMedido !== null,
    travadoPorFps,
    semMedidor,
  });
  const quadros = useSharedValue(0);
  const relatado = useSharedValue(false);

  const anotar = useCallback((fps: number) => {
    setFpsMedido(Math.round(fps));
    if (fps < PISO_DE_FPS) setTravadoPorFps(true);
  }, []);

  const medidor = useFrameCallback((info) => {
    'worklet';
    if (relatado.value) return;
    if (info.timeSinceFirstFrame < INICIO_DA_MEDIDA) {
      quadros.value = 0;
      return;
    }
    quadros.value += 1;
    if (info.timeSinceFirstFrame >= FIM_DA_MEDIDA) {
      relatado.value = true;
      const janela = info.timeSinceFirstFrame - INICIO_DA_MEDIDA;
      runOnJS(anotar)((quadros.value * 1000) / janela);
    }
  }, false);

  const medidorRef = useRef(medidor);
  medidorRef.current = medidor;

  useEffect(() => {
    // Mede UMA vez por sessão: o veredito é do aparelho, não da tela. E só
    // mede onde há desfoque de verdade para medir — no Android não há.
    if (!medir) return;
    quadros.value = 0;
    relatado.value = false;
    const m = medidorRef.current;
    m.setActive(true);
    return () => m.setActive(false);
  }, [medir, quadros, relatado]);

  const valor = useMemo<ContextoDoVidro>(
    () => ({ permitido, motivoGlobal, fpsMedido, reservar, liberar, ehODaVez }),
    [permitido, motivoGlobal, fpsMedido, reservar, liberar, ehODaVez],
  );

  const controle = useMemo<ControleDeTransparencia>(
    () => ({
      preferencia: atual,
      definirPreferencia,
      vidroAtivo: permitido && registros.length > 0,
      fpsMedido,
      motivo: motivoGlobal,
    }),
    [atual, definirPreferencia, permitido, registros.length, fpsMedido, motivoGlobal],
  );

  return (
    <ControleContexto.Provider value={controle}>
      <Contexto.Provider value={valor}>{children}</Contexto.Provider>
    </ControleContexto.Provider>
  );
}

export type EstadoDeSuperficie = {
  /** Pode pintar desfoque de verdade? */
  desfocar: boolean;
  /** Por que não, quando não. */
  motivo: MotivoSemVidro;
};

/**
 * O que ESTA superfície pode fazer. Chame uma vez por superfície de vidro.
 *
 * Sem `<ProvedorDeVidro/>` na árvore, devolve sempre "não desfoque": o app
 * continua funcionando, opaco, que é o padrão seguro.
 */
export function useVidro(camada: CamadaDeVidro): EstadoDeSuperficie {
  const contexto = useContext(Contexto);
  const idRef = useRef<number | null>(null);
  if (idRef.current === null) idRef.current = idDeSuperficie();
  const id = idRef.current;

  const { reservar, liberar } = contexto;
  useEffect(() => {
    reservar({ id, camada });
    return () => liberar(id);
  }, [id, camada, reservar, liberar]);

  const daVez = contexto.ehODaVez(id, camada);
  if (daVez) return { desfocar: true, motivo: 'pintando' };
  return { desfocar: false, motivo: contexto.motivoGlobal ?? 'ocupado' };
}

/**
 * O motivo global, **sem reservar superfície nenhuma**.
 *
 * Para quem é translúcido mas nunca desfoca — hoje só o `GlassCard`, o cartão
 * herói sobre a aurora. Ele precisa saber que a pessoa pediu menos
 * transparência (e aí fica sólido), mas chamar `useVidro()` o poria na fila do
 * desfoque e tomaria a vez da barra de abas.
 *
 * Sem provedor devolve `null` (segue de vidro), que é o padrão de hoje: um
 * componente de `ui/` não pode quebrar por causa de um provedor ausente.
 */
export function useMotivoDoVidro(): MotivoGlobal | null {
  return useContext(Contexto).motivoGlobal;
}

/**
 * A chave de conforto visual, para a tela de Perfil, e o diagnóstico para a
 * galeria. Lança sem provedor: um interruptor que não faz nada é pior do que
 * um erro em desenvolvimento.
 */
export function usePreferenciaDeTransparencia(): ControleDeTransparencia {
  const controle = useContext(ControleContexto);
  if (!controle) {
    throw new Error('usePreferenciaDeTransparencia() exige <ProvedorDeVidro/> acima na árvore.');
  }
  return controle;
}

/**
 * Intensidade do desfoque, por camada e por tema.
 *
 * Fosco e DISCRETO, não cristal. O par de contraste mais traiçoeiro do app é
 * texto de moldura sobre conteúdo que passa por baixo, porque o fundo muda
 * conforme a pessoa rola. A defesa é a superfície ser opaca o bastante para o
 * pior caso passar — por isso o vidro sempre leva um `backgroundColor` por
 * baixo, medido em `docs/DESIGN.md`, e o desfoque só acrescenta o fosco.
 */
export const vidro = {
  intensidade: { moldura: 28, folha: 42 },
  /**
   * No Android o desfoque de verdade exige `blurMethod` + `blurTarget` (uma
   * `BlurTargetView` envolvendo o conteúdo), e a própria biblioteca avisa que
   * o método tem custo em SDK ≤ 30. Sem `blurTarget` ela cai sozinha para uma
   * camada translúcida — que é exatamente o que queremos por padrão. Então no
   * Android o app é translúcido, não desfocado, e isso é uma ESCOLHA.
   */
  desfoqueRealNoAndroid: Platform.OS === 'android' ? false : true,
} as const;
