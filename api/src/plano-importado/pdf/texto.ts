/**
 * O texto de uma página, COM AS COORDENADAS.
 *
 * ---------------------------------------------------------------------------
 * Por que coordenadas, e não só texto
 * ---------------------------------------------------------------------------
 *
 * **O plano é de duas colunas.** Num PDF, "coluna" não existe: existem
 * pedaços de texto com uma posição cada. A ordem em que eles aparecem no
 * arquivo é a ordem em que o programa os desenhou, e nenhum programa promete
 * que isso bate com a ordem de leitura. No exemplo real, o resultado de ler
 * na ordem do arquivo é o café da manhã da opção 1 intercalado com o almoço
 * da opção 2 — duas dietas diferentes misturadas numa só, item a item. Num
 * plano alimentar isso não é um defeito de formatação: é a comida errada.
 *
 * Então cada pedaço sai daqui com `x` e `y`, e quem monta a leitura
 * (`../colunas.ts`) decide a ordem olhando a página, não o arquivo.
 *
 * ---------------------------------------------------------------------------
 * O que é interpretado
 * ---------------------------------------------------------------------------
 *
 * Só o que move ou escreve texto: `BT`/`ET`, `Tf`, `Td`, `TD`, `Tm`, `T*`,
 * `TL`, `Tj`, `TJ`, `'`, `"`, e `cm`/`q`/`Q` para a matriz da página. O resto
 * dos operadores é pulado. Formas, cores e imagens não dizem nada sobre o
 * texto.
 */
import { LeitorPdf, type ObjetoPdf } from './objetos.js';
import { avanco, carregarFonte, codigos, decodificar, type Fonte } from './fontes.js';
import type { Documento, Pagina } from './documento.js';

export interface Pedaco {
  texto: string;
  /** Canto esquerdo, em pontos, na origem do PDF (y cresce para CIMA). */
  x: number;
  y: number;
  /** Tamanho da fonte já com a escala da matriz. */
  tamanho: number;
  /** Largura aproximada, para saber se dois pedaços estão colados. */
  largura: number;
  /** A fonte do pedaço é negrito. É sinal de título onde o tamanho não é. */
  negrito: boolean;
}

type Matriz = [number, number, number, number, number, number];

const IDENTIDADE: Matriz = [1, 0, 0, 1, 0, 0];

const multiplicar = (a: Matriz, b: Matriz): Matriz => [
  a[0] * b[0] + a[1] * b[2],
  a[0] * b[1] + a[1] * b[3],
  a[2] * b[0] + a[3] * b[2],
  a[2] * b[1] + a[3] * b[3],
  a[4] * b[0] + a[5] * b[2] + b[4],
  a[4] * b[1] + a[5] * b[3] + b[5],
];

export async function pedacosDaPagina(doc: Documento, pagina: Pagina): Promise<Pedaco[]> {
  const fontes = new Map<string, Fonte>();
  for (const [nome, dicionario] of pagina.fontes) {
    fontes.set(nome, await carregarFonte(doc, dicionario));
  }

  const leitor = new LeitorPdf(pagina.conteudo);
  const pilha: ObjetoPdf[] = [];
  const saida: Pedaco[] = [];

  const pilhaDeEstados: Matriz[] = [];
  let ctm: Matriz = IDENTIDADE;
  let matrizDeTexto: Matriz = IDENTIDADE;
  let matrizDaLinha: Matriz = IDENTIDADE;
  let fonteAtual: Fonte | undefined;
  let tamanhoDaFonte = 12;
  let entrelinha = 0;
  let espacoEntreCaracteres = 0;
  let espacoEntrePalavras = 0;
  let escalaHorizontal = 1;

  const numeros = (quantos: number): number[] => {
    const valores = pilha
      .slice(-quantos)
      .map((item) => (item.tipo === 'numero' ? item.valor : 0));
    while (valores.length < quantos) valores.unshift(0);
    return valores;
  };

  const escrever = (bytes: Uint8Array): void => {
    const texto = decodificar(fonteAtual, bytes);
    const final = multiplicar(matrizDeTexto, ctm);
    const escala = Math.hypot(final[0], final[1]) || 1;
    const tamanho = tamanhoDaFonte * escala;

    /**
     * O avanço, pelas MÉTRICAS DA FONTE — não por estimativa.
     *
     * Com meia caixa por letra (a primeira versão), um `M` avançava menos do
     * que ocupa, a sobra virava "vão" e o leitor escrevia `M INIM O` onde o
     * PDF diz `MINIMO`. Num item de plano, isso parte `2 colheres de sopa`
     * no meio. A conta certa é a da norma: largura do glifo, mais o espaço
     * entre caracteres, mais o espaço entre palavras em cada código 32,
     * tudo vezes a escala horizontal.
     */
    const quantos = codigos(fonteAtual, bytes);
    const espacos = fonteAtual?.duplo
      ? 0
      : quantos.filter((codigo) => codigo === 32).length;
    const avancoEmTexto =
      (avanco(fonteAtual, bytes) * tamanhoDaFonte +
        quantos.length * espacoEntreCaracteres +
        espacos * espacoEntrePalavras) *
      escalaHorizontal;

    if (texto.length > 0) {
      saida.push({
        texto,
        x: final[4],
        y: final[5],
        tamanho,
        largura: avancoEmTexto * escala,
        negrito: fonteAtual?.negrito ?? false,
      });
    }
    matrizDeTexto = multiplicar([1, 0, 0, 1, avancoEmTexto, 0], matrizDeTexto);
  };

  const novaLinha = (deslocamentoX: number, deslocamentoY: number): void => {
    matrizDaLinha = multiplicar([1, 0, 0, 1, deslocamentoX, deslocamentoY], matrizDaLinha);
    matrizDeTexto = matrizDaLinha;
  };

  let voltas = 0;
  while (!leitor.fim && voltas < 2_000_000) {
    voltas += 1;
    const antes = leitor.posicao;
    const objeto = leitor.ler();
    if (objeto) {
      pilha.push(objeto);
      if (pilha.length > 64) pilha.splice(0, pilha.length - 64);
      continue;
    }
    leitor.posicao = antes;
    const operador = leitor.palavra();
    if (operador.length === 0) break;

    switch (operador) {
      case 'q':
        pilhaDeEstados.push(ctm);
        break;
      case 'Q':
        ctm = pilhaDeEstados.pop() ?? IDENTIDADE;
        break;
      case 'cm': {
        const [a, b, c, d, e, f] = numeros(6);
        ctm = multiplicar([a!, b!, c!, d!, e!, f!], ctm);
        break;
      }
      case 'BT':
        matrizDeTexto = IDENTIDADE;
        matrizDaLinha = IDENTIDADE;
        break;
      case 'ET':
        break;
      case 'Tf': {
        const tamanho = pilha[pilha.length - 1];
        const nome = pilha[pilha.length - 2];
        if (tamanho?.tipo === 'numero') tamanhoDaFonte = tamanho.valor;
        if (nome?.tipo === 'nome') fonteAtual = fontes.get(nome.valor);
        break;
      }
      case 'TL':
        entrelinha = numeros(1)[0]!;
        break;
      case 'Tc':
        espacoEntreCaracteres = numeros(1)[0]!;
        break;
      case 'Tw':
        espacoEntrePalavras = numeros(1)[0]!;
        break;
      case 'Tz':
        escalaHorizontal = (numeros(1)[0] ?? 100) / 100;
        break;
      case 'Td': {
        const [dx, dy] = numeros(2);
        novaLinha(dx!, dy!);
        break;
      }
      case 'TD': {
        const [dx, dy] = numeros(2);
        entrelinha = -dy!;
        novaLinha(dx!, dy!);
        break;
      }
      case 'Tm': {
        const [a, b, c, d, e, f] = numeros(6);
        matrizDaLinha = [a!, b!, c!, d!, e!, f!];
        matrizDeTexto = matrizDaLinha;
        break;
      }
      case 'T*':
        novaLinha(0, -entrelinha);
        break;
      case 'Tj': {
        const item = pilha[pilha.length - 1];
        if (item?.tipo === 'texto') escrever(item.bytes);
        break;
      }
      case "'": {
        novaLinha(0, -entrelinha);
        const item = pilha[pilha.length - 1];
        if (item?.tipo === 'texto') escrever(item.bytes);
        break;
      }
      case '"': {
        const item = pilha[pilha.length - 1];
        const palavras = pilha[pilha.length - 3];
        const caracteres = pilha[pilha.length - 2];
        if (palavras?.tipo === 'numero') espacoEntrePalavras = palavras.valor;
        if (caracteres?.tipo === 'numero') espacoEntreCaracteres = caracteres.valor;
        novaLinha(0, -entrelinha);
        if (item?.tipo === 'texto') escrever(item.bytes);
        break;
      }
      case 'TJ': {
        const item = pilha[pilha.length - 1];
        if (item?.tipo !== 'lista') break;
        for (const parte of item.itens) {
          if (parte.tipo === 'texto') {
            escrever(parte.bytes);
          } else if (parte.tipo === 'numero') {
            /**
             * O número do `TJ` é um recuo em milésimos de em. Ele é o que
             * separa palavras em muitos geradores — inclusive o deste plano,
             * que escreve `[(ESCUMADEIRA)-250(DE)-250(ARROZ)]`. Ignorá-lo
             * gruda tudo: "ESCUMADEIRADEARROZ".
             */
            const recuo = (-parte.valor / 1000) * tamanhoDaFonte * escalaHorizontal;
            matrizDeTexto = multiplicar([1, 0, 0, 1, recuo, 0], matrizDeTexto);
            if (recuo > tamanhoDaFonte * 0.12) {
              const final = multiplicar(matrizDeTexto, ctm);
              saida.push({
                texto: ' ',
                x: final[4],
                y: final[5],
                tamanho: 0,
                largura: 0,
                negrito: false,
              });
            }
          }
        }
        break;
      }
      default:
        // Operador que não move nem escreve texto. A pilha é limpa para que
        // os operandos dele não sejam lidos como operandos do próximo.
        pilha.length = 0;
        continue;
    }
    pilha.length = 0;
  }

  return saida;
}
