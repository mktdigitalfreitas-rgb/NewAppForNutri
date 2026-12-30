/**
 * A leitura, no aparelho, dos dados que `versao.ts` transforma em frase.
 *
 * Documentação consultada: `expo-updates` 58.0.25 instalado em
 * `app/node_modules/expo-updates` — os campos foram lidos em
 * `build/Updates.d.ts` desta versão, e não de memória:
 *   - `Updates.isEnabled: boolean`
 *   - `Updates.isEmbeddedLaunch: boolean` (o pacote que veio no APK)
 *   - `Updates.updateId: string | null` (UUID, já em minúsculas)
 *   - `Updates.createdAt: Date | null` (quando a atualização foi publicada)
 *   - `Updates.runtimeVersion: string | null`
 *
 * No NAVEGADOR o pacote carrega um substituto (`ExpoUpdates.web.js`) que
 * responde `isEnabled: true` com `updateId` e `commitTime` vazios — ou seja,
 * acreditar nele faria a bancada de teste web anunciar "atualização recebida"
 * sem atualização nenhuma. Por isso a web é desligada aqui na porta, antes de
 * qualquer leitura, e sobra só a versão do `app.json`. O `try/catch` é o
 * segundo cinto: um módulo nativo ausente (Expo Go, build antiga) não pode
 * derrubar a tela de Perfil — perder o rodapé é aceitável, perder o Perfil
 * não.
 */
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { Platform } from 'react-native';
import type { DadosDaVersao } from './versao';

/** A versão declarada no `app.json` ("1.0.0"), embutida no pacote. */
function versaoDoApp(): string | null {
  try {
    return Constants.expoConfig?.version ?? null;
  } catch {
    return null;
  }
}

export function lerVersaoInstalada(): DadosDaVersao {
  const versao = versaoDoApp();

  if (Platform.OS === 'web') return { versaoDoApp: versao, atualizacoesAtivas: false };

  try {
    if (!Updates.isEnabled) return { versaoDoApp: versao, atualizacoesAtivas: false };
    return {
      versaoDoApp: versao,
      atualizacoesAtivas: true,
      pacoteDaInstalacao: Updates.isEmbeddedLaunch,
      publicadaEm: Updates.createdAt,
      identificador: Updates.updateId,
    };
  } catch {
    return { versaoDoApp: versao, atualizacoesAtivas: false };
  }
}
