import { t } from '@/i18n';

/**
 * O CÁLCULO dos lembretes — sem `expo-notifications`, sem rede, sem React.
 *
 * Separado de propósito do serviço que fala com o sistema operacional: assim
 * a regra ("uma notificação por refeição com horário, respeitando o dia da
 * semana") é uma função pura, que dá para ler, conferir e testar sem
 * aparelho. O serviço só traduz esta lista para chamadas do sistema.
 *
 * Spec: `docs/agentes/specs/01-lembretes-locais-confiaveis.md`.
 */

export type TipoDeLembrete = 'meals' | 'water' | 'weight';

export interface RefeicaoComHorario {
  id: number;
  name: string;
  /** "HH:MM" ou "HH:MM:SS". */
  time: string | null;
  /** 0 = domingo … 6 = sábado. `null` = todo dia. */
  weekday?: number | null;
}

export interface PayloadDeLembretes {
  meals: RefeicaoComHorario[];
}

export interface PreferenciasDeLembrete {
  meals: boolean;
  water: boolean;
  weight: boolean;
  /** 0 = domingo … 6 = sábado. */
  weightWeekday: number;
}

/**
 * Padrão da spec: refeições LIGADO, água e pesagem desligados. Lembrete é o
 * canal mais fácil de virar cobrança; só o essencial vem ligado.
 */
export const PREFERENCIAS_PADRAO: PreferenciasDeLembrete = {
  meals: true,
  water: false,
  weight: false,
  weightWeekday: 1,
};

/** Horários da água. Fixos nesta versão; personalizar fica para depois. */
export const HORARIOS_DE_AGUA = [9, 12, 15, 18] as const;

/** Hora do lembrete semanal de pesagem. */
export const HORA_DA_PESAGEM = 8;

export interface Agendamento {
  /**
   * Identidade estável do lembrete. Não é o id do sistema: serve para
   * comparar o que DEVE existir com o que já existe e detectar duplicata.
   */
  chave: string;
  tipo: TipoDeLembrete;
  titulo: string;
  corpo: string;
  hora: number;
  minuto: number;
  /** `null` = todo dia. 0 = domingo … 6 = sábado. */
  diaDaSemana: number | null;
}

/** "07:30" ou "07:30:00" → { hora: 7, minuto: 30 }. Inválido → `null`. */
export function lerHorario(texto: string | null): { hora: number; minuto: number } | null {
  if (!texto) return null;
  const partes = /^(\d{1,2}):(\d{2})/.exec(texto.trim());
  if (!partes) return null;
  const hora = Number(partes[1]);
  const minuto = Number(partes[2]);
  if (!Number.isInteger(hora) || !Number.isInteger(minuto)) return null;
  if (hora < 0 || hora > 23 || minuto < 0 || minuto > 59) return null;
  return { hora, minuto };
}

/**
 * A lista completa do que deve estar agendado agora.
 *
 * Determinística: as mesmas entradas produzem sempre a mesma lista, na mesma
 * ordem. É o que permite reagendar a cada abertura do app sem duplicar nada —
 * o serviço cancela tudo e recria exatamente esta lista.
 */
export function planejarAgendamentos(
  payload: PayloadDeLembretes | null,
  preferencias: PreferenciasDeLembrete,
): Agendamento[] {
  const lista: Agendamento[] = [];

  if (preferencias.meals && payload) {
    for (const refeicao of payload.meals) {
      const horario = lerHorario(refeicao.time);
      // Refeição sem horário não gera lembrete (regra da spec).
      if (!horario) continue;
      const diaDaSemana =
        refeicao.weekday === null || refeicao.weekday === undefined ? null : refeicao.weekday;
      lista.push({
        chave: `refeicao:${refeicao.id}`,
        tipo: 'meals',
        titulo: t('lembretes.notificacao.refeicaoTitulo', { refeicao: refeicao.name }),
        corpo: t('lembretes.notificacao.refeicaoCorpo'),
        hora: horario.hora,
        minuto: horario.minuto,
        diaDaSemana,
      });
    }
  }

  if (preferencias.water) {
    for (const hora of HORARIOS_DE_AGUA) {
      lista.push({
        chave: `agua:${hora}`,
        tipo: 'water',
        titulo: t('lembretes.notificacao.aguaTitulo'),
        corpo: t('lembretes.notificacao.aguaCorpo'),
        hora,
        minuto: 0,
        diaDaSemana: null,
      });
    }
  }

  if (preferencias.weight) {
    lista.push({
      chave: `pesagem:${preferencias.weightWeekday}`,
      tipo: 'weight',
      titulo: t('lembretes.notificacao.pesagemTitulo'),
      corpo: t('lembretes.notificacao.pesagemCorpo'),
      hora: HORA_DA_PESAGEM,
      minuto: 0,
      diaDaSemana: preferencias.weightWeekday,
    });
  }

  return lista;
}

/** "07:05". Para mostrar na lista de "Meus lembretes". */
export function horarioLegivel(agendamento: Agendamento): string {
  const hh = String(agendamento.hora).padStart(2, '0');
  const mm = String(agendamento.minuto).padStart(2, '0');
  return `${hh}:${mm}`;
}
