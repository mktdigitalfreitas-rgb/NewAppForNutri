/**
 * A foto que o paciente manda, antes de ela virar arquivo guardado.
 *
 * Dois achados da Rodada 1 são cobrados aqui, os dois de `docs/SEGURANCA.md`
 * §4, M5:
 *
 *  1. **O tipo era o que o cliente declarava.** Bastava dizer `image/png`
 *     para gravar bytes arbitrários no bucket privado.
 *  2. **O EXIF ia junto.** Foto de celular carrega a coordenada GPS de onde
 *     foi tirada, e a refeição é tirada em casa: estávamos guardando o
 *     endereço residencial de pacientes, devolvendo-o a quem baixasse a
 *     imagem, e sem finalidade nenhuma — o oposto da minimização de dados da
 *     LGPD.
 *
 * Os bytes de EXIF daqui são montados à mão de propósito: um fixture binário
 * commitado seria opaco, e ninguém saberia dizer, olhando, se ele ainda
 * contém a coordenada que o teste diz remover.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { savePhoto } from '../../src/lib/photos.js';
import { contemExif, semMetadados, tipoRealDaImagem } from '../../src/security/imagem.js';
import {
  chamar,
  criarApp,
  criarNutricionista,
  criarPaciente,
  PNG_1X1,
  type Harness,
  type Nutricionista,
  type Paciente,
} from '../apoio.js';

let h: Harness;
let ana: Nutricionista;
let paciente: Paciente;

beforeAll(async () => {
  h = await criarApp();
  ana = await criarNutricionista(h.app, 'ana-img@exemplo.com');
  paciente = await criarPaciente(h.app, ana, {
    email: 'paciente-img@exemplo.com',
    name: 'Paciente da Foto',
  });
});

afterAll(async () => {
  await h.close();
});

/**
 * Um JPEG mínimo com um segmento APP1/EXIF contendo um IFD de GPS.
 *
 * Não é uma imagem que um visualizador abra — é um contêiner JPEG válido o
 * bastante para o nosso recortador andar por ele, que é o que está sob
 * teste. O que importa é que a marca `Exif\0\0` e a coordenada estejam lá
 * dentro antes, e não estejam depois.
 */
function jpegComGps(): Buffer {
  const coordenada = Buffer.from('GPS 23.5505 S 46.6333 W — casa do paciente', 'latin1');
  const exif = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), coordenada]);
  const tamanho = Buffer.alloc(2);
  tamanho.writeUInt16BE(exif.length + 2);
  const app1 = Buffer.concat([Buffer.from([0xff, 0xe1]), tamanho, exif]);

  // SOF0 mínimo, para haver um segmento que PRECISA sobreviver.
  const sof = Buffer.from([0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x01, 0x00, 0x01, 0x01, 0x01, 0x11, 0x00]);
  const sos = Buffer.from([0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00]);
  const dados = Buffer.from([0xaa, 0xbb, 0xcc, 0xff, 0xd9]);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), app1, sof, sos, dados]);
}

/** Um PNG de 1×1 com um chunk `eXIf` enfiado antes do IEND. */
function pngComExif(): Buffer {
  const base = Buffer.from(PNG_1X1, 'base64');
  const iend = base.length - 12;
  const dado = Buffer.from('GPS 23.5505 S 46.6333 W', 'latin1');
  const chunk = Buffer.alloc(12 + dado.length);
  chunk.writeUInt32BE(dado.length, 0);
  chunk.write('eXIf', 4, 'latin1');
  dado.copy(chunk, 8);
  return Buffer.concat([base.subarray(0, iend), chunk, base.subarray(iend)]);
}

describe('M5: o tipo real do arquivo, não o declarado', () => {
  it('reconhece JPEG, PNG, WebP e GIF pela assinatura', () => {
    expect(tipoRealDaImagem(jpegComGps())).toBe('image/jpeg');
    expect(tipoRealDaImagem(Buffer.from(PNG_1X1, 'base64'))).toBe('image/png');
    const webp = Buffer.concat([
      Buffer.from('RIFF', 'latin1'),
      Buffer.alloc(4),
      Buffer.from('WEBPVP8 ', 'latin1'),
      Buffer.alloc(8),
    ]);
    expect(tipoRealDaImagem(webp)).toBe('image/webp');
    expect(tipoRealDaImagem(Buffer.from('GIF89a' + '\0'.repeat(10), 'latin1'))).toBe('image/gif');
  });

  it('bytes arbitrários não viram imagem só porque o cliente diz que são', async () => {
    const lixo = Buffer.from('<?php system($_GET["c"]); ?>'.padEnd(64, ' '), 'latin1');
    expect(tipoRealDaImagem(lixo)).toBeNull();
    await expect(
      savePhoto(h.app.photos, lixo.toString('base64'), 'image/png'),
    ).rejects.toThrow();
  });

  it('o formato declarado tem de bater com o arquivo', async () => {
    const png = Buffer.from(PNG_1X1, 'base64').toString('base64');
    // PNG de verdade, declarado como JPEG: recusado.
    await expect(savePhoto(h.app.photos, png, 'image/jpeg')).rejects.toThrow();
  });

  it('a rota de análise recusa o arquivo que não é imagem', async () => {
    const resposta = await chamar(h.app, 'POST', '/me/analyze-photo', {
      token: paciente.token,
      body: {
        imageBase64: Buffer.from('nao sou uma imagem, sou um texto').toString('base64'),
        mediaType: 'image/png',
      },
    });
    expect(resposta.status).toBe(400);
  });
});

describe('M5: o EXIF (e o GPS dentro dele) não é guardado', () => {
  it('o JPEG entra com coordenada e sai sem', () => {
    const original = jpegComGps();
    expect(contemExif(original), 'o fixture precisa ter EXIF para o teste valer').toBe(true);
    expect(original.includes(Buffer.from('23.5505', 'latin1'))).toBe(true);

    const limpo = semMetadados(original, 'image/jpeg');
    expect(contemExif(limpo), 'o EXIF sobreviveu ao recorte').toBe(false);
    expect(
      limpo.includes(Buffer.from('23.5505', 'latin1')),
      'a coordenada de GPS sobreviveu ao recorte',
    ).toBe(false);
    // E o que a imagem precisa continua lá: SOI, SOF0 e o dado comprimido.
    expect(limpo.subarray(0, 2)).toEqual(Buffer.from([0xff, 0xd8]));
    expect(limpo.includes(Buffer.from([0xff, 0xc0]))).toBe(true);
    expect(limpo.subarray(-2)).toEqual(Buffer.from([0xff, 0xd9]));
  });

  it('o PNG perde o chunk eXIf e continua um PNG válido', () => {
    const original = pngComExif();
    expect(contemExif(original)).toBe(true);
    const limpo = semMetadados(original, 'image/png');
    expect(contemExif(limpo)).toBe(false);
    expect(limpo.subarray(1, 4).toString('latin1')).toBe('PNG');
    expect(limpo.subarray(-8, -4).toString('latin1')).toBe('IEND');
    // Sem o chunk que entrou, volta ao tamanho do original.
    expect(limpo.length).toBe(Buffer.from(PNG_1X1, 'base64').length);
  });

  it('o WebP perde os chunks EXIF e XMP', () => {
    const vp8 = Buffer.concat([Buffer.from('VP8 ', 'latin1'), Buffer.alloc(4), Buffer.alloc(0)]);
    vp8.writeUInt32LE(0, 4);
    const dadoExif = Buffer.from('Exif\0\0GPS aqui', 'latin1');
    const exif = Buffer.alloc(8 + dadoExif.length + (dadoExif.length % 2));
    exif.write('EXIF', 0, 'latin1');
    exif.writeUInt32LE(dadoExif.length, 4);
    dadoExif.copy(exif, 8);
    const corpo = Buffer.concat([Buffer.from('WEBP', 'latin1'), vp8, exif]);
    const cabecalho = Buffer.alloc(8);
    cabecalho.write('RIFF', 0, 'latin1');
    cabecalho.writeUInt32LE(corpo.length, 4);
    const original = Buffer.concat([cabecalho, corpo]);

    expect(contemExif(original)).toBe(true);
    const limpo = semMetadados(original, 'image/webp');
    expect(contemExif(limpo)).toBe(false);
    expect(limpo.subarray(0, 4).toString('latin1')).toBe('RIFF');
    expect(limpo.subarray(8, 12).toString('latin1')).toBe('WEBP');
    // O tamanho declarado no RIFF acompanha o corte.
    expect(limpo.readUInt32LE(4)).toBe(limpo.length - 8);
  });

  it('o arquivo que a API guarda de fato não tem EXIF', async () => {
    const { file } = await savePhoto(
      h.app.photos,
      jpegComGps().toString('base64'),
      'image/jpeg',
    );
    const guardado = await h.app.photos.get(file);
    expect(guardado).not.toBeNull();
    expect(contemExif(guardado!), 'a foto foi para o armazenamento com EXIF').toBe(false);
    expect(guardado!.includes(Buffer.from('23.5505', 'latin1'))).toBe(false);
  });
});
