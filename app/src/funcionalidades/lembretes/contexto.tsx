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
import { AppState } from 'react-native';
import { chamarApi } from '@/api/cliente';
import { useSessao } from '@/estado/sessao';
import {
  PREFERENCIAS_PADRAO,
  type Agendamento,
  type PayloadDeLembretes,
  type PreferenciasDeLembrete,
  type TipoDeLembrete,
} from './agenda';
import {
  consultarPermissao,
  diagnosticar,
  dispararTeste,
  gravarPreferencias,
  guardarPayload,
  lembretesSuportados,
  lerPayloadGuardado,
  lerPreferencias,
  pedirPermissao,
  reagendar,
  type Diagnostico,
  type EstadoDaPermissao,
} from './servico';

/**
 * O estado dos lembretes, compartilhado entre o layout do paciente (que
 * reagenda a cada abertura) e a tela "Meus lembretes" (que mostra e ajusta).
 *
 * O reagendamento mora AQUI, e não na tela, de propósito: se dependesse de
 * alguém abrir "Meus lembretes", o horário novo que o nutricionista pôs no
 * plano só valeria para quem fosse conferir — que é exatamente o defeito que
 * a spec 01 descreve.
 */

interface Lembretes {
  pronto: boolean;
  suportado: boolean;
  preferencias: PreferenciasDeLembrete;
  permissao: EstadoDaPermissao;
  agendados: Agendamento[];
  diagnostico: Diagnostico | null;
  origem: 'rede' | 'cache' | 'nenhuma';
  payloadDe: string | null;
  /** Liga/desliga um tipo. Ligar pede a permissão do sistema na hora. */
  alternar: (tipo: TipoDeLembrete, ligado: boolean) => Promise<void>;
  definirDiaDaPesagem: (dia: number) => Promise<void>;
  desligarTudo: () => Promise<void>;
  atualizar: () => Promise<void>;
  testar: () => Promise<boolean>;
}

const Contexto = createContext<Lembretes | null>(null);

async function buscarPayload(
  token: string | null,
): Promise<{ payload: PayloadDeLembretes | null; origem: 'rede' | 'cache' | 'nenhuma'; em: string | null }> {
  if (token) {
    try {
      const resposta = await chamarApi<PayloadDeLembretes>('/me/reminders', { token });
      await guardarPayload(resposta);
      return { payload: resposta, origem: 'rede', em: new Date().toISOString() };
    } catch {
      // Sem rede: o último payload guardado é melhor que nenhum lembrete.
    }
  }
  const guardado = await lerPayloadGuardado();
  if (guardado) return { payload: guardado.payload, origem: 'cache', em: guardado.baixadoEm };
  return { payload: null, origem: 'nenhuma', em: null };
}

export function ProvedorDeLembretes({ children }: { children: ReactNode }) {
  const { token, usuario } = useSessao();
  const ehPaciente = usuario?.role === 'patient';

  const [pronto, setPronto] = useState(false);
  const [preferencias, setPreferencias] = useState<PreferenciasDeLembrete>(PREFERENCIAS_PADRAO);
  const [permissao, setPermissao] = useState<EstadoDaPermissao>('nao_perguntada');
  const [agendados, setAgendados] = useState<Agendamento[]>([]);
  const [origem, setOrigem] = useState<'rede' | 'cache' | 'nenhuma'>('nenhuma');
  const [payloadDe, setPayloadDe] = useState<string | null>(null);
  const [diagnostico, setDiagnostico] = useState<Diagnostico | null>(null);

  // Evita duas corridas simultâneas de reagendamento (abrir o app e voltar do
  // segundo plano no mesmo instante cancelariam o trabalho um do outro).
  const correndo = useRef(false);

  const sincronizar = useCallback(
    async (prefs?: PreferenciasDeLembrete) => {
      if (!ehPaciente || correndo.current) return;
      correndo.current = true;
      try {
        const atuais = prefs ?? (await lerPreferencias());
        setPreferencias(atuais);
        const { payload, origem: de, em } = await buscarPayload(token);
        const resultado = await reagendar(payload, atuais, de, em);
        setAgendados(resultado.agendados);
        setPermissao(resultado.permissao);
        setOrigem(de);
        setPayloadDe(em);
        setDiagnostico(await diagnosticar());
      } finally {
        correndo.current = false;
        setPronto(true);
      }
    },
    [ehPaciente, token],
  );

  // Abertura do app.
  useEffect(() => {
    if (!ehPaciente) {
      setPronto(true);
      return;
    }
    void sincronizar();
  }, [ehPaciente, sincronizar]);

  // Volta do segundo plano: é "abrir o app" para quem está usando.
  useEffect(() => {
    if (!ehPaciente) return;
    const inscricao = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') void sincronizar();
    });
    return () => inscricao.remove();
  }, [ehPaciente, sincronizar]);

  const alternar = useCallback(
    async (tipo: TipoDeLembrete, ligado: boolean) => {
      let estado = permissao;
      if (ligado) {
        // A permissão é pedida SÓ neste momento, nunca na abertura.
        estado = await pedirPermissao();
        setPermissao(estado);
      }
      const novas = { ...preferencias, [tipo]: ligado } satisfies PreferenciasDeLembrete;
      setPreferencias(novas);
      await gravarPreferencias(novas);
      await sincronizar(novas);
    },
    [permissao, preferencias, sincronizar],
  );

  const definirDiaDaPesagem = useCallback(
    async (dia: number) => {
      const novas = { ...preferencias, weightWeekday: dia };
      setPreferencias(novas);
      await gravarPreferencias(novas);
      await sincronizar(novas);
    },
    [preferencias, sincronizar],
  );

  /** Um toque, sem "tem certeza?" duas vezes (regra da spec). */
  const desligarTudo = useCallback(async () => {
    const novas: PreferenciasDeLembrete = {
      ...preferencias,
      meals: false,
      water: false,
      weight: false,
    };
    setPreferencias(novas);
    await gravarPreferencias(novas);
    await sincronizar(novas);
  }, [preferencias, sincronizar]);

  const atualizar = useCallback(async () => {
    setPermissao((await consultarPermissao()).estado);
    await sincronizar();
  }, [sincronizar]);

  const testar = useCallback(async () => {
    const ok = await dispararTeste();
    setDiagnostico(await diagnosticar());
    return ok;
  }, []);

  const valor = useMemo<Lembretes>(
    () => ({
      pronto,
      suportado: lembretesSuportados(),
      preferencias,
      permissao,
      agendados,
      diagnostico,
      origem,
      payloadDe,
      alternar,
      definirDiaDaPesagem,
      desligarTudo,
      atualizar,
      testar,
    }),
    [
      pronto,
      preferencias,
      permissao,
      agendados,
      diagnostico,
      origem,
      payloadDe,
      alternar,
      definirDiaDaPesagem,
      desligarTudo,
      atualizar,
      testar,
    ],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useLembretes(): Lembretes {
  const valor = useContext(Contexto);
  if (!valor) throw new Error('useLembretes precisa estar dentro de ProvedorDeLembretes');
  return valor;
}
