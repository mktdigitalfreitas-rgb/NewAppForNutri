import { Platform, useColorScheme } from 'react-native';
import type { EstadoDeAderencia } from '@/api/tipos';

/**
 * Cores e medidas.
 *
 * O verde é a cor do app; o resto é escala de cinza. Duas escolhas que não
 * são estéticas:
 *
 *  1. Os quatro estados de aderência têm cor E rótulo. Cor sozinha não serve:
 *     uma em cada doze pessoas com olhos masculinos não distingue verde de
 *     vermelho, e esta é a informação central da tela.
 *  2. `semDado` é CINZA, não vermelho. "Não sei" não é "não fez", e pintar o
 *     dia de vermelho diria ao paciente que ele falhou num dia em que ele
 *     apenas não registrou.
 */

const claro = {
  fundo: '#F7F8F7',
  cartao: '#FFFFFF',
  borda: '#E4E7E4',
  texto: '#14201A',
  textoFraco: '#5C6B63',
  textoApagado: '#8A9890',
  principal: '#1F7A4D',
  principalFraco: '#E8F3EC',
  principalTexto: '#FFFFFF',
  alerta: '#B4451F',
  alertaFraco: '#FBEDE7',
  aviso: '#8A6A12',
  avisoFraco: '#FBF4E2',
  sucesso: '#1F7A4D',
  sucessoFraco: '#E8F3EC',
  neutroFraco: '#EEF0EE',
};

const escuro = {
  fundo: '#10140F',
  cartao: '#191E18',
  borda: '#2A312A',
  texto: '#EAF0EB',
  textoFraco: '#A3B0A7',
  textoApagado: '#76837A',
  principal: '#55BE86',
  principalFraco: '#1A2E22',
  principalTexto: '#06140C',
  alerta: '#F08A62',
  alertaFraco: '#2E1A12',
  aviso: '#E3BE62',
  avisoFraco: '#2B2411',
  sucesso: '#55BE86',
  sucessoFraco: '#16291D',
  neutroFraco: '#20251F',
};

export type Cores = typeof claro;

export function useCores(): Cores {
  return useColorScheme() === 'dark' ? escuro : claro;
}

export const espaco = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const raio = { sm: 8, md: 12, lg: 16, cheio: 999 } as const;

export const fonte = {
  titulo: { fontSize: 26, fontWeight: '700' as const, letterSpacing: -0.4 },
  secao: { fontSize: 19, fontWeight: '700' as const, letterSpacing: -0.2 },
  corpo: { fontSize: 16, fontWeight: '400' as const },
  corpoForte: { fontSize: 16, fontWeight: '600' as const },
  legenda: { fontSize: 13, fontWeight: '400' as const },
  numero: {
    fontSize: 30,
    fontWeight: '700' as const,
    // Alinha os dígitos: sem isso um número que muda a cada segundo "dança".
    fontVariant: ['tabular-nums' as const],
  },
};

export const sombra = Platform.select({
  ios: {
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
  },
  android: { elevation: 2 },
  default: {},
}) as object;

/** Cor, rótulo e explicação de cada estado de aderência. */
export function aparenciaDaAderencia(
  estado: EstadoDeAderencia,
  cores: Cores,
): { cor: string; fundo: string; rotulo: string; explicacao: string } {
  switch (estado) {
    case 'full':
      return {
        cor: cores.sucesso,
        fundo: cores.sucessoFraco,
        rotulo: 'Em dia',
        explicacao: 'Você cumpriu o plano.',
      };
    case 'partial':
      return {
        cor: cores.aviso,
        fundo: cores.avisoFraco,
        rotulo: 'Em parte',
        explicacao: 'Você cumpriu parte do plano.',
      };
    case 'missed':
      return {
        cor: cores.alerta,
        fundo: cores.alertaFraco,
        rotulo: 'Fora do plano',
        explicacao: 'O dia ficou longe do combinado.',
      };
    case 'no_data':
      return {
        cor: cores.textoApagado,
        fundo: cores.neutroFraco,
        rotulo: 'Sem registro',
        // Esta frase é a decisão de produto escrita na tela.
        explicacao: 'Não há registro deste dia — o que não quer dizer que você não cumpriu.',
      };
  }
}

/**
 * A cor que o `Tabs` entrega ao ícone é um `ColorValue`, que nos tipos do
 * React Native inclui número (cor já processada) e nulo. Os ícones só aceitam
 * texto, então normalizamos aqui em vez de espalhar conversões pelas telas.
 */
export function corDeIcone(valor: unknown, padrao: string): string {
  return typeof valor === 'string' ? valor : padrao;
}
