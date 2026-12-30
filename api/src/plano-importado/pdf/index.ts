/**
 * A porta de entrada do leitor de PDF: bytes → linhas na ordem de leitura.
 *
 * Aqui também mora a RECUSA HONESTA. Um PDF cujo miolo é imagem (digitalizado
 * no scanner, ou exportado como figura por um programa de desenho) não tem
 * texto nenhum para ler, e este leitor não faz reconhecimento óptico. A
 * tentação é devolver o que deu — duas ou três palavras do cabeçalho — e
 * chamar de plano. O resultado seria um rascunho quase vazio, que a
 * nutricionista aprovaria por engano num dia corrido. Então: detecta e
 * recusa, com uma frase que diz o que houve e o que fazer.
 */
import { Documento, PdfIlegivel } from './documento.js';
import { pedacosDaPagina } from './texto.js';
import { linhasDaPagina, type Linha } from '../colunas.js';

export { PdfIlegivel } from './documento.js';
export type { Linha } from '../colunas.js';

export interface PaginaLida {
  numero: number;
  linhas: Linha[];
  largura: number;
  altura: number;
  imagens: number;
  /** Quantos caracteres de texto de verdade a página entregou. */
  letras: number;
}

export interface PdfLido {
  paginas: PaginaLida[];
  /** Todas as linhas, página a página, já na ordem de leitura. */
  linhas: Linha[];
  /** `false` quando o miolo é imagem — ver `motivoSemTexto`. */
  temTexto: boolean;
  motivoSemTexto: string | null;
  /** Quanto tempo a leitura levou, em milissegundos. */
  ms: number;
}

/**
 * O piso de texto por página.
 *
 * Calibrado contra os dois arquivos reais do consultório que nos mandou o
 * exemplo: as páginas de miolo rasterizado entregaram 0, 14 e 16 caracteres
 * (só os títulos, que o programa de desenho deixou como texto), enquanto uma
 * página de plano com camada de texto entrega entre 1.200 e 2.600. Qualquer
 * valor entre 50 e 500 separaria os dois casos; 120 fica longe das duas
 * pontas.
 */
const LETRAS_MINIMAS_POR_PAGINA = 120;

export async function lerPdf(bytes: Uint8Array): Promise<PdfLido> {
  const comeco = Date.now();
  if (!pareceUmPdf(bytes)) {
    throw new PdfIlegivel('quebrado', 'Este arquivo não é um PDF.');
  }

  const documento = await Documento.abrir(bytes);
  const paginas: PaginaLida[] = [];
  const todas: Linha[] = [];

  const cruas = await documento.paginas();
  for (let i = 0; i < cruas.length; i += 1) {
    const pagina = cruas[i]!;
    const largura = Math.abs(pagina.caixa[2] - pagina.caixa[0]) || 612;
    const altura = Math.abs(pagina.caixa[3] - pagina.caixa[1]) || 792;
    const pedacos = await pedacosDaPagina(documento, pagina);
    const linhas = linhasDaPagina(pedacos, largura, i + 1);
    const letras = linhas.reduce((total, linha) => total + linha.texto.trim().length, 0);
    paginas.push({ numero: i + 1, linhas, largura, altura, imagens: pagina.imagens, letras });
    todas.push(...linhas);
  }

  const letras = paginas.reduce((total, pagina) => total + pagina.letras, 0);
  const media = paginas.length > 0 ? letras / paginas.length : 0;
  const temTexto = media >= LETRAS_MINIMAS_POR_PAGINA;
  const temImagemGrande = paginas.some((pagina) => pagina.imagens > 0);

  return {
    paginas,
    linhas: todas,
    temTexto,
    motivoSemTexto: temTexto ? null : frasePorQueNaoDeu(letras, paginas.length, temImagemGrande),
    ms: Date.now() - comeco,
  };
}

function frasePorQueNaoDeu(letras: number, paginas: number, comImagem: boolean): string {
  const quanto =
    letras === 0
      ? 'não achei nenhum texto dentro dele'
      : `achei só ${letras} ${letras === 1 ? 'letra' : 'letras'} em ${paginas} ${
          paginas === 1 ? 'página' : 'páginas'
        }`;
  const causa = comImagem
    ? 'As páginas são imagens — ou o PDF foi digitalizado num scanner, ou foi exportado como figura (é o que alguns programas de desenho fazem por padrão).'
    : 'As páginas não trazem uma camada de texto.';
  return (
    `Não consigo ler este PDF: ${quanto}. ${causa} ` +
    'Esta versão transcreve só PDF com texto selecionável — se você consegue ' +
    'selecionar e copiar as palavras abrindo o arquivo, eu consigo ler. ' +
    'Peça ao autor o arquivo em PDF de texto (no Canva, "Baixar → PDF para ' +
    'impressão" costuma resolver) ou use "Montar o plano à mão".'
  );
}

function pareceUmPdf(bytes: Uint8Array): boolean {
  // O `%PDF-` pode vir depois de algum lixo no começo; a norma permite.
  const limite = Math.min(bytes.length, 1024);
  for (let i = 0; i + 4 < limite; i += 1) {
    if (
      bytes[i] === 0x25 && bytes[i + 1] === 0x50 && bytes[i + 2] === 0x44 &&
      bytes[i + 3] === 0x46 && bytes[i + 4] === 0x2d
    ) {
      return true;
    }
  }
  return false;
}
