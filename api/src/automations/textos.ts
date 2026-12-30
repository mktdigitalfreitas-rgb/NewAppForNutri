/**
 * O que as automações escrevem para a paciente.
 *
 * Três regras, e nenhuma delas é estética:
 *
 * 1. **Nunca caloria, nunca peso.** Nem na mensagem do app, nem — quando o
 *    envio por push existir — na tela de bloqueio, onde outras pessoas leem.
 *    Para quem tem histórico de transtorno alimentar, um número que aparece
 *    sozinho na tela do celular é um gatilho; e para todo mundo é dado de
 *    saúde exposto a quem estiver por perto.
 * 2. **Nenhuma cobrança.** "Você não registrou", "está atrasada", "faltam X"
 *    estão proibidos. Uma mensagem automática que cobra chega no pior dia da
 *    pessoa e faz ela desinstalar o app em vez de voltar.
 * 3. **Sempre dá para saber que é automático.** Vão como `sender_role =
 *    'system'`, com `automatic = 1`, e a tela mostra isso. Fingir que a
 *    nutricionista escreveu seria mentir sobre uma relação clínica.
 *
 * O script `scripts/verifica-automacoes.mjs` reprova o `npm run check` se
 * algum texto daqui quebrar a regra 1 ou a 2.
 */

/** Dias com registro na semana, em palavras — sem transformar a semana numa nota. */
export function semanaEmPalavras(diasComRegistro: number): string {
  if (diasComRegistro >= 6) return 'você registrou em quase todos os dias';
  if (diasComRegistro >= 4) return 'você registrou na maior parte dos dias';
  if (diasComRegistro >= 2) return 'você registrou em alguns dias';
  if (diasComRegistro === 1) return 'você registrou em um dia';
  return 'esta semana ficou sem registro';
}

export const TEXTOS = {
  /** O plano mudou. Dita o que fazer agora, não o que mudou: o detalhe está na tela. */
  planoAtualizado: () =>
    'Seu plano alimentar foi atualizado pela sua nutricionista. ' +
    'Dê uma olhada na aba Plano quando puder — os horários dos seus lembretes ' +
    'já acompanham a mudança.',

  /** Fim de semana: o que aconteceu, em palavras, e um convite. */
  resumoSemanal: (diasComRegistro: number) =>
    `Resumo da sua semana: ${semanaEmPalavras(diasComRegistro)}. ` +
    'Obrigado por continuar por aqui — cada registro ajuda sua nutricionista a ' +
    'ajustar o plano ao seu dia real.',

  /**
   * Aniversário.
   *
   * Três coisas que o texto NÃO faz, e que não são escrúpulo de redator:
   *
   *  - não fala de peso, de meta nem de dieta. É o aniversário da pessoa,
   *    não uma oportunidade de cobrar adesão;
   *  - não libera nada ("hoje pode!"), porque quem decide o que a pessoa
   *    come é ela e a nutricionista dela, não um texto automático;
   *  - não cita o nome na notificação (ver `src/automations/index.ts`): a
   *    tela de bloqueio é lida por quem passa perto do celular.
   */
  feliz_aniversario: (primeiroNome: string | null) =>
    `${primeiroNome ? `Feliz aniversário, ${primeiroNome}!` : 'Feliz aniversário!'} ` +
    'Que o seu dia seja do jeito que você gosta. Estamos por aqui quando precisar.',

  /** Sumiu há dias. Porta aberta, nunca cobrança. */
  voltandoAoApp: () =>
    'Que bom te ver por aqui de novo quando você puder. ' +
    'Não precisa colocar os dias que passaram em dia: registre a próxima ' +
    'refeição e seguimos daí.',
} as const;
