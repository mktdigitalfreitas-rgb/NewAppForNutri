/**
 * Escolher um PDF no aparelho e transformá-lo no que a API pede.
 *
 * `POST /patients/:id/plan-imports` recebe `{ fileName, fileBase64, kind }`.
 * Base64 e não multipart porque é o que a rota valida com zod, e porque o
 * arquivo é guardado no banco do outro lado — não há upload direto para
 * armazenamento nenhum.
 *
 * **De onde vem o base64, e por que de dois jeitos.** No celular, o seletor
 * devolve um caminho de arquivo e quem lê é o `expo-file-system`
 * (`new File(uri).base64()`). Na web, ele devolve o base64 junto, porque lá o
 * "caminho" é um blob do navegador que o sistema de arquivos não enxerga.
 * Tentar o caminho do celular na web devolve string vazia, e o servidor
 * responderia "o arquivo chegou vazio" — erro honesto, causa invisível.
 */
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';

import {
  TETO_DO_ARQUIVO,
  nomeCurto,
  pareceSerPdf,
  semCabecalhoDeDados,
  type PdfEscolhido,
} from './pdf-regras';

export { TETO_DO_ARQUIVO, nomeCurto, pareceSerPdf, semCabecalhoDeDados, type PdfEscolhido };

export async function escolherPdf(): Promise<PdfEscolhido> {
  const escolha = await DocumentPicker.getDocumentAsync({
    type: 'application/pdf',
    copyToCacheDirectory: true,
    multiple: false,
    // Na web é o que traz o conteúdo junto; no celular o campo é ignorado.
    base64: true,
  });
  if (escolha.canceled) return { tipo: 'cancelado' };

  const arquivo = escolha.assets[0];
  if (!arquivo) return { tipo: 'cancelado' };
  if (!pareceSerPdf(arquivo.name, arquivo.mimeType)) return { tipo: 'nao_e_pdf' };
  if (arquivo.size !== undefined && arquivo.size > TETO_DO_ARQUIVO) {
    return { tipo: 'grande', bytes: arquivo.size };
  }

  let base64 = arquivo.base64 ? semCabecalhoDeDados(arquivo.base64) : '';
  if (base64.length === 0) {
    try {
      base64 = await new File(arquivo.uri).base64();
    } catch {
      return { tipo: 'ilegivel' };
    }
  }
  if (base64.length < 16) return { tipo: 'ilegivel' };

  // 4 caracteres de base64 por 3 bytes: o tamanho de verdade, quando o
  // seletor não o informou (acontece na web).
  const bytes = arquivo.size ?? Math.floor((base64.length * 3) / 4);
  if (bytes > TETO_DO_ARQUIVO) return { tipo: 'grande', bytes };

  return { tipo: 'ok', nome: nomeCurto(arquivo.name), base64, bytes };
}
