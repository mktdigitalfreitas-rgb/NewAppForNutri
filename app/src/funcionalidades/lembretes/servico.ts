import * as Notifications from 'expo-notifications';
// Importado nominalmente: o `export *` do pacote esconde o enum do
// `import/namespace` do eslint, e `Notifications.AndroidImportance` é
// acusado como ausente mesmo existindo em tempo de execução.
import { AndroidImportance } from 'expo-notifications';
import { Linking, Platform } from 'react-native';
import { apagarGuardado, gravarGuardado, lerGuardado } from '@/estado/guardado';
import { t } from '@/i18n';
import {
  PREFERENCIAS_PADRAO,
  planejarAgendamentos,
  type Agendamento,
  type PayloadDeLembretes,
  type PreferenciasDeLembrete,
} from './agenda';

/**
 * A conversa com o sistema operacional: permissão, agendar, cancelar, testar.
 *
 * Documentação consultada: `expo-notifications` 58.1.11, instalado em
 * `app/package.json` (`SchedulableTriggerInputTypes.DAILY` e `.WEEKLY`,
 * `scheduleNotificationAsync`, `cancelAllScheduledNotificationsAsync`,
 * `getPermissionsAsync` / `requestPermissionsAsync`). As assinaturas foram
 * lidas em `node_modules/expo-notifications/build/*.d.ts` desta versão, e não
 * de memória — a API muda a cada SDK, e a spec 01 avisa exatamente sobre isso.
 *
 * Duas coisas valem o comentário:
 *
 *  1. **Reagendar é cancelar tudo e recriar.** É o que impede a duplicata que
 *     a spec cita como defeito conhecido de concorrente. Como `planejar…` é
 *     determinístico, recriar é barato e sempre converge para o estado certo.
 *  2. **Nada de número no texto.** Os textos vêm do catálogo de i18n e são
 *     varridos por `scripts/verifica-textos-de-lembrete.mjs` dentro do
 *     `npm run check`: notificação aparece na tela de bloqueio, onde outras
 *     pessoas veem.
 */

const CHAVE_PREFERENCIAS = 'lembretes.preferencias';
const CHAVE_PAYLOAD = 'lembretes.ultimoPayload';
const CHAVE_AGENDADO_EM = 'lembretes.agendadoEm';

const CANAL_ANDROID = 'lembretes';

export type EstadoDaPermissao = 'concedida' | 'negada' | 'nao_perguntada' | 'indisponivel';

export interface Diagnostico {
  permissao: EstadoDaPermissao;
  /** `false` quando o sistema não deixa nem perguntar de novo. */
  podePerguntarDeNovo: boolean;
  /** Quantas notificações o sistema diz ter agendadas para este app. */
  agendadasNoSistema: number;
  /** Instante do último reagendamento bem-sucedido (ISO) ou `null`. */
  agendadoEm: string | null;
  /** Instante em que o payload em cache foi baixado da API (ISO) ou `null`. */
  payloadDe: string | null;
}

/** Na web o agendamento local do `expo-notifications` não existe. */
const SUPORTADO = Platform.OS === 'ios' || Platform.OS === 'android';

/**
 * Com o app aberto, o lembrete ainda aparece. Sem isto o aviso das 12:00 é
 * engolido justamente quando a pessoa está no app — e ela conclui que o
 * lembrete não funciona.
 */
if (SUPORTADO) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export function lembretesSuportados(): boolean {
  return SUPORTADO;
}

// ---------------------------------------------------------------------------
// Preferências e cache, no aparelho

export async function lerPreferencias(): Promise<PreferenciasDeLembrete> {
  const guardado = await lerGuardado<Partial<PreferenciasDeLembrete>>(CHAVE_PREFERENCIAS);
  return { ...PREFERENCIAS_PADRAO, ...(guardado ?? {}) };
}

export async function gravarPreferencias(valor: PreferenciasDeLembrete): Promise<void> {
  await gravarGuardado(CHAVE_PREFERENCIAS, valor);
}

interface PayloadGuardado {
  baixadoEm: string;
  payload: PayloadDeLembretes;
}

export async function guardarPayload(payload: PayloadDeLembretes): Promise<void> {
  await gravarGuardado(CHAVE_PAYLOAD, {
    baixadoEm: new Date().toISOString(),
    payload,
  } satisfies PayloadGuardado);
}

export async function lerPayloadGuardado(): Promise<PayloadGuardado | null> {
  return lerGuardado<PayloadGuardado>(CHAVE_PAYLOAD);
}

// ---------------------------------------------------------------------------
// Permissão

export async function consultarPermissao(): Promise<{
  estado: EstadoDaPermissao;
  podePerguntarDeNovo: boolean;
}> {
  if (!SUPORTADO) return { estado: 'indisponivel', podePerguntarDeNovo: false };
  try {
    const resposta = await Notifications.getPermissionsAsync();
    if (resposta.granted) return { estado: 'concedida', podePerguntarDeNovo: false };
    if (resposta.status === 'undetermined') {
      return { estado: 'nao_perguntada', podePerguntarDeNovo: true };
    }
    return { estado: 'negada', podePerguntarDeNovo: resposta.canAskAgain };
  } catch {
    return { estado: 'indisponivel', podePerguntarDeNovo: false };
  }
}

/**
 * Pede a permissão. Chamada SÓ quando a pessoa liga um lembrete — nunca na
 * primeira abertura do app, que é a regra da spec.
 */
export async function pedirPermissao(): Promise<EstadoDaPermissao> {
  if (!SUPORTADO) return 'indisponivel';
  try {
    const atual = await Notifications.getPermissionsAsync();
    if (atual.granted) return 'concedida';
    if (!atual.canAskAgain && atual.status !== 'undetermined') return 'negada';
    const resposta = await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowBadge: true, allowSound: true },
    });
    return resposta.granted ? 'concedida' : 'negada';
  } catch {
    return 'indisponivel';
  }
}

/** Abre as configurações do sistema para este app. */
export async function abrirConfiguracoesDoSistema(): Promise<void> {
  try {
    await Linking.openSettings();
  } catch {
    // Alguns fabricantes não expõem a tela. Nada a fazer além de não quebrar.
  }
}

// ---------------------------------------------------------------------------
// Agendamento

async function garantirCanalAndroid(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(CANAL_ANDROID, {
      name: t('lembretes.canal'),
      importance: AndroidImportance.DEFAULT,
      sound: 'default',
    });
  } catch {
    // Sem canal, o Android usa o padrão. Não é motivo para falhar.
  }
}

function gatilho(agendamento: Agendamento): Notifications.NotificationTriggerInput {
  if (agendamento.diaDaSemana === null) {
    return {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: agendamento.hora,
      minute: agendamento.minuto,
      channelId: CANAL_ANDROID,
    };
  }
  return {
    type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
    // O banco usa 0 = domingo; o expo-notifications usa 1 = domingo.
    weekday: agendamento.diaDaSemana + 1,
    hour: agendamento.hora,
    minute: agendamento.minuto,
    channelId: CANAL_ANDROID,
  };
}

export async function cancelarTudo(): Promise<void> {
  if (!SUPORTADO) return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // idem
  }
}

export interface ResultadoDoReagendamento {
  agendados: Agendamento[];
  permissao: EstadoDaPermissao;
  /** De onde veio a lista de refeições. */
  origem: 'rede' | 'cache' | 'nenhuma';
  payloadDe: string | null;
}

/**
 * Cancela tudo e reagenda a partir do payload informado.
 *
 * Sem permissão concedida NÃO agenda nada e devolve a lista vazia: mostrar
 * lembretes "ativos" que o sistema vai engolir é a mentira exata que a spec
 * manda evitar.
 */
export async function reagendar(
  payload: PayloadDeLembretes | null,
  preferencias: PreferenciasDeLembrete,
  origem: ResultadoDoReagendamento['origem'],
  payloadDe: string | null,
): Promise<ResultadoDoReagendamento> {
  const planejados = planejarAgendamentos(payload, preferencias);
  const { estado } = await consultarPermissao();

  if (!SUPORTADO || estado !== 'concedida') {
    await cancelarTudo();
    return { agendados: [], permissao: estado, origem, payloadDe };
  }

  await garantirCanalAndroid();
  await cancelarTudo();

  const confirmados: Agendamento[] = [];
  for (const agendamento of planejados) {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: agendamento.titulo,
          body: agendamento.corpo,
          data: { tipo: agendamento.tipo, chave: agendamento.chave },
        },
        trigger: gatilho(agendamento),
      });
      confirmados.push(agendamento);
    } catch {
      // Um horário recusado pelo sistema não pode derrubar os outros.
    }
  }

  await gravarGuardado(CHAVE_AGENDADO_EM, new Date().toISOString());
  return { agendados: confirmados, permissao: estado, origem, payloadDe };
}

/** "Testar notificação agora": chega em ~5 s. */
export async function dispararTeste(): Promise<boolean> {
  if (!SUPORTADO) return false;
  const { estado } = await consultarPermissao();
  if (estado !== 'concedida') return false;
  try {
    await garantirCanalAndroid();
    await Notifications.scheduleNotificationAsync({
      content: {
        title: t('lembretes.notificacao.testeTitulo'),
        body: t('lembretes.notificacao.testeCorpo'),
        data: { tipo: 'teste' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 5,
        repeats: false,
        channelId: CANAL_ANDROID,
      },
    });
    return true;
  } catch {
    return false;
  }
}

export async function diagnosticar(): Promise<Diagnostico> {
  const { estado, podePerguntarDeNovo } = await consultarPermissao();
  let agendadasNoSistema = 0;
  if (SUPORTADO) {
    try {
      agendadasNoSistema = (await Notifications.getAllScheduledNotificationsAsync()).length;
    } catch {
      agendadasNoSistema = 0;
    }
  }
  const agendadoEm = await lerGuardado<string>(CHAVE_AGENDADO_EM);
  const guardado = await lerPayloadGuardado();
  return {
    permissao: estado,
    podePerguntarDeNovo,
    agendadasNoSistema,
    agendadoEm: agendadoEm ?? null,
    payloadDe: guardado?.baixadoEm ?? null,
  };
}

/** Logout e exclusão de conta: nenhum lembrete do dono anterior sobrevive. */
export async function limparLembretes(): Promise<void> {
  await cancelarTudo();
  await Promise.all([
    apagarGuardado(CHAVE_PREFERENCIAS),
    apagarGuardado(CHAVE_PAYLOAD),
    apagarGuardado(CHAVE_AGENDADO_EM),
  ]);
}
