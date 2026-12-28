import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';

/**
 * Armazenamento local de dado de aplicação (não de credencial).
 *
 * Por que não `expo-secure-store`: ele existe para a credencial — e o token
 * continua lá (`src/estado/sessao.tsx`). Mas o Keystore do Android tem limite
 * prático de poucos KB por valor, e o que guardamos aqui é o plano alimentar
 * inteiro e a fila de envios pendentes. Guardar JSON grande no cofre falha em
 * silêncio no aparelho de alguém, o que é o pior defeito possível numa função
 * cujo propósito é justamente não sumir.
 *
 * Por que não `@react-native-async-storage/async-storage`: é dependência nova
 * e `expo-file-system` já está instalado e faz o mesmo para a quantidade de
 * dados deste app (uma dezena de chaves pequenas).
 *
 * Onde fica: `Paths.document/nutriapp/<chave>.json`, dentro do sandbox do
 * app — isolado de outros apps pelo sistema, apagado quando o app é
 * desinstalado. Na web cai em `localStorage`, que é por origem.
 *
 * ATENÇÃO (LGPD): o que entra aqui é dado de saúde em repouso. Toda chave
 * gravada por uma funcionalidade tem de ser apagada no logout — é para isso
 * que existe `limparTudoDoAparelho()`, chamada por `sair()` na sessão.
 */

const PASTA = 'nutriapp';
const PREFIXO_WEB = 'nutriapp.guardado.';

/** Nome de arquivo seguro: a chave nunca vira caminho. */
function arquivoDe(chave: string): File {
  const limpa = chave.replace(/[^a-zA-Z0-9._-]/g, '_');
  return new File(Paths.document, PASTA, `${limpa}.json`);
}

function pasta(): Directory {
  return new Directory(Paths.document, PASTA);
}

export async function lerGuardado<T>(chave: string): Promise<T | null> {
  try {
    if (Platform.OS === 'web') {
      const cru = globalThis.localStorage?.getItem(PREFIXO_WEB + chave);
      return cru ? (JSON.parse(cru) as T) : null;
    }
    const arquivo = arquivoDe(chave);
    if (!arquivo.exists) return null;
    return JSON.parse(await arquivo.text()) as T;
  } catch {
    // Arquivo corrompido ou armazenamento bloqueado: para quem está olhando a
    // tela, é o mesmo que não ter cache. Nunca derruba a tela.
    return null;
  }
}

export async function gravarGuardado(chave: string, valor: unknown): Promise<void> {
  try {
    const texto = JSON.stringify(valor);
    if (Platform.OS === 'web') {
      globalThis.localStorage?.setItem(PREFIXO_WEB + chave, texto);
      return;
    }
    const diretorio = pasta();
    if (!diretorio.exists) diretorio.create({ intermediates: true, idempotent: true });
    const arquivo = arquivoDe(chave);
    if (!arquivo.exists) arquivo.create({ intermediates: true, overwrite: true });
    await arquivo.write(texto);
  } catch {
    // Disco cheio ou permissão negada. O app segue funcionando online.
  }
}

export async function apagarGuardado(chave: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      globalThis.localStorage?.removeItem(PREFIXO_WEB + chave);
      return;
    }
    const arquivo = arquivoDe(chave);
    if (arquivo.exists) arquivo.delete();
  } catch {
    // Nada a fazer: o alvo era sumir, e ele já não está acessível.
  }
}

/**
 * Apaga TUDO que o app guardou no aparelho.
 *
 * Chamada no logout e na exclusão de conta. É a garantia das specs 01 e 02:
 * o aparelho emprestado não guarda o plano alimentar de quem saiu.
 */
export async function limparTudoDoAparelho(): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      const armazenamento = globalThis.localStorage;
      if (!armazenamento) return;
      const chaves: string[] = [];
      for (let i = 0; i < armazenamento.length; i += 1) {
        const nome = armazenamento.key(i);
        if (nome?.startsWith(PREFIXO_WEB)) chaves.push(nome);
      }
      chaves.forEach((nome) => armazenamento.removeItem(nome));
      return;
    }
    const diretorio = pasta();
    if (diretorio.exists) diretorio.delete();
  } catch {
    // Ver acima.
  }
}
