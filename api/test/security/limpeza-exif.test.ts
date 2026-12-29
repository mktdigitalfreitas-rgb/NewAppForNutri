/**
 * A passada de limpeza nas fotos ANTIGAS (o risco aceito que sobrou do M5).
 *
 * Desde a Rodada 2 toda foto nova entra sem metadado. As antigas continuam
 * com a coordenada de GPS do celular — ou seja, com o endereço de casa do
 * paciente guardado junto da imagem do almoço.
 *
 * Estes testes cobram as três propriedades que tornam esse script seguro de
 * entregar para o dono do projeto rodar contra o armazenamento de verdade:
 *
 *  1. **sem `--aplicar`, não escreve nada** — a conferência é inofensiva;
 *  2. **com `--aplicar`, a coordenada sai e a imagem continua lá** — não é
 *     apagar foto, é tirar a etiqueta;
 *  3. **rodar duas vezes não faz mal** — a segunda passada só conta.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createMemoryStorage } from '../../src/lib/photos.js';
import { contemExif } from '../../src/security/imagem.js';
import { limparMetadadosDasFotos } from '../../src/security/limpeza-exif.js';
import { criarApp, criarNutricionista, criarPaciente, type Harness } from '../apoio.js';

/** JPEG mínimo com um APP1/EXIF carregando uma coordenada. */
function jpegComGps(): Buffer {
  const coordenada = Buffer.from('GPS 23.5505 S 46.6333 W — casa do paciente', 'latin1');
  const exif = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), coordenada]);
  const tamanho = Buffer.alloc(2);
  tamanho.writeUInt16BE(exif.length + 2);
  const app1 = Buffer.concat([Buffer.from([0xff, 0xe1]), tamanho, exif]);
  const corpo = Buffer.from([0xff, 0xdb, 0x00, 0x03, 0x00, 0xff, 0xda, 0x00, 0x02, 0x00, 0xff, 0xd9]);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), app1, corpo]);
}

let h: Harness;
const storage = createMemoryStorage();
const ARQUIVO = 'foto-antiga-com-gps.jpg';

beforeAll(async () => {
  h = await criarApp();
  const ana = await criarNutricionista(h.app, 'ana@exemplo.com');
  const paciente = await criarPaciente(h.app, ana, { email: 'antiga@exemplo.com' });

  // Simula o estado anterior à Rodada 2: o arquivo está no armazenamento,
  // cru, e o banco o conhece pela refeição.
  await storage.put(ARQUIVO, jpegComGps(), 'image/jpeg');
  await h.db.run(
    `INSERT INTO photo_uploads (file, patient_id) VALUES (@file, @id)
     ON CONFLICT (file) DO NOTHING`,
    { file: ARQUIVO, id: paciente.id },
  );
});

afterAll(async () => {
  await h.close();
});

describe('limpeza de EXIF das fotos antigas', () => {
  it('a conferência (sem --aplicar) não altera o arquivo', async () => {
    const antes = await storage.get(ARQUIVO);
    const relatorio = await limparMetadadosDasFotos(h.db, storage);

    expect(relatorio.total).toBe(1);
    expect(relatorio.comMetadado).toBe(1);
    expect(relatorio.reescritos).toBe(0);

    const depois = await storage.get(ARQUIVO);
    expect(depois!.equals(antes!)).toBe(true);
    expect(contemExif(depois!)).toBe(true);
  });

  it('com --aplicar, a coordenada sai e a imagem continua sendo um JPEG', async () => {
    const antes = await storage.get(ARQUIVO);
    expect(antes!.toString('latin1')).toContain('23.5505');

    const relatorio = await limparMetadadosDasFotos(h.db, storage, { aplicar: true });
    expect(relatorio.reescritos).toBe(1);
    expect(relatorio.bytesRemovidos).toBeGreaterThan(0);

    const depois = await storage.get(ARQUIVO);
    expect(depois).not.toBeNull();
    expect(contemExif(depois!)).toBe(false);
    expect(depois!.toString('latin1')).not.toContain('23.5505');
    expect(depois!.toString('latin1')).not.toContain('casa do paciente');
    // Continua um JPEG: assinatura intacta e fim de imagem preservado.
    expect(depois![0]).toBe(0xff);
    expect(depois![1]).toBe(0xd8);
    expect(depois!.subarray(-2).equals(Buffer.from([0xff, 0xd9]))).toBe(true);
  });

  it('rodar de novo é inofensivo: a segunda passada só conta', async () => {
    const relatorio = await limparMetadadosDasFotos(h.db, storage, { aplicar: true });
    expect(relatorio.limpos).toBe(1);
    expect(relatorio.reescritos).toBe(0);
    expect(relatorio.falhas).toBe(0);
  });

  it('arquivo que sumiu do armazenamento é contado, não é erro', async () => {
    await storage.remove(ARQUIVO);
    const relatorio = await limparMetadadosDasFotos(h.db, storage, { aplicar: true });
    expect(relatorio.ausentes).toBe(1);
    expect(relatorio.falhas).toBe(0);
  });
});
