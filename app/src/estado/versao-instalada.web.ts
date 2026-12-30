/**
 * A mesma leitura, no NAVEGADOR — onde não existe atualização pelo ar.
 *
 * Este arquivo existe para que o pacote `expo-updates` sequer entre no pacote
 * da web: lá ele carrega um substituto que responde "ligado" sem ter nada
 * para responder, e a bancada de teste (que é web) é coisa demais para
 * arriscar por um rodapé. Metro escolhe `.web.ts` automaticamente.
 *
 * Resultado na tela: só "Versão 1.0.0", sem linha de origem.
 */
import Constants from 'expo-constants';
import type { DadosDaVersao } from './versao';

export function lerVersaoInstalada(): DadosDaVersao {
  try {
    return { versaoDoApp: Constants.expoConfig?.version ?? null, atualizacoesAtivas: false };
  } catch {
    return { atualizacoesAtivas: false };
  }
}
