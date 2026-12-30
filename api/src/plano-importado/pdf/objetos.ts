/**
 * O suficiente de PDF para achar o texto, e nada além.
 *
 * ---------------------------------------------------------------------------
 * Por que escrito à mão, e não uma biblioteca
 * ---------------------------------------------------------------------------
 *
 * A API roda numa função de borda em Deno, carregada a partir de um módulo
 * único vindo do Storage. Nesse arranjo, cada biblioteca nova é um endereço
 * `npm:` que precisa ser declarado à mão no arquivo da função, baixado na
 * partida a frio e resolvido sem mapa de importações. O `pdfjs-dist` tem
 * alguns megabytes, traz trabalhador em segundo plano e tela; o `unpdf`
 * embute o `pdfjs`. Pagar isso na partida a frio de TODA requisição — não só
 * das importações, que são raras — para extrair texto de um PDF de quatro
 * páginas é o negócio errado.
 *
 * O que precisamos é pequeno e estável desde 1993: objetos indiretos,
 * `FlateDecode`, a árvore de páginas, os operadores de texto e o `ToUnicode`.
 * São ~600 linhas sem dependência nenhuma, que rodam igual em Node e em Deno
 * porque só usam `Uint8Array`, `TextDecoder` e `DecompressionStream`.
 *
 * ---------------------------------------------------------------------------
 * O que NÃO está aqui, de propósito
 * ---------------------------------------------------------------------------
 *
 * Criptografia (PDF protegido por senha), `LZWDecode`, `CCITTFaxDecode`,
 * JBIG2, fontes Type3 e qualquer coisa de desenho. PDF protegido e filtro
 * desconhecido viram "não consegui ler", com a frase honesta — nunca plano
 * vazio.
 */

export type ObjetoPdf =
  | { tipo: 'numero'; valor: number }
  | { tipo: 'texto'; bytes: Uint8Array }
  | { tipo: 'nome'; valor: string }
  | { tipo: 'bool'; valor: boolean }
  | { tipo: 'nulo' }
  | { tipo: 'lista'; itens: ObjetoPdf[] }
  | { tipo: 'dicionario'; entradas: Map<string, ObjetoPdf> }
  | { tipo: 'fluxo'; entradas: Map<string, ObjetoPdf>; inicio: number; fim: number }
  | { tipo: 'referencia'; numero: number; geracao: number };

const ESPACO = new Set([0x00, 0x09, 0x0a, 0x0c, 0x0d, 0x20]);
const DELIMITADOR = new Set([0x28, 0x29, 0x3c, 0x3e, 0x5b, 0x5d, 0x7b, 0x7d, 0x2f, 0x25]);

const ehEspaco = (b: number): boolean => ESPACO.has(b);
const ehDelimitador = (b: number): boolean => DELIMITADOR.has(b);
const ehRegular = (b: number): boolean => !ehEspaco(b) && !ehDelimitador(b);

/**
 * O leitor de objetos.
 *
 * Trabalha sobre os bytes crus e devolve a árvore. Nenhuma resolução de
 * referência acontece aqui — `Documento` cuida disso, porque só ele sabe
 * onde cada objeto mora.
 */
export class LeitorPdf {
  posicao = 0;

  constructor(readonly bytes: Uint8Array) {}

  get fim(): boolean {
    return this.posicao >= this.bytes.length;
  }

  /** Pula espaços e comentários (`% até o fim da linha`). */
  pularBrancos(): void {
    while (this.posicao < this.bytes.length) {
      const b = this.bytes[this.posicao]!;
      if (ehEspaco(b)) {
        this.posicao += 1;
      } else if (b === 0x25) {
        while (this.posicao < this.bytes.length && this.bytes[this.posicao] !== 0x0a) {
          this.posicao += 1;
        }
      } else {
        return;
      }
    }
  }

  /** A próxima sequência de bytes regulares, como texto latin-1. */
  palavra(): string {
    this.pularBrancos();
    const comeco = this.posicao;
    while (this.posicao < this.bytes.length && ehRegular(this.bytes[this.posicao]!)) {
      this.posicao += 1;
    }
    if (this.posicao === comeco) {
      // Delimitador solitário: consome um byte para o laço nunca travar.
      this.posicao += 1;
    }
    return latin1(this.bytes.subarray(comeco, this.posicao));
  }

  espiar(quantos = 1): string {
    return latin1(this.bytes.subarray(this.posicao, this.posicao + quantos));
  }

  /**
   * Lê um objeto. `null` quando o que vem a seguir não é objeto (um operador
   * de conteúdo, por exemplo) — nesse caso a posição NÃO anda, e quem chamou
   * decide o que fazer.
   */
  ler(): ObjetoPdf | null {
    this.pularBrancos();
    if (this.fim) return null;
    const b = this.bytes[this.posicao]!;

    if (b === 0x2f) return { tipo: 'nome', valor: this.lerNome() };
    if (b === 0x28) return { tipo: 'texto', bytes: this.lerTextoEntreParenteses() };
    if (b === 0x5b) return this.lerLista();
    if (b === 0x3c) {
      if (this.bytes[this.posicao + 1] === 0x3c) return this.lerDicionarioOuFluxo();
      return { tipo: 'texto', bytes: this.lerTextoHexadecimal() };
    }
    if (b === 0x5d || b === 0x3e || b === 0x29 || b === 0x7b || b === 0x7d) return null;

    const marca = this.posicao;
    const palavra = this.palavra();
    if (palavra === 'true') return { tipo: 'bool', valor: true };
    if (palavra === 'false') return { tipo: 'bool', valor: false };
    if (palavra === 'null') return { tipo: 'nulo' };

    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(palavra)) {
      // `12 0 R` é uma referência; `12 0` são dois números. Só dá para saber
      // olhando adiante, e desfazendo se não for.
      if (/^\d+$/.test(palavra)) {
        const volta = this.posicao;
        const geracao = this.palavra();
        if (/^\d+$/.test(geracao)) {
          const talvezR = this.posicao;
          if (this.palavra() === 'R') {
            return { tipo: 'referencia', numero: Number(palavra), geracao: Number(geracao) };
          }
          this.posicao = talvezR;
        }
        this.posicao = volta;
      }
      return { tipo: 'numero', valor: Number(palavra) };
    }

    this.posicao = marca;
    return null;
  }

  lerNome(): string {
    this.posicao += 1; // a barra
    const partes: number[] = [];
    while (this.posicao < this.bytes.length && ehRegular(this.bytes[this.posicao]!)) {
      const b = this.bytes[this.posicao]!;
      if (b === 0x23 && this.posicao + 2 < this.bytes.length) {
        const hex = latin1(this.bytes.subarray(this.posicao + 1, this.posicao + 3));
        const valor = Number.parseInt(hex, 16);
        if (!Number.isNaN(valor)) {
          partes.push(valor);
          this.posicao += 3;
          continue;
        }
      }
      partes.push(b);
      this.posicao += 1;
    }
    return latin1(Uint8Array.from(partes));
  }

  /** `(texto)`, com escapes e parênteses aninhados. */
  lerTextoEntreParenteses(): Uint8Array {
    this.posicao += 1;
    const saida: number[] = [];
    let profundidade = 1;
    while (this.posicao < this.bytes.length) {
      const b = this.bytes[this.posicao]!;
      this.posicao += 1;
      if (b === 0x5c) {
        const seguinte = this.bytes[this.posicao];
        if (seguinte === undefined) break;
        this.posicao += 1;
        switch (seguinte) {
          case 0x6e: saida.push(0x0a); break;
          case 0x72: saida.push(0x0d); break;
          case 0x74: saida.push(0x09); break;
          case 0x62: saida.push(0x08); break;
          case 0x66: saida.push(0x0c); break;
          case 0x0a: break; // barra no fim da linha: continuação
          case 0x0d:
            if (this.bytes[this.posicao] === 0x0a) this.posicao += 1;
            break;
          default:
            if (seguinte >= 0x30 && seguinte <= 0x37) {
              let octal = seguinte - 0x30;
              for (let i = 0; i < 2; i += 1) {
                const d = this.bytes[this.posicao];
                if (d === undefined || d < 0x30 || d > 0x37) break;
                octal = octal * 8 + (d - 0x30);
                this.posicao += 1;
              }
              saida.push(octal & 0xff);
            } else {
              saida.push(seguinte);
            }
        }
        continue;
      }
      if (b === 0x28) profundidade += 1;
      if (b === 0x29) {
        profundidade -= 1;
        if (profundidade === 0) break;
      }
      saida.push(b);
    }
    return Uint8Array.from(saida);
  }

  /** `<4a6f>`. Um dígito sobrando vira o byte alto, como manda a norma. */
  lerTextoHexadecimal(): Uint8Array {
    this.posicao += 1;
    const digitos: string[] = [];
    while (this.posicao < this.bytes.length) {
      const b = this.bytes[this.posicao]!;
      this.posicao += 1;
      if (b === 0x3e) break;
      const c = String.fromCharCode(b);
      if (/[0-9a-fA-F]/.test(c)) digitos.push(c);
    }
    if (digitos.length % 2 === 1) digitos.push('0');
    const saida = new Uint8Array(digitos.length / 2);
    for (let i = 0; i < saida.length; i += 1) {
      saida[i] = Number.parseInt(`${digitos[i * 2]}${digitos[i * 2 + 1]}`, 16);
    }
    return saida;
  }

  lerLista(): ObjetoPdf {
    this.posicao += 1;
    const itens: ObjetoPdf[] = [];
    while (this.posicao < this.bytes.length) {
      this.pularBrancos();
      if (this.bytes[this.posicao] === 0x5d) {
        this.posicao += 1;
        break;
      }
      const item = this.ler();
      if (item === null) {
        this.posicao += 1;
        continue;
      }
      itens.push(item);
    }
    return { tipo: 'lista', itens };
  }

  lerDicionarioOuFluxo(): ObjetoPdf {
    this.posicao += 2;
    const entradas = new Map<string, ObjetoPdf>();
    while (this.posicao < this.bytes.length) {
      this.pularBrancos();
      if (this.bytes[this.posicao] === 0x3e && this.bytes[this.posicao + 1] === 0x3e) {
        this.posicao += 2;
        break;
      }
      if (this.bytes[this.posicao] !== 0x2f) {
        // Lixo dentro do dicionário: pula em vez de travar.
        const antes = this.posicao;
        if (this.ler() === null) this.posicao = antes + 1;
        continue;
      }
      const chave = this.lerNome();
      const valor = this.ler();
      entradas.set(chave, valor ?? { tipo: 'nulo' });
    }

    const marca = this.posicao;
    this.pularBrancos();
    if (latin1(this.bytes.subarray(this.posicao, this.posicao + 6)) === 'stream') {
      this.posicao += 6;
      if (this.bytes[this.posicao] === 0x0d) this.posicao += 1;
      if (this.bytes[this.posicao] === 0x0a) this.posicao += 1;
      const inicio = this.posicao;
      const declarado = entradas.get('Length');
      let fim = -1;
      if (declarado?.tipo === 'numero' && inicio + declarado.valor <= this.bytes.length) {
        const candidato = inicio + declarado.valor;
        // O `/Length` mente com frequência (e é sempre indireto em arquivos
        // montados aos pedaços). Só se confia nele quando o `endstream` está
        // onde ele promete.
        const depois = latin1(this.bytes.subarray(candidato, candidato + 20)).trimStart();
        if (depois.startsWith('endstream')) fim = candidato;
      }
      if (fim < 0) fim = procurar(this.bytes, 'endstream', inicio);
      if (fim < 0) fim = this.bytes.length;
      this.posicao = Math.min(this.bytes.length, fim + 'endstream'.length);
      return { tipo: 'fluxo', entradas, inicio, fim: recuarFimDeLinha(this.bytes, inicio, fim) };
    }
    this.posicao = marca;
    return { tipo: 'dicionario', entradas };
  }
}

/** O `\r\n` que antecede `endstream` não faz parte do fluxo. */
function recuarFimDeLinha(bytes: Uint8Array, inicio: number, fim: number): number {
  let corte = fim;
  if (corte > inicio && bytes[corte - 1] === 0x0a) corte -= 1;
  if (corte > inicio && bytes[corte - 1] === 0x0d) corte -= 1;
  return corte;
}

export function latin1(bytes: Uint8Array): string {
  let texto = '';
  const passo = 0x8000;
  for (let i = 0; i < bytes.length; i += passo) {
    texto += String.fromCharCode(...bytes.subarray(i, i + passo));
  }
  return texto;
}

/** Acha a primeira ocorrência de um texto ASCII nos bytes, a partir de `de`. */
export function procurar(bytes: Uint8Array, alvo: string, de = 0): number {
  const agulha = Uint8Array.from(alvo, (c) => c.charCodeAt(0));
  const limite = bytes.length - agulha.length;
  for (let i = Math.max(0, de); i <= limite; i += 1) {
    let bate = true;
    for (let j = 0; j < agulha.length; j += 1) {
      if (bytes[i + j] !== agulha[j]) {
        bate = false;
        break;
      }
    }
    if (bate) return i;
  }
  return -1;
}
