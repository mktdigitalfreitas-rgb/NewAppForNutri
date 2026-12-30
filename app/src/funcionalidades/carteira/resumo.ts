/**
 * Resumo semanal da carteira: os tipos e os textos de motivo (spec 08).
 *
 * Fica fora da tela para poder ser testado: o que importa aqui é que cada
 * motivo vire uma FRASE em português, com o número de dias quando houver, e
 * nenhum rótulo sobre a pessoa. Nada de "melhor", "pior", posição ou nota —
 * há teste que falha se um texto desses aparecer.
 */
import { plural } from '@/formato';
import { t, type Chave } from '@/i18n';

export type Motivo =
  | 'sem_registro'
  | 'sem_retorno_seu'
  | 'so_emoji'
  | 'aderencia_caiu'
  | 'nunca_registrou';
export type Acao = 'abrir_conversa' | 'abrir_diario' | 'abrir_ficha';

export interface ItemDeAtencao {
  patientId: number;
  name: string;
  reason: Motivo;
  reasonDays?: number;
  action: Acao;
}

export interface Resumo {
  weekStart: string;
  weekEnd: string;
  needsAttention: ItemDeAtencao[];
  doingWell: { patientId: number; name: string }[];
  numbers: {
    activePatients: number;
    patientsWithRecords: number;
    recordsReceived: number;
    responsesGiven: number;
    photoAnalyses: number;
  };
  firstWeek: boolean;
}

export const ACOES: Record<Acao, { rotulo: Chave; destino: (id: number) => string }> = {
  abrir_conversa: {
    rotulo: 'resumoDaCarteira.acaoAbrirConversa',
    destino: (id) => `/paciente/${id}/conversa`,
  },
  abrir_diario: {
    rotulo: 'resumoDaCarteira.acaoAbrirDiario',
    destino: (id) => `/paciente/${id}/diario`,
  },
  abrir_ficha: {
    rotulo: 'resumoDaCarteira.acaoAbrirFicha',
    destino: (id) => `/paciente/${id}`,
  },
};

/** O motivo em palavras. Nunca um número solto, nunca um rótulo sobre a pessoa. */
export function motivoEmPalavras(item: ItemDeAtencao): string {
  switch (item.reason) {
    case 'sem_registro':
      return item.reasonDays === undefined
        ? t('resumoDaCarteira.motivoSemRegistroSemDias')
        : t('resumoDaCarteira.motivoSemRegistro', { dias: plural(item.reasonDays, 'dia') });
    case 'nunca_registrou':
      return t('resumoDaCarteira.motivoNuncaRegistrou');
    case 'sem_retorno_seu':
      return t('resumoDaCarteira.motivoSemRetornoSeu');
    case 'so_emoji':
      return t('resumoDaCarteira.motivoSoEmoji');
    case 'aderencia_caiu':
      return t('resumoDaCarteira.motivoAderenciaCaiu');
  }
}

