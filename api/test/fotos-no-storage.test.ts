/**
 * A foto quando o destino é o Supabase Storage — o ramo da PRODUÇÃO.
 *
 * Por que este arquivo existe: `GET /photos/:arquivo` respondia **500 em
 * produção exatamente quando a foto existia no balde**. Os dois caminhos de
 * erro (arquivo não registrado, arquivo ausente do balde) devolviam 404
 * corretamente; o caminho feliz morria. Nenhum teste via isso porque, na
 * máquina e na suíte, o destino das fotos é disco ou memória — o ramo do
 * Supabase nunca era exercitado.
 *
 * A causa: `Buffer` **não é global** no runtime da função (Deno expõe
 * `process`, mas não `Buffer`; é preciso importá-lo de `node:buffer`), e
 * `createSupabaseStorage().get()` o usava como global. Em Node o teste
 * passaria de qualquer jeito — por isso o teste abaixo roda a leitura **com
 * `globalThis.Buffer` apagado**, que é a condição de lá.
 *
 * O duble imita o que o `download()` devolve naquele runtime: um objeto com
 * `arrayBuffer()`, e não um `Buffer` do Node.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Buffer } from 'node:buffer';
import { buildApp } from '../src/app.js';
import { createPgliteDb, runMigrations, type Db } from '../src/db/index.js';
import { supabaseStorageDoBalde, type PhotoStorage } from '../src/lib/photos.js';
import {
  chamar,
  criarNutricionista,
  criarPaciente,
  PNG_1X1,
  type Nutricionista,
  type Paciente,
} from './apoio.js';
import type { FastifyInstance } from 'fastify';

/** O balde, do jeito que o runtime da função o entrega. */
function baldeFalso() {
  const arquivos = new Map<string, Uint8Array>();
  const tipos = new Map<string, string>();
  const bucket = {
    async upload(file: string, body: Buffer, options: { contentType: string; upsert: boolean }) {
      if (arquivos.has(file) && !options.upsert) return { error: { message: 'já existe' } };
      // Cópia dos bytes, como faria a rede: nada de guardar a mesma memória.
      arquivos.set(file, Uint8Array.from(body));
      tipos.set(file, options.contentType);
      return { error: null };
    },
    async download(file: string) {
      const bytes = arquivos.get(file);
      if (!bytes) return { data: null, error: { message: 'Object not found' } };
      // Nem `Buffer`, nem `Blob` do Node: só o que a leitura pode usar.
      return {
        data: {
          async arrayBuffer(): Promise<ArrayBuffer> {
            return bytes.slice().buffer as ArrayBuffer;
          },
        },
        error: null,
      };
    },
    async remove(files: string[]) {
      for (const file of files) arquivos.delete(file);
      return null;
    },
  };
  return { bucket, arquivos, tipos };
}

let db: Db;
let app: FastifyInstance;
let storage: PhotoStorage;
let balde: ReturnType<typeof baldeFalso>;
let ana: Nutricionista;
let paciente: Paciente;

beforeAll(async () => {
  db = await createPgliteDb();
  await runMigrations(db);
  balde = baldeFalso();
  storage = supabaseStorageDoBalde(async () => balde.bucket);
  app = await buildApp({ db, logger: false, photos: storage });
  ana = await criarNutricionista(app, 'ana.storage@exemplo.com');
  paciente = await criarPaciente(app, ana, {
    email: 'paciente.storage@exemplo.com',
    name: 'Paciente do Storage',
  });
});

afterAll(async () => {
  await app.close();
  await db.close();
});

/** Sobe uma foto como a paciente e devolve o nome do arquivo guardado. */
async function enviarFoto(): Promise<string> {
  const resposta = await chamar(app, 'POST', '/me/analyze-photo', {
    token: paciente.token,
    body: { imageBase64: PNG_1X1, mediaType: 'image/png' },
  });
  expect(resposta.status).toBe(200);
  return resposta.body.photoFile;
}

describe('fotos com o destino do Supabase Storage', () => {
  it('a ESCRITA entrega ao balde os bytes da imagem e o tipo declarado', async () => {
    const arquivo = await enviarFoto();
    const guardado = balde.arquivos.get(arquivo);
    expect(guardado).toBeDefined();
    expect(balde.tipos.get(arquivo)).toBe('image/png');
    // Os bytes são de uma imagem PNG de verdade (assinatura no começo).
    expect([...guardado!.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  });

  it('a LEITURA do caminho feliz devolve 200 com os bytes (era o 500)', async () => {
    const arquivo = await enviarFoto();
    const resposta = await app.inject({
      method: 'GET',
      url: `/photos/${arquivo}`,
      headers: { authorization: `Bearer ${paciente.token}` },
    });
    expect(resposta.statusCode).toBe(200);
    expect(resposta.headers['content-type']).toBe('image/png');
    const corpo = resposta.rawPayload;
    expect(corpo.byteLength).toBe(balde.arquivos.get(arquivo)!.byteLength);
    expect([...corpo.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  });

  it('arquivo ausente do balde continua sendo 404, não 500', async () => {
    const arquivo = await enviarFoto();
    balde.arquivos.delete(arquivo);
    const resposta = await chamar(app, 'GET', `/photos/${arquivo}`, { token: paciente.token });
    expect(resposta.status).toBe(404);
  });

  it('a leitura funciona SEM `Buffer` global, que é a condição do runtime da função', async () => {
    const arquivo = await enviarFoto();
    const global = globalThis as { Buffer?: unknown };
    const guardado = global.Buffer;
    try {
      delete global.Buffer;
      const bytes = await storage.get(arquivo);
      expect(bytes).not.toBeNull();
      expect(bytes!.byteLength).toBe(balde.arquivos.get(arquivo)!.byteLength);
    } finally {
      global.Buffer = guardado;
    }
  });
});
