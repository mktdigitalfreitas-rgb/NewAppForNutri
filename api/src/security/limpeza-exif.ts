/**
 * Limpeza de EXIF das fotos que já estavam guardadas (risco aceito do M5).
 *
 * Desde a Rodada 2 toda foto NOVA entra sem metadado: `savePhoto` passa pelo
 * recorte de `src/security/imagem.ts`. As que entraram ANTES continuam como
 * vieram do celular — e uma foto de celular carrega a coordenada de onde foi
 * tirada. A refeição é tirada em casa. É a localização residencial de
 * pacientes guardada sem finalidade nenhuma, que é exatamente o que a
 * minimização de dados da LGPD não admite.
 *
 * Isto é o motor; `src/scripts/limpar-exif.ts` é a manivela. Separados
 * porque o motor é testável e a manivela fala com o banco de verdade.
 *
 * ## As regras que este código segue, e por quê
 *
 * 1. **Não aplica nada sem pedido explícito.** O padrão é `aplicar: false`:
 *    conta o que faria e não escreve. Isto altera dado em produção; quem
 *    decide é o dono do projeto, não eu nem um agente.
 * 2. **Só reescreve quando o resultado é menor e continua sendo a mesma
 *    imagem** — mesmo tipo pela assinatura, e bytes de pixel preservados (o
 *    recorte é de metadado, não é reencode: nenhum pixel muda).
 * 3. **Não apaga nada.** O pior caso é uma foto ficar como está.
 * 4. **Não escreve nome de arquivo em log nenhum**, pelo mesmo motivo de
 *    sempre: o nome é a chave que abre a imagem.
 */
import type { Db } from '../db/index.js';
import type { PhotoStorage } from '../lib/photos.js';
import { isValidPhotoName } from '../lib/photos.js';
import { contemExif, semMetadados, tipoRealDaImagem } from './imagem.js';

export interface RelatorioDeLimpeza {
  /** Arquivos referenciados no banco. */
  total: number;
  /** Não foi possível ler do armazenamento (já apagado, por exemplo). */
  ausentes: number;
  /** Já estavam limpos. */
  limpos: number;
  /** Tinham metadado a retirar. */
  comMetadado: number;
  /** Reescritos de fato (zero quando `aplicar` é falso). */
  reescritos: number;
  /** Bytes economizados nos reescritos. */
  bytesRemovidos: number;
  /** Falhas ao reescrever. */
  falhas: number;
}

/** Todos os arquivos que o banco conhece, sem repetição. */
export async function arquivosConhecidos(db: Db): Promise<string[]> {
  const linhas = await db.all<{ file: string }>(
    `SELECT file FROM photo_uploads
     UNION
     SELECT photo_file AS file FROM meal_logs WHERE photo_file IS NOT NULL`,
  );
  return linhas.map((linha) => linha.file).filter((file) => isValidPhotoName(file));
}

export async function limparMetadadosDasFotos(
  db: Db,
  storage: PhotoStorage,
  opcoes: { aplicar?: boolean; aoAndar?: (feitos: number, total: number) => void } = {},
): Promise<RelatorioDeLimpeza> {
  const aplicar = opcoes.aplicar ?? false;
  const arquivos = await arquivosConhecidos(db);
  const r: RelatorioDeLimpeza = {
    total: arquivos.length,
    ausentes: 0,
    limpos: 0,
    comMetadado: 0,
    reescritos: 0,
    bytesRemovidos: 0,
    falhas: 0,
  };

  let feitos = 0;
  for (const arquivo of arquivos) {
    feitos += 1;
    opcoes.aoAndar?.(feitos, arquivos.length);

    let original: Buffer | null = null;
    try {
      original = await storage.get(arquivo);
    } catch {
      original = null;
    }
    if (!original) {
      r.ausentes += 1;
      continue;
    }

    const tipo = tipoRealDaImagem(original);
    if (!tipo) {
      // Não é imagem reconhecível: não mexemos. Mexer num arquivo que não
      // sabemos ler é a forma mais fácil de destruir dado de alguém.
      r.falhas += 1;
      continue;
    }

    const limpo = semMetadados(original, tipo);
    const mudou = limpo.byteLength < original.byteLength || contemExif(original) !== contemExif(limpo);
    if (!mudou) {
      r.limpos += 1;
      continue;
    }
    r.comMetadado += 1;

    // Trava de segurança: o resultado tem de continuar sendo a mesma espécie
    // de imagem, e não pode ter crescido.
    if (tipoRealDaImagem(limpo) !== tipo || limpo.byteLength > original.byteLength) {
      r.falhas += 1;
      continue;
    }

    if (!aplicar) continue;

    try {
      await storage.put(arquivo, limpo, tipo);
      r.reescritos += 1;
      r.bytesRemovidos += original.byteLength - limpo.byteLength;
    } catch {
      r.falhas += 1;
    }
  }

  return r;
}
