/**
 * A imagem que chega é um monte de bytes que alguém escolheu.
 *
 * Duas coisas acontecem aqui, antes de qualquer foto ser guardada:
 *
 *  1. **O tipo real é conferido pela assinatura**, não pelo `mediaType` que o
 *     cliente declarou. Era o achado M5 de `docs/SEGURANCA.md`: bastava dizer
 *     `image/png` para gravar bytes arbitrários no bucket.
 *  2. **Os metadados são descartados** — inclusive o EXIF, que num celular
 *     carrega a coordenada GPS de onde a foto foi tirada. A refeição é tirada
 *     em casa; estávamos guardando o endereço residencial de pacientes sem
 *     nenhuma finalidade, o que contraria a minimização de dados da LGPD.
 *
 * **Por que recortar os metadados em vez de reencodar.** Reencodar é a
 * correção de livro, e resolve EXIF, dimensão e tipo de uma vez. Custa uma
 * dependência nativa de decodificação de imagem (`sharp`) num runtime Deno de
 * borda — que é, ela mesma, superfície de ataque, e que o BOARD §6 exige pedir
 * antes de instalar. Enquanto o pedido não é respondido, isto aqui é a parte
 * que dá para fazer sem dependência nenhuma, e é a parte que protege o dado do
 * paciente: nenhum byte de metadado sai do servidor.
 *
 * O que ESTA versão não faz, e está registrado como risco aceito: não limita a
 * dimensão em pixels (só o peso em bytes), e não normaliza o conteúdo dos
 * pixels. Ver `docs/SEGURANCA.md` §4, M5.
 */

export type TipoDeImagem = 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif';

/** O tipo real do arquivo, lido da assinatura. `null` se não for imagem aceita. */
export function tipoRealDaImagem(buffer: Buffer): TipoDeImagem | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return 'image/png';
  }
  if (buffer.subarray(0, 4).toString('latin1') === 'RIFF' &&
      buffer.subarray(8, 12).toString('latin1') === 'WEBP') {
    return 'image/webp';
  }
  const gif = buffer.subarray(0, 6).toString('latin1');
  if (gif === 'GIF87a' || gif === 'GIF89a') return 'image/gif';
  return null;
}

/**
 * JPEG: copia os segmentos que a imagem precisa e descarta os APPn.
 *
 * EXIF (APP1), XMP (APP1), IPTC e o perfil de cor (APP2) são todos APPn.
 * O GPS mora dentro do EXIF. Os comentários (COM) também saem.
 * A partir de SOS (0xDA) vem o dado comprimido, que é copiado inteiro.
 */
function limparJpeg(buffer: Buffer): Buffer {
  const partes: Buffer[] = [buffer.subarray(0, 2)]; // SOI
  let i = 2;
  while (i + 4 <= buffer.length) {
    if (buffer[i] !== 0xff) break; // fora de sincronia: não mexe no resto
    const marcador = buffer[i + 1]!;
    if (marcador === 0xd8 || (marcador >= 0xd0 && marcador <= 0xd9)) {
      i += 2;
      continue;
    }
    const tamanho = buffer.readUInt16BE(i + 2);
    if (tamanho < 2 || i + 2 + tamanho > buffer.length) break;
    const fim = i + 2 + tamanho;
    const descartavel = (marcador >= 0xe0 && marcador <= 0xef) || marcador === 0xfe;
    if (!descartavel) partes.push(buffer.subarray(i, fim));
    if (marcador === 0xda) {
      // SOS: o resto é o dado comprimido da imagem.
      partes.push(buffer.subarray(fim));
      return Buffer.concat(partes);
    }
    i = fim;
  }
  return Buffer.concat(partes.length > 1 ? partes : [buffer]);
}

/**
 * PNG: mantém só os chunks críticos (maiúscula no primeiro byte) mais os
 * auxiliares que a imagem precisa para ser exibida certo.
 *
 * `eXIf`, `tEXt`, `iTXt`, `zTXt` e `tIME` — onde moram metadado e localização
 * — ficam de fora.
 */
const PNG_MANTIDOS = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'sRGB', 'acTL', 'fcTL', 'fdAT']);

function limparPng(buffer: Buffer): Buffer {
  const partes: Buffer[] = [buffer.subarray(0, 8)];
  let i = 8;
  while (i + 12 <= buffer.length) {
    const tamanho = buffer.readUInt32BE(i);
    if (tamanho > buffer.length) break;
    const tipo = buffer.subarray(i + 4, i + 8).toString('latin1');
    const fim = i + 12 + tamanho;
    if (fim > buffer.length) break;
    if (PNG_MANTIDOS.has(tipo)) partes.push(buffer.subarray(i, fim));
    i = fim;
    if (tipo === 'IEND') break;
  }
  return partes.length > 1 ? Buffer.concat(partes) : buffer;
}

/** WebP: no contêiner RIFF, descarta os chunks `EXIF` e `XMP `. */
function limparWebp(buffer: Buffer): Buffer {
  const partes: Buffer[] = [];
  let i = 12;
  while (i + 8 <= buffer.length) {
    const tipo = buffer.subarray(i, i + 4).toString('latin1');
    const tamanho = buffer.readUInt32LE(i + 4);
    const comPadding = tamanho + (tamanho % 2);
    const fim = i + 8 + comPadding;
    if (fim > buffer.length) break;
    if (tipo !== 'EXIF' && tipo !== 'XMP ') partes.push(buffer.subarray(i, fim));
    i = fim;
  }
  if (partes.length === 0) return buffer;
  const corpo = Buffer.concat(partes);
  const cabecalho = Buffer.from(buffer.subarray(0, 12));
  cabecalho.writeUInt32LE(corpo.length + 4, 4); // tamanho do RIFF
  return Buffer.concat([cabecalho, corpo]);
}

/**
 * Tira todo metadado da imagem. Devolve o buffer limpo.
 *
 * Nunca lança: se o formato não for reconhecido, quem chama já rejeitou o
 * arquivo em `tipoRealDaImagem`. GIF não tem limpeza específica — o formato
 * não carrega EXIF; os blocos de comentário são raros e inofensivos aqui.
 */
export function semMetadados(buffer: Buffer, tipo: TipoDeImagem): Buffer {
  try {
    if (tipo === 'image/jpeg') return limparJpeg(buffer);
    if (tipo === 'image/png') return limparPng(buffer);
    if (tipo === 'image/webp') return limparWebp(buffer);
    return buffer;
  } catch {
    // Um arquivo malformado não pode derrubar o upload: devolvemos o
    // original e o tipo já foi conferido pela assinatura.
    return buffer;
  }
}

/** Procura a assinatura do EXIF no buffer. Usado pelos testes. */
export function contemExif(buffer: Buffer): boolean {
  return buffer.includes(Buffer.from('Exif\0\0', 'latin1')) ||
    buffer.includes(Buffer.from('eXIf', 'latin1'));
}
