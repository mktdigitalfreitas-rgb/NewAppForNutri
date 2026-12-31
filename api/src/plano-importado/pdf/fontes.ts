/**
 * De código de glifo para letra.
 *
 * Um PDF não guarda texto: guarda números que a fonte sabe desenhar. Ler o
 * arquivo sem traduzir esses números devolve coisas como `\u0003\u0048`, que
 * parecem lixo e levam a jurar que o arquivo é imagem. A tradução sai do
 * `/ToUnicode`, um mapa que o gerador embute justamente para que dê para
 * copiar o texto.
 *
 * Três casos, nesta ordem de confiança:
 *
 *  1. **`/ToUnicode`.** É o certo, e é o que Canva, Word e LaTeX escrevem.
 *  2. **Fonte simples com codificação conhecida** (`/WinAnsiEncoding`): um
 *     byte por código, e o byte É o caractere, com meia dúzia de exceções.
 *  3. **Nada disso.** Devolve-se o código como caractere e deixa-se o
 *     resultado parecer estranho — que é a verdade. Inventar letra num plano
 *     alimentar é pior do que admitir que não deu.
 */
import { LeitorPdf, latin1, type ObjetoPdf } from './objetos.js';
import type { Documento } from './documento.js';

export interface Fonte {
  /** Dois bytes por código (`Identity-H` e afins). */
  duplo: boolean;
  /**
   * A fonte é NEGRITO.
   *
   * Existe por um defeito concreto da transcrição: num plano cujos títulos
   * são negrito **do mesmo tamanho do corpo** — material feito em Canva, e é
   * comum —, reconhecer título só por tamanho não reconhece nenhum, e duas
   * variantes de dia inteiro viram uma só, com dois "CAFÉ DA MANHÃ" dentro.
   * Plano errado, e nenhum aviso.
   *
   * Sai de três lugares, nesta ordem: o nome da fonte (`Helvetica-Bold`,
   * `AAAAAA+Inter-SemiBold`), o `/FontWeight` do descritor, e o bit
   * `ForceBold` das `/Flags`. É informação do arquivo, não palpite.
   */
  negrito: boolean;
  /** Código → texto. */
  mapa: Map<number, string>;
  /**
   * Código → largura do glifo, em milésimos de em.
   *
   * **Sem isto o texto sai com espaço onde não há.** A primeira versão
   * estimava meia caixa por letra, e um `M` ocupa bem mais que isso: a
   * sobra virava "vão", e o leitor escrevia `M INIM O` onde o PDF diz
   * `MINIMO`. Numa frase de explicação isso é feio; num item de plano
   * alimentar — `2 colheres de sopa` — isso parte a medida caseira no meio e
   * estraga a transcrição. As larguras estão no próprio arquivo
   * (`/Widths`, `/W`), que é a única fonte que não chuta.
   */
  larguras: Map<number, number>;
  /** A largura de quem não está na tabela. */
  larguraPadrao: number;
}

/** As diferenças do WinAnsi em relação ao latin-1, nas posições 0x80–0x9F. */
const WINANSI: Record<number, string> = {
  0x80: '€', 0x82: '‚', 0x83: 'ƒ', 0x84: '„', 0x85: '…', 0x86: '†', 0x87: '‡',
  0x88: 'ˆ', 0x89: '‰', 0x8a: 'Š', 0x8b: '‹', 0x8c: 'Œ', 0x8e: 'Ž', 0x91: '‘',
  0x92: '’', 0x93: '“', 0x94: '”', 0x95: '•', 0x96: '–', 0x97: '—', 0x98: '˜',
  0x99: '™', 0x9a: 'š', 0x9b: '›', 0x9c: 'œ', 0x9e: 'ž', 0x9f: 'Ÿ',
};

export async function carregarFonte(
  doc: Documento,
  dicionario: Map<string, ObjetoPdf>,
): Promise<Fonte> {
  const codificacao = doc.nome(dicionario.get('Encoding'));
  const subtipo = doc.nome(dicionario.get('Subtype'));
  const duplo =
    subtipo === 'Type0' ||
    codificacao === 'Identity-H' ||
    codificacao === 'Identity-V' ||
    Boolean(doc.lista(dicionario.get('DescendantFonts')));

  const mapa = new Map<number, string>();
  const larguras = new Map<number, number>();
  let larguraPadrao = duplo ? 1000 : 500;

  const nomeDaFonte = doc.nome(dicionario.get('BaseFont')) ?? '';
  let negrito = /bold|black|heavy|semibold|demibold|[-,]bd\b/i.test(nomeDaFonte);

  const paraUnicode = doc.resolver(dicionario.get('ToUnicode'));
  if (paraUnicode?.tipo === 'fluxo') {
    try {
      interpretarCMap(latin1(await doc.conteudoDoFluxo(paraUnicode)), mapa);
    } catch {
      // Um `/ToUnicode` quebrado não derruba a página: cai no caso 2 ou 3.
    }
  }

  if (mapa.size === 0 && !duplo) {
    for (let codigo = 32; codigo <= 255; codigo += 1) {
      mapa.set(codigo, WINANSI[codigo] ?? String.fromCharCode(codigo));
    }
    // `/Differences`: o gerador remapeou posições à mão.
    const dicCodificacao = doc.dicionario(dicionario.get('Encoding'));
    const diferencas = doc.lista(dicCodificacao?.get('Differences'));
    if (diferencas) {
      let codigo = 0;
      for (const item of diferencas) {
        const resolvido = doc.resolver(item);
        if (resolvido?.tipo === 'numero') codigo = resolvido.valor;
        else if (resolvido?.tipo === 'nome') {
          const letra = doGlifo(resolvido.valor);
          if (letra) mapa.set(codigo, letra);
          codigo += 1;
        }
      }
    }
  }

  // ---------------------------------------------------------------------
  // As larguras

  const descritor = doc.dicionario(dicionario.get('FontDescriptor'));
  const faltante = doc.numero(descritor?.get('MissingWidth'));
  if (faltante !== undefined) larguraPadrao = faltante;

  // O descritor é mais confiável que o nome, quando existe: um subconjunto
  // embutido pode se chamar `AAAAAA+Font1` e ainda assim ser negrito.
  const peso = doc.numero(descritor?.get('FontWeight'));
  if (peso !== undefined && peso >= 600) negrito = true;
  const bandeiras = doc.numero(descritor?.get('Flags'));
  // Bit 19 (`ForceBold`) na contagem da norma, que começa em 1.
  if (bandeiras !== undefined && (bandeiras & (1 << 18)) !== 0) negrito = true;

  const primeiro = doc.numero(dicionario.get('FirstChar'));
  const tabela = doc.lista(dicionario.get('Widths'));
  if (primeiro !== undefined && tabela) {
    tabela.forEach((item, i) => {
      const largura = doc.numero(item);
      if (largura !== undefined) larguras.set(primeiro + i, largura);
    });
  }

  /**
   * Type0: as larguras moram na fonte descendente, em `/W`, num formato de
   * duas formas — `c [w1 w2 …]` e `c1 c2 w`. E `/DW` é o padrão (1000).
   */
  const descendentes = doc.lista(dicionario.get('DescendantFonts'));
  const descendente = doc.dicionario(descendentes?.[0]);
  if (descendente) {
    const padrao = doc.numero(descendente.get('DW'));
    if (padrao !== undefined) larguraPadrao = padrao;
    const w = doc.lista(descendente.get('W')) ?? [];
    let i = 0;
    while (i < w.length) {
      const primeiroCodigo = doc.numero(w[i]);
      const seguinte = doc.resolver(w[i + 1]);
      if (primeiroCodigo === undefined || !seguinte) break;
      if (seguinte.tipo === 'lista') {
        seguinte.itens.forEach((item, posicao) => {
          const largura = doc.numero(item);
          if (largura !== undefined) larguras.set(primeiroCodigo + posicao, largura);
        });
        i += 2;
      } else {
        const ultimoCodigo = doc.numero(w[i + 1]);
        const largura = doc.numero(w[i + 2]);
        if (ultimoCodigo === undefined || largura === undefined) break;
        // Um intervalo largo demais é arquivo torto; não vale encher a memória.
        const ate = Math.min(ultimoCodigo, primeiroCodigo + 65_535);
        for (let c = primeiroCodigo; c <= ate; c += 1) larguras.set(c, largura);
        i += 3;
      }
    }
  }

  return { duplo, negrito, mapa, larguras, larguraPadrao };
}

/**
 * Nome de glifo → letra, só para o que aparece em `/Differences` de texto em
 * português. `uniXXXX` cobre o resto.
 */
function doGlifo(nome: string): string | undefined {
  const uni = /^uni([0-9A-Fa-f]{4})$/.exec(nome);
  if (uni) return String.fromCharCode(Number.parseInt(uni[1]!, 16));
  const tabela: Record<string, string> = {
    space: ' ', period: '.', comma: ',', colon: ':', semicolon: ';', hyphen: '-',
    parenleft: '(', parenright: ')', slash: '/', percent: '%', bullet: '•',
    endash: '–', emdash: '—', quotesingle: "'", quotedbl: '"', exclam: '!',
    question: '?', plus: '+', equal: '=', aacute: 'á', acircumflex: 'â',
    atilde: 'ã', agrave: 'à', ccedilla: 'ç', eacute: 'é', ecircumflex: 'ê',
    iacute: 'í', oacute: 'ó', ocircumflex: 'ô', otilde: 'õ', uacute: 'ú',
  };
  if (tabela[nome]) return tabela[nome];
  if (/^[A-Za-z]$/.test(nome)) return nome;
  return undefined;
}

/**
 * Lê `beginbfchar`/`beginbfrange` de um CMap `/ToUnicode`.
 *
 * O destino pode ser mais de um código UTF-16 (ligaturas, acento composto),
 * por isso o valor do mapa é `string` e não `number`.
 */
export function interpretarCMap(fonte: string, mapa: Map<number, string>): void {
  const leitor = new LeitorPdf(Uint8Array.from(fonte, (c) => c.charCodeAt(0) & 0xff));
  const pilha: ObjetoPdf[] = [];

  while (!leitor.fim) {
    const antes = leitor.posicao;
    const objeto = leitor.ler();
    if (objeto) {
      pilha.push(objeto);
      if (pilha.length > 400) pilha.splice(0, pilha.length - 400);
      continue;
    }
    leitor.posicao = antes;
    const operador = leitor.palavra();
    if (operador === 'endbfchar') {
      for (let i = 0; i + 1 < pilha.length; i += 2) {
        const de = pilha[i]!;
        const para = pilha[i + 1]!;
        if (de.tipo === 'texto' && para.tipo === 'texto') {
          mapa.set(numeroBE(de.bytes), utf16be(para.bytes));
        }
      }
      pilha.length = 0;
    } else if (operador === 'endbfrange') {
      for (let i = 0; i + 2 < pilha.length; i += 3) {
        const inicio = pilha[i]!;
        const fim = pilha[i + 1]!;
        const destino = pilha[i + 2]!;
        if (inicio.tipo !== 'texto' || fim.tipo !== 'texto') continue;
        const de = numeroBE(inicio.bytes);
        const ate = numeroBE(fim.bytes);
        if (ate < de || ate - de > 65_535) continue;
        if (destino.tipo === 'texto') {
          const base = utf16be(destino.bytes);
          const ultimo = base.charCodeAt(base.length - 1);
          for (let c = de; c <= ate; c += 1) {
            mapa.set(
              c,
              base.slice(0, -1) + String.fromCharCode(ultimo + (c - de)),
            );
          }
        } else if (destino.tipo === 'lista') {
          destino.itens.forEach((item, posicao) => {
            if (item.tipo === 'texto') mapa.set(de + posicao, utf16be(item.bytes));
          });
        }
      }
      pilha.length = 0;
    } else if (
      operador === 'beginbfchar' ||
      operador === 'beginbfrange' ||
      operador === 'begincidrange' ||
      operador === 'endcmap'
    ) {
      pilha.length = 0;
    }
  }
}

const numeroBE = (bytes: Uint8Array): number =>
  bytes.reduce((total, byte) => total * 256 + byte, 0);

function utf16be(bytes: Uint8Array): string {
  if (bytes.length === 1) return String.fromCharCode(bytes[0]!);
  let texto = '';
  for (let i = 0; i + 1 < bytes.length; i += 2) {
    texto += String.fromCharCode(bytes[i]! * 256 + bytes[i + 1]!);
  }
  if (bytes.length % 2 === 1) texto += String.fromCharCode(bytes[bytes.length - 1]!);
  return texto;
}

/** Os códigos de glifo de uma cadeia, do jeito que a fonte os lê. */
export function codigos(fonte: Fonte | undefined, bytes: Uint8Array): number[] {
  if (fonte?.duplo) {
    const saida: number[] = [];
    for (let i = 0; i + 1 < bytes.length; i += 2) saida.push(bytes[i]! * 256 + bytes[i + 1]!);
    if (bytes.length % 2 === 1) saida.push(bytes[bytes.length - 1]!);
    return saida;
  }
  return [...bytes];
}

/** Traduz os bytes de um `Tj` usando a fonte corrente. */
export function decodificar(fonte: Fonte | undefined, bytes: Uint8Array): string {
  if (!fonte) return latin1(bytes);
  let texto = '';
  for (const codigo of codigos(fonte, bytes)) {
    const letra = fonte.mapa.get(codigo);
    if (letra !== undefined) texto += letra;
    else if (!fonte.duplo) texto += String.fromCharCode(codigo);
  }
  return texto;
}

/** O avanço da cadeia, em frações de em (multiplicar pelo corpo da fonte). */
export function avanco(fonte: Fonte | undefined, bytes: Uint8Array): number {
  if (!fonte) return bytes.length * 0.5;
  let total = 0;
  for (const codigo of codigos(fonte, bytes)) {
    total += (fonte.larguras.get(codigo) ?? fonte.larguraPadrao) / 1000;
  }
  return total;
}
