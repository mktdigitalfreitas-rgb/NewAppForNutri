import { Buffer } from 'node:buffer';
import { createHash, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import { semMetadados, tipoRealDaImagem } from '../security/imagem.js';
import { badRequest } from './errors.js';

/**
 * Formatos aceitos, e a extensão de cada um.
 *
 * O `as const` não é enfeite: sem ele o tipo das chaves seria `string`, e
 * `isAcceptedMediaType` deixaria de estreitar nada — o compilador aceitaria
 * qualquer texto como tipo de imagem válido.
 */
const EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
} as const;

export type AcceptedMediaType = keyof typeof EXTENSIONS;

export function isAcceptedMediaType(value: string): value is AcceptedMediaType {
  return value in EXTENSIONS;
}

/**
 * Onde as fotos das refeições ficam guardadas.
 *
 * As fotos são privadas e NUNCA têm URL pública (PRD seção 4). Seja qual for
 * o destino, elas só saem por `GET /photos/:arquivo`, que confere quem está
 * pedindo. Por isso o bucket do Supabase é privado e a API lê de lá com a
 * chave de serviço — o app nunca fala com o Storage.
 */
export interface PhotoStorage {
  readonly kind: 'supabase' | 'disco' | 'memoria';
  put(file: string, body: Buffer, mediaType: AcceptedMediaType): Promise<void>;
  get(file: string): Promise<Buffer | null>;
  remove(file: string): Promise<void>;
}

/** Nome de arquivo aceito. Nunca usamos o nome enviado pelo cliente. */
export function isValidPhotoName(file: string): boolean {
  return /^[A-Za-z0-9_-]+\.(jpg|png|webp|gif)$/.test(file);
}

export function contentTypeOf(file: string): string {
  const extension = path.extname(file).slice(1);
  const found = Object.entries(EXTENSIONS).find(([, value]) => value === extension);
  return found?.[0] ?? 'application/octet-stream';
}

// ---------------------------------------------------------------------------
// Destinos

interface SupabaseBucket {
  upload(
    file: string,
    body: Buffer,
    options: { contentType: string; upsert: boolean },
  ): Promise<{ error: { message: string } | null }>;
  /**
   * O que volta tem `arrayBuffer()`. É `Blob` no Node e um objeto compatível
   * no runtime da função — o tipo pede só o que a leitura usa.
   */
  download(
    file: string,
  ): Promise<{ data: { arrayBuffer(): Promise<ArrayBuffer> } | null; error: { message: string } | null }>;
  remove(files: string[]): Promise<unknown>;
}

/**
 * O destino do Supabase Storage, dado um jeito de chegar ao balde.
 *
 * Separado de `createSupabaseStorage` para que o TESTE possa entrar por aqui
 * com um duble. Sem isso, este ramo — o único que roda em produção — não
 * tinha teste nenhum: em desenvolvimento o destino é o disco, e foi assim que
 * `GET /photos/:arquivo` chegou à produção respondendo 500 justamente quando
 * a foto EXISTIA no balde.
 *
 * O que quebrava: `Buffer` **não é global** no runtime da função (Deno expõe
 * `process`, mas não `Buffer`), e este arquivo o usava como se fosse. O 404 e
 * o 403 nunca chegavam nessa linha; o caminho feliz chegava, e morria nela.
 * Agora o `Buffer` vem de `node:buffer` no topo do arquivo, e o teste
 * `fotos-no-storage.test.ts` roda esta função COM `globalThis.Buffer`
 * apagado, que é a condição do runtime de lá.
 */
export function supabaseStorageDoBalde(bucketApi: () => Promise<SupabaseBucket>): PhotoStorage {
  return {
    kind: 'supabase',
    async put(file, body, mediaType) {
      const { error } = await (await bucketApi()).upload(file, body, {
        contentType: mediaType,
        upsert: false,
      });
      if (error) throw new Error(`Falha ao guardar a foto no Storage: ${error.message}`);
    },
    async get(file) {
      const { data, error } = await (await bucketApi()).download(file);
      if (error || !data) return null;
      // Dois passos de propósito: `arrayBuffer()` devolve um ArrayBuffer, e o
      // `Uint8Array` no meio é o que funciona igual nos dois runtimes.
      return Buffer.from(new Uint8Array(await data.arrayBuffer()));
    },
    async remove(file) {
      await (await bucketApi()).remove([file]);
    },
  };
}

/** Produção: bucket privado do Supabase Storage. */
export function createSupabaseStorage(
  url = config.supabaseUrl,
  serviceKey = config.supabaseServiceKey,
  bucket = config.storageBucket,
): PhotoStorage {
  let clientPromise: Promise<{ storage: { from: (b: string) => SupabaseBucket } }> | null = null;
  return supabaseStorageDoBalde(async () => {
    clientPromise ??= import('@supabase/supabase-js').then(({ createClient }) =>
      createClient(url, serviceKey, { auth: { persistSession: false } }),
    ) as never;
    return (await clientPromise).storage.from(bucket);
  });
}

/** Sem Supabase configurado: grava em disco, ao lado da API. */
export function createDiskStorage(directory = config.uploadsDir): PhotoStorage {
  const safePath = (file: string): string | null => {
    if (!isValidPhotoName(file)) return null;
    const base = path.resolve(directory);
    const resolved = path.resolve(base, file);
    // Mesmo com o nome já validado, conferimos o caminho final: é a defesa
    // que não depende de a expressão regular estar perfeita.
    return resolved.startsWith(`${base}${path.sep}`) ? resolved : null;
  };

  return {
    kind: 'disco',
    async put(file, body) {
      fs.mkdirSync(directory, { recursive: true });
      const target = safePath(file);
      if (!target) throw badRequest('Nome de arquivo inválido.');
      fs.writeFileSync(target, body);
    },
    async get(file) {
      const target = safePath(file);
      if (!target || !fs.existsSync(target)) return null;
      return fs.readFileSync(target);
    },
    async remove(file) {
      const target = safePath(file);
      if (!target) return;
      try {
        fs.unlinkSync(target);
      } catch {
        // já removido — nada a fazer
      }
    },
  };
}

/** Testes: nada toca o disco nem a rede. */
export function createMemoryStorage(): PhotoStorage {
  const files = new Map<string, Buffer>();
  return {
    kind: 'memoria',
    async put(file, body) {
      files.set(file, body);
    },
    async get(file) {
      return files.get(file) ?? null;
    },
    async remove(file) {
      files.delete(file);
    },
  };
}

/** Escolhe o destino pelas variáveis de ambiente. */
export function createPhotoStorage(): PhotoStorage {
  if (config.supabaseUrl && config.supabaseServiceKey) return createSupabaseStorage();
  if (config.isTest) return createMemoryStorage();
  return createDiskStorage();
}

// ---------------------------------------------------------------------------
// Operações usadas pelas rotas

export function photoValidationError(buffer: Buffer, mediaType: string): string | null {
  if (!isAcceptedMediaType(mediaType)) {
    return 'Formato de imagem não aceito. Envie JPEG, PNG ou WebP.';
  }
  if (buffer.byteLength === 0) return 'A imagem chegou vazia. Tente tirar a foto de novo.';
  if (buffer.byteLength > config.analysis.maxImageBytes) {
    return 'A imagem está muito grande. Tente novamente com uma foto menor.';
  }
  // O tipo declarado pelo cliente não vale nada sozinho: conferimos a
  // ASSINATURA dos bytes, e exigimos que ela bata com o que foi declarado.
  // Antes disto, qualquer conteúdo entrava no bucket dizendo-se `image/png`.
  const real = tipoRealDaImagem(buffer);
  if (real === null) return 'Este arquivo não é uma imagem. Envie JPEG, PNG ou WebP.';
  if (real !== mediaType) {
    return 'O formato declarado não bate com o arquivo. Tente tirar a foto de novo.';
  }
  return null;
}

export async function savePhoto(
  storage: PhotoStorage,
  imageBase64: string,
  mediaType: string,
): Promise<{ file: string; bytes: number }> {
  const buffer = Buffer.from(imageBase64, 'base64');
  const problem = photoValidationError(buffer, mediaType);
  if (problem) throw badRequest(problem);
  // `photoValidationError` já rejeitou formatos desconhecidos; o guard aqui é
  // para o compilador saber disso também, sem `as`.
  if (!isAcceptedMediaType(mediaType)) {
    throw badRequest('Formato de imagem não aceito. Envie JPEG, PNG ou WebP.');
  }

  // Metadados fora ANTES de guardar: o EXIF de uma foto de celular carrega a
  // coordenada GPS de onde ela foi tirada, e a refeição é tirada em casa.
  // Guardar o endereço residencial de um paciente sem finalidade nenhuma é
  // exatamente o que a minimização de dados da LGPD proíbe. Ver M5 em
  // docs/SEGURANCA.md.
  const limpo = semMetadados(buffer, mediaType);

  // O nome é sempre gerado por nós, nunca o que o cliente mandou.
  const file = `${randomUUID()}.${EXTENSIONS[mediaType]}`;
  await storage.put(file, limpo, mediaType);
  return { file, bytes: limpo.byteLength };
}

export async function deletePhoto(storage: PhotoStorage, file: string | null): Promise<void> {
  if (!file || !isValidPhotoName(file)) return;
  await storage.remove(file);
}

/**
 * Relê uma foto já guardada como base64, para reprocessar a análise quando o
 * paciente responde às perguntas rápidas — sem reenviar a imagem pela rede.
 */
export async function readPhotoAsBase64(
  storage: PhotoStorage,
  file: string,
): Promise<{ imageBase64: string; mediaType: AcceptedMediaType } | null> {
  if (!isValidPhotoName(file)) return null;
  const buffer = await storage.get(file);
  if (!buffer) return null;
  const extension = path.extname(file).slice(1);
  const found = Object.entries(EXTENSIONS).find(([, value]) => value === extension);
  if (!found) return null;
  return { imageBase64: buffer.toString('base64'), mediaType: found[0] as AcceptedMediaType };
}

/** Hash curto da imagem, só para log. A imagem nunca vai para o log. */
export function imageFingerprint(imageBase64: string): string {
  return createHash('sha256').update(imageBase64).digest('hex').slice(0, 12);
}
