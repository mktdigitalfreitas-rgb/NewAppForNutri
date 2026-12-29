import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';

/**
 * Caixa-preta: guarda o último erro fatal para contá-lo na abertura seguinte.
 *
 * Por que isto existe, e por que a barreira de erro não bastou: uma barreira
 * de React só pega erro que acontece DESENHANDO a tela. Erro dentro de função
 * assíncrona ou de resposta a um toque passa direto por ela, chega ao
 * tratador global do React Native e, na versão de release, derruba o
 * aplicativo em silêncio — foi o que aconteceu ao abrir o Perfil. Da tela
 * não dá para mostrar nada: o processo morre.
 *
 * Então grava-se o erro em disco ANTES de morrer, e a abertura seguinte o
 * mostra. A gravação é síncrona de propósito: `File` do expo-file-system é
 * classe nativa, e `write` termina antes de o processo cair. Uma gravação
 * assíncrona não chegaria a acontecer: por isso `writeSync`, não `write`.
 *
 * O arquivo é um só e é sobrescrito: interessa a última falha, não um
 * histórico. Nunca contém dado de paciente — só a mensagem e a pilha do erro.
 */
const ARQUIVO = 'ultima-falha.json';
const PASTA = 'nutriapp';
const CHAVE_WEB = 'nutriapp.ultima-falha';

export type FalhaRegistrada = { mensagem: string; pilha: string; quando: string };

function arquivo(): File {
  return new File(Paths.document, PASTA, ARQUIVO);
}

/** Grava a falha. Síncrona: corre contra a morte do processo. */
export function registrarFalha(erro: unknown): void {
  try {
    const e = erro as Error;
    const falha: FalhaRegistrada = {
      mensagem: (e?.message || String(erro)).slice(0, 600),
      pilha: (e?.stack || '').split('\n').slice(0, 12).join('\n').slice(0, 2000),
      quando: new Date().toISOString(),
    };
    const texto = JSON.stringify(falha);
    if (Platform.OS === 'web') {
      globalThis.localStorage?.setItem(CHAVE_WEB, texto);
      return;
    }
    const diretorio = new Directory(Paths.document, PASTA);
    if (!diretorio.exists) diretorio.create({ intermediates: true, idempotent: true });
    const alvo = arquivo();
    if (!alvo.exists) alvo.create({ intermediates: true, overwrite: true });
    alvo.writeSync(texto);
  } catch {
    // Se nem registrar deu, não há mais nada a fazer aqui.
  }
}

export function lerUltimaFalha(): FalhaRegistrada | null {
  try {
    if (Platform.OS === 'web') {
      const cru = globalThis.localStorage?.getItem(CHAVE_WEB);
      return cru ? (JSON.parse(cru) as FalhaRegistrada) : null;
    }
    const alvo = arquivo();
    if (!alvo.exists) return null;
    return JSON.parse(alvo.textSync()) as FalhaRegistrada;
  } catch {
    return null;
  }
}

export function limparUltimaFalha(): void {
  try {
    if (Platform.OS === 'web') {
      globalThis.localStorage?.removeItem(CHAVE_WEB);
      return;
    }
    const alvo = arquivo();
    if (alvo.exists) alvo.delete();
  } catch {
    // Já não está acessível: o alvo era sumir.
  }
}

type TratadorGlobal = (erro: unknown, fatal?: boolean) => void;
type ComErrorUtils = {
  ErrorUtils?: {
    getGlobalHandler?: () => TratadorGlobal;
    setGlobalHandler?: (t: TratadorGlobal) => void;
  };
};

/**
 * Liga a caixa-preta ao tratador global do React Native.
 *
 * Mantém o tratador original na frente: o objetivo aqui é REGISTRAR, não
 * mudar o que o app faz depois do erro. Engolir a falha deixaria o app vivo
 * num estado que ninguém testou, o que é pior do que fechar.
 */
export function instalarCapturaDeFalhas(): void {
  const utilitarios = (globalThis as ComErrorUtils).ErrorUtils;
  if (!utilitarios?.setGlobalHandler) return;
  const anterior = utilitarios.getGlobalHandler?.();
  utilitarios.setGlobalHandler((erro, fatal) => {
    registrarFalha(erro);
    anterior?.(erro, fatal);
  });
}
