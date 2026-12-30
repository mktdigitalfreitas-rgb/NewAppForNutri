/**
 * O documento: objetos indiretos, fluxos descomprimidos e a ordem das
 * páginas.
 *
 * **Os objetos são achados varrendo o arquivo**, e não pela tabela `xref`.
 * Parece preguiça e não é: a tabela é a primeira coisa que quebra num PDF
 * montado por programa de desenho, salvo aos pedaços ou remendado por outra
 * ferramenta, e o leitor que depende dela devolve "arquivo corrompido" para
 * um arquivo que todo visualizador abre sem reclamar. A varredura acha
 * `N G obj` onde ele estiver. Quando o mesmo número aparece duas vezes
 * (atualização incremental), vale o ÚLTIMO, que é o que a norma também diz.
 *
 * A ORDEM das páginas, essa sim, vem da árvore `/Root → /Pages → /Kids`:
 * ordem de arquivo não é ordem de página, e trocar as páginas de um plano
 * alimentar troca o almoço pelo jantar.
 */
import { LeitorPdf, latin1, procurar, type ObjetoPdf } from './objetos.js';

export class PdfIlegivel extends Error {
  constructor(
    readonly motivo: 'protegido' | 'filtro-desconhecido' | 'sem-paginas' | 'quebrado',
    mensagem: string,
  ) {
    super(mensagem);
    this.name = 'PdfIlegivel';
  }
}

export interface Pagina {
  /** Bytes já descomprimidos de todos os fluxos de conteúdo, concatenados. */
  conteudo: Uint8Array;
  /** `/Resources /Font`, por nome (`/F1`). */
  fontes: Map<string, Map<string, ObjetoPdf>>;
  /** `[x0, y0, x1, y1]` do `/MediaBox` herdado. */
  caixa: [number, number, number, number];
  /** Quantas imagens (`/XObject` de subtipo `/Image`) a página declara. */
  imagens: number;
}

export class Documento {
  private readonly objetos = new Map<number, ObjetoPdf>();

  private constructor(readonly bytes: Uint8Array) {}

  static async abrir(bytes: Uint8Array): Promise<Documento> {
    const doc = new Documento(bytes);
    doc.varrer();
    await doc.abrirFluxosDeObjetos();
    doc.recusarSeProtegido();
    return doc;
  }

  // -------------------------------------------------------------------------
  // Objetos

  private varrer(): void {
    const marca = 'obj';
    let de = 0;
    for (;;) {
      const achado = procurar(this.bytes, marca, de);
      if (achado < 0) break;
      de = achado + marca.length;
      // Antes de `obj` precisa vir `N G `. Sem isto, a palavra "obj" dentro de
      // um fluxo comprimido viraria um objeto fantasma.
      const antes = latin1(this.bytes.subarray(Math.max(0, achado - 24), achado));
      const casa = /(\d+)\s+(\d+)\s*$/.exec(antes);
      if (!casa) continue;
      const numero = Number(casa[1]);
      const leitor = new LeitorPdf(this.bytes);
      leitor.posicao = de;
      const objeto = leitor.ler();
      if (objeto) this.objetos.set(numero, objeto);
    }
    if (this.objetos.size === 0) {
      throw new PdfIlegivel('quebrado', 'não achei nenhum objeto dentro do arquivo');
    }
  }

  /**
   * PDF 1.5 em diante guarda objetos pequenos dentro de um fluxo
   * (`/Type /ObjStm`), e a varredura por `N G obj` não os vê porque eles não
   * têm esse cabeçalho. Sem isto, arquivos modernos perdem o catálogo, as
   * fontes e o `ToUnicode` — e o texto sai como caixinhas.
   */
  private async abrirFluxosDeObjetos(): Promise<void> {
    for (const objeto of [...this.objetos.values()]) {
      if (objeto.tipo !== 'fluxo') continue;
      if (this.nome(objeto.entradas.get('Type')) !== 'ObjStm') continue;
      let dados: Uint8Array;
      try {
        dados = await this.conteudoDoFluxo(objeto);
      } catch {
        continue; // um fluxo ilegível não derruba o resto do arquivo
      }
      const quantos = this.numero(objeto.entradas.get('N')) ?? 0;
      const primeiro = this.numero(objeto.entradas.get('First')) ?? 0;
      const cabecalho = new LeitorPdf(dados.subarray(0, primeiro));
      const pares: Array<[number, number]> = [];
      for (let i = 0; i < quantos; i += 1) {
        const numero = Number(cabecalho.palavra());
        const deslocamento = Number(cabecalho.palavra());
        if (Number.isNaN(numero) || Number.isNaN(deslocamento)) break;
        pares.push([numero, deslocamento]);
      }
      for (const [numero, deslocamento] of pares) {
        // Objeto de fora ganha de objeto de dentro: uma atualização
        // incremental escreve o novo solto, nunca dentro do fluxo antigo.
        if (this.objetos.has(numero)) continue;
        const leitor = new LeitorPdf(dados);
        leitor.posicao = primeiro + deslocamento;
        const lido = leitor.ler();
        if (lido) this.objetos.set(numero, lido);
      }
    }
  }

  private recusarSeProtegido(): void {
    // `/Encrypt` só aparece no trailer, que a varredura não lê. Procurar a
    // palavra basta: um arquivo com criptografia SEMPRE a declara lá.
    if (procurar(this.bytes, '/Encrypt') >= 0) {
      throw new PdfIlegivel(
        'protegido',
        'Este PDF está protegido por senha. Abra-o, salve uma cópia sem senha e importe de novo.',
      );
    }
  }

  resolver(objeto: ObjetoPdf | undefined): ObjetoPdf | undefined {
    let atual = objeto;
    for (let voltas = 0; atual?.tipo === 'referencia' && voltas < 32; voltas += 1) {
      atual = this.objetos.get(atual.numero);
    }
    return atual;
  }

  dicionario(objeto: ObjetoPdf | undefined): Map<string, ObjetoPdf> | undefined {
    const alvo = this.resolver(objeto);
    if (alvo?.tipo === 'dicionario' || alvo?.tipo === 'fluxo') return alvo.entradas;
    return undefined;
  }

  nome(objeto: ObjetoPdf | undefined): string | undefined {
    const alvo = this.resolver(objeto);
    return alvo?.tipo === 'nome' ? alvo.valor : undefined;
  }

  numero(objeto: ObjetoPdf | undefined): number | undefined {
    const alvo = this.resolver(objeto);
    return alvo?.tipo === 'numero' ? alvo.valor : undefined;
  }

  lista(objeto: ObjetoPdf | undefined): ObjetoPdf[] | undefined {
    const alvo = this.resolver(objeto);
    if (alvo?.tipo === 'lista') return alvo.itens;
    return undefined;
  }

  // -------------------------------------------------------------------------
  // Fluxos

  /**
   * O conteúdo de um fluxo, descomprimido.
   *
   * `DecompressionStream` é o único jeito de inflar que existe igual em Node
   * e em Deno sem biblioteca. `deflate` é o zlib com cabeçalho, que é o que
   * `FlateDecode` usa; alguns geradores esquecem o cabeçalho, e por isso há
   * a segunda tentativa com `deflate-raw`.
   */
  async conteudoDoFluxo(fluxo: Extract<ObjetoPdf, { tipo: 'fluxo' }>): Promise<Uint8Array> {
    let dados = this.bytes.subarray(fluxo.inicio, fluxo.fim);
    const filtros = this.filtros(fluxo.entradas.get('Filter'));
    const parametros = this.parametrosDosFiltros(fluxo.entradas.get('DecodeParms'), filtros.length);

    for (let i = 0; i < filtros.length; i += 1) {
      const filtro = filtros[i]!;
      if (filtro === 'FlateDecode' || filtro === 'Fl') {
        dados = await inflar(dados);
      } else if (filtro === 'ASCIIHexDecode' || filtro === 'AHx') {
        dados = deHexadecimal(dados);
      } else if (filtro === 'ASCII85Decode' || filtro === 'A85') {
        dados = deAscii85(dados);
      } else if (filtro === 'DCTDecode' || filtro === 'JPXDecode' || filtro === 'JBIG2Decode') {
        // É imagem. Quem pergunta por conteúdo de texto não quer os pixels.
        return new Uint8Array(0);
      } else {
        throw new PdfIlegivel(
          'filtro-desconhecido',
          `este PDF usa uma compressão que eu não sei abrir (${filtro})`,
        );
      }
      const parms = parametros[i];
      if (parms) dados = desfazerPreditor(dados, this, parms);
    }
    return dados;
  }

  private filtros(objeto: ObjetoPdf | undefined): string[] {
    const alvo = this.resolver(objeto);
    if (!alvo) return [];
    if (alvo.tipo === 'nome') return [alvo.valor];
    if (alvo.tipo === 'lista') {
      return alvo.itens.map((item) => this.nome(item)).filter((n): n is string => Boolean(n));
    }
    return [];
  }

  private parametrosDosFiltros(
    objeto: ObjetoPdf | undefined,
    quantos: number,
  ): Array<Map<string, ObjetoPdf> | undefined> {
    const alvo = this.resolver(objeto);
    const saida: Array<Map<string, ObjetoPdf> | undefined> = new Array(quantos).fill(undefined);
    if (!alvo) return saida;
    if (alvo.tipo === 'dicionario') {
      saida[0] = alvo.entradas;
      return saida;
    }
    if (alvo.tipo === 'lista') {
      alvo.itens.forEach((item, i) => {
        saida[i] = this.dicionario(item);
      });
    }
    return saida;
  }

  // -------------------------------------------------------------------------
  // Páginas

  /** As páginas NA ORDEM em que o leitor as vê. */
  async paginas(): Promise<Pagina[]> {
    const nos = this.arvoreDePaginas();
    if (nos.length === 0) {
      throw new PdfIlegivel('sem-paginas', 'não achei nenhuma página dentro do arquivo');
    }
    const saida: Pagina[] = [];
    for (const no of nos) {
      saida.push(await this.montarPagina(no));
    }
    return saida;
  }

  /**
   * Caminha `/Root → /Pages → /Kids`. Se o catálogo não estiver lá (arquivo
   * remendado), cai para a ordem de arquivo dos objetos `/Type /Page`, que é
   * pior mas é melhor que nada.
   */
  private arvoreDePaginas(): Array<Map<string, ObjetoPdf>> {
    const raiz = this.acharCatalogo();
    const saida: Array<Map<string, ObjetoPdf>> = [];
    if (raiz) {
      const visitados = new Set<Map<string, ObjetoPdf>>();
      const descer = (no: Map<string, ObjetoPdf>, herdado: Map<string, ObjetoPdf>): void => {
        if (visitados.has(no) || saida.length > 2000) return;
        visitados.add(no);
        const proprio = new Map(herdado);
        for (const chave of ['Resources', 'MediaBox', 'CropBox', 'Rotate']) {
          const valor = no.get(chave);
          if (valor) proprio.set(chave, valor);
        }
        const tipo = this.nome(no.get('Type'));
        const filhos = this.lista(no.get('Kids'));
        if (tipo === 'Page' || (!filhos && no.has('Contents'))) {
          const folha = new Map(proprio);
          for (const [chave, valor] of no) folha.set(chave, valor);
          saida.push(folha);
          return;
        }
        for (const filho of filhos ?? []) {
          const dic = this.dicionario(filho);
          if (dic) descer(dic, proprio);
        }
      };
      const paginas = this.dicionario(raiz.get('Pages'));
      if (paginas) descer(paginas, new Map());
    }
    if (saida.length > 0) return saida;

    for (const objeto of this.objetos.values()) {
      if (objeto.tipo !== 'dicionario') continue;
      if (this.nome(objeto.entradas.get('Type')) === 'Page') saida.push(objeto.entradas);
    }
    return saida;
  }

  private acharCatalogo(): Map<string, ObjetoPdf> | undefined {
    for (const objeto of this.objetos.values()) {
      if (objeto.tipo !== 'dicionario') continue;
      if (this.nome(objeto.entradas.get('Type')) === 'Catalog') return objeto.entradas;
    }
    return undefined;
  }

  private async montarPagina(no: Map<string, ObjetoPdf>): Promise<Pagina> {
    const pedacos: Uint8Array[] = [];
    const conteudo = this.resolver(no.get('Contents'));
    const fluxos: ObjetoPdf[] =
      conteudo?.tipo === 'lista' ? conteudo.itens : conteudo ? [conteudo] : [];
    for (const item of fluxos) {
      const alvo = this.resolver(item);
      if (alvo?.tipo !== 'fluxo') continue;
      try {
        pedacos.push(await this.conteudoDoFluxo(alvo));
      } catch (erro) {
        if (erro instanceof PdfIlegivel && erro.motivo === 'filtro-desconhecido') throw erro;
      }
      // Dois fluxos colados sem separador grudariam o último operador de um
      // no primeiro do outro.
      pedacos.push(Uint8Array.from([0x0a]));
    }

    const recursos = this.dicionario(no.get('Resources')) ?? new Map();
    const fontes = new Map<string, Map<string, ObjetoPdf>>();
    const dicionarioDeFontes = this.dicionario(recursos.get('Font'));
    for (const [nome, referencia] of dicionarioDeFontes ?? []) {
      const fonte = this.dicionario(referencia);
      if (fonte) fontes.set(nome, fonte);
    }

    let imagens = 0;
    const xobjetos = this.dicionario(recursos.get('XObject'));
    for (const [, referencia] of xobjetos ?? []) {
      const xo = this.dicionario(referencia);
      if (xo && this.nome(xo.get('Subtype')) === 'Image') imagens += 1;
    }

    const caixa = this.lista(no.get('MediaBox'))?.map((v) => this.numero(v) ?? 0) ?? [];
    const media: [number, number, number, number] =
      caixa.length === 4 ? (caixa as [number, number, number, number]) : [0, 0, 612, 792];

    return { conteudo: juntar(pedacos), fontes, caixa: media, imagens };
  }
}

// ---------------------------------------------------------------------------
// Filtros

function juntar(pedacos: Uint8Array[]): Uint8Array {
  const total = pedacos.reduce((soma, p) => soma + p.length, 0);
  const saida = new Uint8Array(total);
  let onde = 0;
  for (const pedaco of pedacos) {
    saida.set(pedaco, onde);
    onde += pedaco.length;
  }
  return saida;
}

async function escoar(dados: Uint8Array, formato: 'deflate' | 'deflate-raw'): Promise<Uint8Array> {
  // `ReadableStream` à mão em vez de `Blob`: é o que existe igual em Node e
  // em Deno, e não depende das tipagens de DOM que o `Blob` arrasta.
  const entrada = new ReadableStream<ArrayBufferView>({
    start(controle) {
      controle.enqueue(dados);
      controle.close();
    },
  });
  const saida = entrada.pipeThrough<Uint8Array>(
    new DecompressionStream(formato) as unknown as ReadableWritablePair<Uint8Array, ArrayBufferView>,
  );
  const pedacos: Uint8Array[] = [];
  const leitor = saida.getReader();
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    if (value) pedacos.push(value);
  }
  return juntar(pedacos);
}

/**
 * Inflate, com a segunda tentativa que salva arquivo torto.
 *
 * `FlateDecode` é zlib (com cabeçalho de dois bytes), mas há geradores que
 * escrevem o fluxo cru. E há arquivos cujo fluxo termina antes do que o
 * cabeçalho promete: nesse caso vale o que já se conseguiu ler — texto
 * parcial é melhor que nada, e o que faltar vira "não entendi" na revisão.
 */
async function inflar(dados: Uint8Array): Promise<Uint8Array> {
  try {
    return await escoar(dados, 'deflate');
  } catch {
    try {
      return await escoar(dados, 'deflate-raw');
    } catch (erro) {
      throw new PdfIlegivel('quebrado', `um fluxo comprimido não abriu: ${String(erro)}`);
    }
  }
}

function deHexadecimal(dados: Uint8Array): Uint8Array {
  const digitos = latin1(dados).replace(/[^0-9a-fA-F]/g, '');
  const pares = digitos.length % 2 === 1 ? `${digitos}0` : digitos;
  const saida = new Uint8Array(pares.length / 2);
  for (let i = 0; i < saida.length; i += 1) {
    saida[i] = Number.parseInt(pares.slice(i * 2, i * 2 + 2), 16);
  }
  return saida;
}

function deAscii85(dados: Uint8Array): Uint8Array {
  const texto = latin1(dados).replace(/\s/g, '').replace(/^<~/, '').replace(/~>$/, '');
  const saida: number[] = [];
  let grupo: number[] = [];
  for (const caractere of texto) {
    if (caractere === 'z' && grupo.length === 0) {
      saida.push(0, 0, 0, 0);
      continue;
    }
    grupo.push(caractere.charCodeAt(0) - 33);
    if (grupo.length === 5) {
      let valor = 0;
      for (const digito of grupo) valor = valor * 85 + digito;
      saida.push((valor >>> 24) & 0xff, (valor >>> 16) & 0xff, (valor >>> 8) & 0xff, valor & 0xff);
      grupo = [];
    }
  }
  if (grupo.length > 1) {
    const faltam = 5 - grupo.length;
    for (let i = 0; i < faltam; i += 1) grupo.push(84);
    let valor = 0;
    for (const digito of grupo) valor = valor * 85 + digito;
    const bytes = [(valor >>> 24) & 0xff, (valor >>> 16) & 0xff, (valor >>> 8) & 0xff, valor & 0xff];
    saida.push(...bytes.slice(0, 4 - faltam));
  }
  return Uint8Array.from(saida);
}

/**
 * O preditor PNG, que a tabela `xref` comprimida e os `ObjStm` usam. Sem
 * isto, o conteúdo sai embaralhado e parece um arquivo corrompido.
 */
function desfazerPreditor(
  dados: Uint8Array,
  doc: Documento,
  parms: Map<string, ObjetoPdf>,
): Uint8Array {
  const preditor = doc.numero(parms.get('Predictor')) ?? 1;
  if (preditor < 2) return dados;
  const cores = doc.numero(parms.get('Colors')) ?? 1;
  const bits = doc.numero(parms.get('BitsPerComponent')) ?? 8;
  const colunas = doc.numero(parms.get('Columns')) ?? 1;
  const bytesPorPixel = Math.max(1, Math.ceil((cores * bits) / 8));
  const porLinha = Math.ceil((cores * bits * colunas) / 8);
  if (preditor === 2) return dados; // TIFF: raro, e inofensivo deixar passar

  const linhas = Math.floor(dados.length / (porLinha + 1));
  const saida = new Uint8Array(linhas * porLinha);
  let anterior = new Uint8Array(porLinha);
  for (let l = 0; l < linhas; l += 1) {
    const tipo = dados[l * (porLinha + 1)]!;
    const linha = dados.subarray(l * (porLinha + 1) + 1, (l + 1) * (porLinha + 1));
    const atual = new Uint8Array(porLinha);
    for (let i = 0; i < porLinha; i += 1) {
      const cru = linha[i] ?? 0;
      const esquerda = i >= bytesPorPixel ? atual[i - bytesPorPixel]! : 0;
      const cima = anterior[i]!;
      const diagonal = i >= bytesPorPixel ? anterior[i - bytesPorPixel]! : 0;
      let valor: number;
      switch (tipo) {
        case 0: valor = cru; break;
        case 1: valor = cru + esquerda; break;
        case 2: valor = cru + cima; break;
        case 3: valor = cru + ((esquerda + cima) >> 1); break;
        case 4: {
          const p = esquerda + cima - diagonal;
          const pa = Math.abs(p - esquerda);
          const pb = Math.abs(p - cima);
          const pc = Math.abs(p - diagonal);
          valor = cru + (pa <= pb && pa <= pc ? esquerda : pb <= pc ? cima : diagonal);
          break;
        }
        default: valor = cru;
      }
      atual[i] = valor & 0xff;
    }
    saida.set(atual, l * porLinha);
    anterior = atual;
  }
  return saida;
}
