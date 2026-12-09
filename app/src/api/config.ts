import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Onde está a API.
 *
 * O app NÃO tem segredo nenhum — só este endereço. A chave da Anthropic, a
 * senha do banco e a chave de serviço do Supabase ficam no servidor, no
 * arquivo `.env`, fora do git. Se a chave da IA estivesse aqui, qualquer
 * pessoa a extrairia do pacote instalado e gastaria na conta do nutricionista:
 * um aplicativo publicado é código que está na mão de estranhos.
 *
 * Em desenvolvimento, `localhost` não serve para todos os destinos:
 *
 *   navegador    localhost funciona
 *   emulador     Android precisa de 10.0.2.2
 *   celular      precisa do IP da máquina na rede, e o Expo nos conta qual é
 */
function descobrirApiUrl(): string {
  /**
   * `EXPO_PUBLIC_API_URL` vem primeiro porque é o que a hospedagem define.
   * O prefixo `EXPO_PUBLIC_` não é decoração: ele diz ao empacotador que o
   * valor PODE ir para dentro do pacote, que é código na mão de estranhos.
   * É por isso que só o endereço mora aqui — e nenhuma chave.
   *
   * A variável é lida na construção, não em tempo de execução: trocá-la no
   * painel exige publicar de novo.
   */
  const doAmbiente = process.env.EXPO_PUBLIC_API_URL;
  const configurada =
    doAmbiente ?? (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl;
  const base = configurada ?? 'http://localhost:3333';

  // Em produção o endereço vem do app.json e é usado como está.
  if (!__DEV__) return base;

  const porta = base.split(':').pop() ?? '3333';

  if (Platform.OS === 'web') return base;

  // O Expo expõe o endereço da máquina que está servindo o pacote. Num
  // celular de verdade é o único jeito de alcançar a API da sua máquina.
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  if (host && host !== 'localhost' && host !== '127.0.0.1') {
    return `http://${host}:${porta}`;
  }

  if (Platform.OS === 'android') return `http://10.0.2.2:${porta}`;
  return base;
}

export const API_URL = descobrirApiUrl();

/** Versão do termo aceita pelo app. Precisa casar com a da API. */
export const VERSAO_DO_TERMO = '2026-01';
