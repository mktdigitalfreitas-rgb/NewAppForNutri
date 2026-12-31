/**
 * De pedaços soltos para LINHAS NA ORDEM DE LEITURA.
 *
 * ---------------------------------------------------------------------------
 * O problema, que é o primeiro a quebrar tudo
 * ---------------------------------------------------------------------------
 *
 * O plano vem em duas colunas. A ordem em que os pedaços de texto aparecem
 * dentro do PDF é a ordem em que o programa os desenhou, e ela não é a ordem
 * de leitura: no exemplo real, ler na ordem do arquivo entrega o café da
 * manhã da "OPÇÃO 1" intercalado com o almoço da "OPÇÃO 2". Duas dietas
 * diferentes misturadas item a item — e isso não é formatação torta, é
 * comida errada no prato de alguém.
 *
 * A solução tem três passos, e nenhum deles olha para a marca do
 * consultório: junta pedaços em linhas por `y`, descobre se a página está
 * partida ao meio procurando uma FAIXA VERTICAL VAZIA, e devolve coluna da
 * esquerda inteira, depois a da direita.
 *
 * ---------------------------------------------------------------------------
 * Por que faixa vazia, e não "metade da largura"
 * ---------------------------------------------------------------------------
 *
 * Porque a próxima clínica vai mandar um PDF com as colunas em outro lugar,
 * ou com uma coluna só, ou com um cabeçalho que atravessa as duas. Cortar na
 * metade acerta este arquivo e erra o seguinte. Uma faixa sem nenhuma letra,
 * do topo à base da área de texto, é uma propriedade da página — não do
 * desenho de quem a fez.
 */
import type { Pedaco } from './pdf/texto.js';

export interface Linha {
  texto: string;
  /** Esquerda do primeiro pedaço, em pontos. */
  x: number;
  /** Linha de base, em pontos (y do PDF: cresce para cima). */
  y: number;
  /** O maior tamanho de fonte da linha — é UM dos sinais de título. */
  tamanho: number;
  /**
   * A linha é toda em negrito.
   *
   * Vale `true` só quando TODO pedaço com letra está em negrito: um "ou" em
   * negrito no meio de um item não faz do item um título. É o sinal que
   * sustenta o reconhecimento quando o título tem o tamanho do corpo — o
   * caso do material feito em Canva, onde só o peso da fonte distingue.
   */
  negrito: boolean;
  /** 0 = coluna única ou da esquerda; 1 = a da direita; e assim por diante. */
  coluna: number;
  pagina: number;
}

/**
 * Junta pedaços cuja linha de base é praticamente a mesma.
 *
 * A tolerância acompanha o tamanho da fonte: num texto de 9 pt, 2 pt de
 * diferença ainda é a mesma linha; num título de 28 pt, não.
 */
export function agruparEmLinhas(pedacos: Pedaco[], pagina: number): Linha[] {
  const vivos = pedacos.filter((p) => p.texto.trim().length > 0 || p.texto === ' ');
  if (vivos.length === 0) return [];

  const ordenados = [...vivos].sort((a, b) => b.y - a.y || a.x - b.x);
  const grupos: Pedaco[][] = [];
  for (const pedaco of ordenados) {
    const ultimo = grupos[grupos.length - 1];
    const referencia = ultimo?.[0];
    const tolerancia = Math.max(1.5, (referencia?.tamanho ?? pedaco.tamanho) * 0.45);
    if (referencia && Math.abs(referencia.y - pedaco.y) <= tolerancia) ultimo!.push(pedaco);
    else grupos.push([pedaco]);
  }

  const saida: Linha[] = [];
  for (const grupo of grupos) {
    const porX = [...grupo].sort((a, b) => a.x - b.x);
    /**
     * Um VÃO ENORME na mesma altura não é espaço: são dois textos
     * diferentes, lado a lado. Acontece no cabeçalho ("Joana Ribeiro da
     * Silva" à esquerda, "IDADE 34 anos" no meio da página) e grudá-los numa
     * linha só estragava a leitura dos dois — o nome ficava com dígitos
     * dentro e deixava de parecer nome.
     */
    let atual: Pedaco[] = [];
    const fechar = (): void => {
      if (atual.length === 0) return;
      let texto = '';
      let anterior: Pedaco | undefined;
      for (const pedaco of atual) {
        if (anterior) {
          const vao = pedaco.x - (anterior.x + anterior.largura);
          const caixa = Math.max(anterior.tamanho, pedaco.tamanho) || 10;
          if (vao > caixa * 0.25 && !texto.endsWith(' ') && !pedaco.texto.startsWith(' ')) {
            texto += ' ';
          }
        }
        texto += pedaco.texto;
        anterior = pedaco;
      }
      const limpo = texto.replace(/\s+/g, ' ').trim();
      if (limpo.length > 0) {
        const comLetra = atual.filter((p) => /[\p{L}\p{N}]/u.test(p.texto));
        saida.push({
          texto: limpo,
          x: atual[0]!.x,
          y: atual[0]!.y,
          tamanho: Math.max(...atual.map((p) => p.tamanho)),
          negrito: comLetra.length > 0 && comLetra.every((p) => p.negrito),
          coluna: 0,
          pagina,
        });
      }
      atual = [];
    };

    for (const pedaco of porX) {
      const anterior = atual[atual.length - 1];
      if (anterior) {
        const vao = pedaco.x - (anterior.x + anterior.largura);
        const caixa = Math.max(anterior.tamanho, pedaco.tamanho) || 10;
        if (vao > caixa * 6) fechar();
      }
      atual.push(pedaco);
    }
    fechar();
  }
  return saida;
}

/**
 * Acha a faixa vertical vazia que parte a página, se houver.
 *
 * **Roda sobre os PEDAÇOS, antes de eles virarem linhas** — e essa ordem é
 * todo o conserto. Na primeira versão as linhas eram montadas primeiro, e
 * dois textos lado a lado na mesma altura viravam uma linha só: o título
 * `DIA A DIA OPÇÃO 1` saía grudado em `DIA A DIA OPÇÃO 2`, e o almoço de uma
 * variante entrava na outra. Quando se mede a ocupação da página antes de
 * juntar nada, a faixa vazia entre as colunas ainda existe para ser achada.
 *
 * Devolve o `x` do corte, ou `null` quando a página é de coluna única. Só
 * aceita o corte quando OS DOIS LADOS têm conteúdo de verdade: um parágrafo
 * estreito no canto esquerdo não é uma coluna.
 */
interface Segmento {
  y: number;
  x0: number;
  x1: number;
}

/**
 * Pedaços vizinhos da MESMA linha de base, colados num trecho só.
 *
 * Isto não é a montagem das linhas — é o passo anterior, e existe porque a
 * detecção de coluna precisa saber *por onde o texto passa*, e um gerador
 * pode emitir cada palavra como um pedaço separado. Contando pedaços soltos,
 * um parágrafo de largura total vira oitenta pedacinhos, nenhum deles
 * atravessando o meio da página — e um texto corrido passaria por duas
 * colunas. Foi o que aconteceu com o PDF de explicação do exemplo real.
 *
 * A emenda só acontece quando o vão é pequeno (duas caixas de fonte). Um
 * corredor entre colunas é muito maior que isso, então ele sobrevive.
 */
function segmentos(pedacos: Pedaco[]): Segmento[] {
  const vivos = pedacos
    .filter((p) => p.texto.trim().length > 0)
    .sort((a, b) => b.y - a.y || a.x - b.x);
  const saida: Segmento[] = [];
  let atual: Segmento | null = null;
  let corpoAtual = 10;
  for (const pedaco of vivos) {
    const mesmaLinha =
      atual !== null && Math.abs(atual.y - pedaco.y) <= Math.max(1.5, pedaco.tamanho * 0.45);
    const perto = atual !== null && pedaco.x - atual.x1 <= Math.max(corpoAtual, pedaco.tamanho) * 2;
    if (atual && mesmaLinha && perto) {
      atual.x1 = Math.max(atual.x1, pedaco.x + pedaco.largura);
      corpoAtual = Math.max(corpoAtual, pedaco.tamanho);
      continue;
    }
    atual = { y: pedaco.y, x0: pedaco.x, x1: pedaco.x + pedaco.largura };
    corpoAtual = pedaco.tamanho;
    saida.push(atual);
  }
  return saida;
}

export function corteEntreColunas(pedacos: Pedaco[], largura: number): number | null {
  const trechos = segmentos(pedacos);
  if (trechos.length < 8) return null;

  /**
   * ---------------------------------------------------------------------
   * O corte sai das MARGENS ESQUERDAS, conferido pelas travessias
   * ---------------------------------------------------------------------
   *
   * Uma coluna é um conjunto de linhas que COMEÇAM no mesmo lugar. Os
   * recuos variam um pouco (refeição, seção, item), mas ficam todos numa
   * faixa estreita; entre uma coluna e a seguinte há um salto grande e
   * vazio. Esse salto é a assinatura mais estável de um texto em colunas, e
   * é a única que não depende de quanto cada linha é comprida.
   *
   * Duas tentativas anteriores falharam, e as duas vale guardar:
   *
   *  - **"Onde não há tinta", na página inteira.** O CABEÇALHO atravessa as
   *    duas colunas — nome, telefone e e-mail do consultório numa faixa
   *    larga no topo — e tapa o corredor do começo ao fim. A página vira
   *    coluna única e as duas dietas se misturam. É o plano real.
   *  - **"A faixa vazia mais larga, tolerando N travessias".** Numa coluna
   *    com itens de comprimentos diferentes, o trecho onde só duas ou três
   *    linhas chegam — o FIM da coluna da esquerda — é mais largo que o
   *    corredor de verdade. O corte caía dentro do texto.
   *
   * Aqui os candidatos são os saltos entre margens esquerdas, e vence o que
   * tiver MENOS linhas passando por cima dele; entre empates, o maior salto.
   * Travessia zero é o caso normal; uma ou duas é o cabeçalho, e só.
   */
  const margens = [...new Set(trechos.map((t) => Math.round(t.x0)))].sort((a, b) => a - b);
  const saltoMinimo = largura * 0.08;

  interface Candidato {
    corte: number;
    travessias: number;
    salto: number;
  }
  const candidatos: Candidato[] = [];

  for (let i = 1; i < margens.length; i += 1) {
    const anterior = margens[i - 1]!;
    const comeco = margens[i]!;
    const salto = comeco - anterior;
    if (salto < saltoMinimo) continue;

    // O corte fica colado na margem da coluna da direita: tudo que começa
    // ali é dela, e nada que comece antes pode passar por cima.
    const corte = comeco - 1;
    if (corte < largura * 0.2 || corte > largura * 0.8) continue;

    const esquerda = trechos.filter((t) => t.x1 <= corte);
    const direita = trechos.filter((t) => t.x0 >= corte);
    if (esquerda.length < 4 || direita.length < 4) continue;

    const travessias = trechos.filter((t) => t.x0 < corte && t.x1 > corte).length;
    // Mais que isso não é cabeçalho, é texto: o corte estaria no meio dele.
    if (travessias > Math.max(2, Math.floor(trechos.length * 0.1))) continue;

    candidatos.push({ corte, travessias, salto });
  }

  if (candidatos.length === 0) return null;
  candidatos.sort((a, b) => a.travessias - b.travessias || b.salto - a.salto);
  return candidatos[0]!.corte;
}

/**
 * A página inteira, em linhas, na ordem em que um humano a lê.
 *
 * Os pedaços são repartidos em colunas ANTES de virarem linhas, e cada
 * coluna é agrupada por conta própria. É isso que impede que dois textos à
 * mesma altura, em dietas diferentes, virem a mesma linha.
 *
 * O que ATRAVESSA o corte — um cabeçalho largo, um título de página — fica
 * numa faixa à parte, na frente, em ordem vertical. É o que o olho faz.
 */
export function linhasDaPagina(pedacos: Pedaco[], largura: number, pagina: number): Linha[] {
  const corte = corteEntreColunas(pedacos, largura);
  if (corte === null) {
    return agruparEmLinhas(pedacos, pagina).sort((a, b) => b.y - a.y || a.x - b.x);
  }

  const atravessa = (p: Pedaco): boolean => p.x < corte && p.x + p.largura > corte;
  const largos = pedacos.filter(atravessa);
  const esquerda = pedacos.filter((p) => !atravessa(p) && p.x < corte);
  const direita = pedacos.filter((p) => !atravessa(p) && p.x >= corte);

  const porY = (a: Linha, b: Linha): number => b.y - a.y || a.x - b.x;
  return [
    ...agruparEmLinhas(largos, pagina).map((l) => ({ ...l, coluna: 0 })).sort(porY),
    ...agruparEmLinhas(esquerda, pagina).map((l) => ({ ...l, coluna: 1 })).sort(porY),
    ...agruparEmLinhas(direita, pagina).map((l) => ({ ...l, coluna: 2 })).sort(porY),
  ];
}
