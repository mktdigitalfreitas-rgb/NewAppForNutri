/**
 * Os PDFs de exemplo da importação de plano — TODOS INVENTADOS.
 *
 * ---------------------------------------------------------------------------
 * Por que gerados, e não os arquivos reais
 * ---------------------------------------------------------------------------
 *
 * O dono mandou dois planos de verdade para servirem de exemplo. Eles trazem
 * nome, foto e idade de um paciente real, mais telefone e e-mail do
 * nutricionista. Este repositório é público. Então os arquivos reais ficam
 * fora dele, e o material de teste é construído aqui: mesma FORMA, nenhuma
 * pessoa.
 *
 * ---------------------------------------------------------------------------
 * Por que DOIS consultórios
 * ---------------------------------------------------------------------------
 *
 * Porque um exemplo só não prova que o leitor entende o formato — prova que
 * ele decorou o exemplo. O plano pode vir de outra clínica (provavelmente o
 * mesmo programa, consultórios diferentes), então os dois arquivos trocam
 * tudo que é da marca e mantêm só o que é da forma:
 *
 *   • marca, profissional, telefone, e-mail e paciente diferentes;
 *   • horários diferentes;
 *   • QUATRO variantes num, DUAS no outro;
 *   • um tem SOBREMESA e o outro tem "Notas";
 *   • as colunas começam em `x` diferentes.
 *
 * Um leitor que dependa de posição absoluta, de logotipo ou da palavra
 * "OPÇÃO" passa no primeiro e quebra no segundo. É esse o teste.
 *
 * O terceiro arquivo é um PDF de MIOLO EM IMAGEM, que é o estado dos dois
 * exemplos reais (exportados por programa de desenho) e precisa ser recusado
 * com uma frase honesta, nunca transcrito como plano vazio.
 *
 * Uso: node scripts/gerar-pdfs-de-exemplo.mjs
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DESTINO = path.join(RAIZ, 'test', 'pdfs');

// ---------------------------------------------------------------------------
// Um escritor de PDF do tamanho da necessidade

/** Latin-1/WinAnsi, que é o que a fonte base do PDF entende. */
function paraWinAnsi(texto) {
  const trocas = { '–': '\x96', '—': '\x97', '•': '\x95', '“': '\x93', '”': '\x94', '’': '\x92' };
  let saida = '';
  for (const caractere of texto) {
    const trocado = trocas[caractere] ?? caractere;
    const codigo = trocado.charCodeAt(0);
    saida += codigo <= 0xff ? trocado : '?';
  }
  return saida;
}

const escapar = (texto) => paraWinAnsi(texto).replace(/([\\()])/g, '\\$1');

/**
 * Uma página: lista de `{ x, y, tamanho, negrito, texto }`, em pontos, com a
 * origem no canto inferior esquerdo (que é a do PDF).
 */
function fluxoDaPagina(pedacos) {
  let corpo = '';
  for (const pedaco of pedacos) {
    const fonte = pedaco.negrito ? '/FB' : '/FR';
    corpo += `BT ${fonte} ${pedaco.tamanho} Tf 1 0 0 1 ${pedaco.x.toFixed(2)} ${pedaco.y.toFixed(
      2,
    )} Tm (${escapar(pedaco.texto)}) Tj ET\n`;
  }
  return corpo;
}

function montarPdf(paginas, opcoes = {}) {
  const largura = opcoes.largura ?? 792;
  const altura = opcoes.altura ?? 612;
  const objetos = [];
  const adicionar = (corpo) => {
    objetos.push(corpo);
    return objetos.length; // o número do objeto, 1-based
  };

  const fonteRegular = adicionar(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  );
  const fonteNegrito = adicionar(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  );

  let imagem = null;
  if (opcoes.imagem) {
    // Uma imagem cinza de 8×8, sem comprimir: o suficiente para a página
    // declarar `/XObject /Image` e o leitor saber que ali há figura.
    const pixels = Buffer.alloc(8 * 8 * 3, 0xdd).toString('latin1');
    imagem = adicionar(
      `<< /Type /XObject /Subtype /Image /Width 8 /Height 8 /ColorSpace /DeviceRGB ` +
        `/BitsPerComponent 8 /Length ${pixels.length} >>\nstream\n${pixels}\nendstream`,
    );
  }

  const idsDasPaginas = [];
  const paginaRaiz = objetos.length + paginas.length * 2 + 1;

  for (const pedacos of paginas) {
    const conteudo = fluxoDaPagina(pedacos);
    const fluxo = adicionar(`<< /Length ${conteudo.length} >>\nstream\n${conteudo}endstream`);
    const recursos =
      `<< /Font << /FR ${fonteRegular} 0 R /FB ${fonteNegrito} 0 R >>` +
      (imagem ? ` /XObject << /Im0 ${imagem} 0 R >>` : '') +
      ' >>';
    const pagina = adicionar(
      `<< /Type /Page /Parent ${paginaRaiz} 0 R /MediaBox [0 0 ${largura} ${altura}] ` +
        `/Resources ${recursos} /Contents ${fluxo} 0 R >>`,
    );
    idsDasPaginas.push(pagina);
  }

  const paginasId = adicionar(
    `<< /Type /Pages /Kids [${idsDasPaginas.map((id) => `${id} 0 R`).join(' ')}] ` +
      `/Count ${idsDasPaginas.length} >>`,
  );
  if (paginasId !== paginaRaiz) {
    throw new Error(`a conta dos objetos saiu errada: ${paginasId} != ${paginaRaiz}`);
  }
  const catalogo = adicionar(`<< /Type /Catalog /Pages ${paginasId} 0 R >>`);

  let pdf = '%PDF-1.4\n';
  const deslocamentos = [];
  for (let i = 0; i < objetos.length; i += 1) {
    deslocamentos.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objetos[i]}\nendobj\n`;
  }
  const inicioXref = pdf.length;
  pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
  for (const deslocamento of deslocamentos) {
    pdf += `${String(deslocamento).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objetos.length + 1} /Root ${catalogo} 0 R >>\n`;
  pdf += `startxref\n${inicioXref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

// ---------------------------------------------------------------------------
// O desenho de um plano: cabeçalho, duas colunas, refeições recuadas

const CORPO = 8.5;
const ENTRELINHA = 12;

/**
 * Escreve uma coluna de plano e devolve os pedaços.
 *
 * O recuo é o que dá a estrutura, e é de propósito que ele seja diferente
 * nos dois arquivos: variante na margem, refeição um degrau à frente, seção
 * mais um, item mais um, e a continuação do item alinhada depois do
 * marcador.
 */
function desenharColuna({ x, topo, variante, refeicoes, degrau = 14, tamanhoDoTitulo = 15, colunas = 62 }) {
  const pedacos = [];
  let y = topo;
  pedacos.push({ x, y, tamanho: tamanhoDoTitulo, negrito: false, texto: variante });
  y -= tamanhoDoTitulo + 8;

  for (const refeicao of refeicoes) {
    if (refeicao.horario) {
      pedacos.push({ x, y, tamanho: CORPO, negrito: true, texto: refeicao.horario });
    }
    pedacos.push({ x: x + degrau * 2.6, y, tamanho: CORPO, negrito: true, texto: refeicao.nome });
    y -= ENTRELINHA;

    for (const bloco of refeicao.blocos) {
      if (bloco.secao) {
        pedacos.push({
          x: x + degrau * 2.6,
          y,
          tamanho: CORPO,
          negrito: true,
          texto: bloco.secao,
        });
        y -= ENTRELINHA;
      }
      for (const item of bloco.itens ?? []) {
        const partidas = quebrar(item, colunas);
        pedacos.push({ x: x + degrau * 3, y, tamanho: CORPO, negrito: false, texto: '\u2022' });
        pedacos.push({
          x: x + degrau * 3.6,
          y,
          tamanho: CORPO,
          negrito: false,
          texto: partidas[0],
        });
        y -= ENTRELINHA;
        for (const resto of partidas.slice(1)) {
          // A continuação fica MAIS recuada que o marcador: é por esse degrau
          // que o leitor sabe que a linha não começa um item novo.
          pedacos.push({ x: x + degrau * 3.6, y, tamanho: CORPO, negrito: false, texto: resto });
          y -= ENTRELINHA;
        }
      }
      for (const nota of bloco.notas ?? []) {
        for (const parte of quebrar(nota, colunas)) {
          pedacos.push({ x: x + degrau * 2.6, y, tamanho: CORPO, negrito: false, texto: parte });
          y -= ENTRELINHA;
        }
      }
    }
    y -= 4;
  }
  return pedacos;
}

/** Quebra o item em linhas, como qualquer editor faria. */
function quebrar(texto, colunas) {
  const palavras = texto.split(' ');
  const linhas = [];
  let atual = '';
  for (const palavra of palavras) {
    if (atual.length + palavra.length + 1 > colunas && atual.length > 0) {
      linhas.push(atual);
      atual = palavra;
    } else {
      atual = atual.length === 0 ? palavra : `${atual} ${palavra}`;
    }
  }
  if (atual.length > 0) linhas.push(atual);
  return linhas;
}

// ---------------------------------------------------------------------------
// Consultório A — quatro variantes, duas páginas, com SOBREMESA

const ARROZ =
  '2 escumadeiras m\u00e9dias cheias de arroz tipo 1 cozido (170 g) ou 4 colheres de arroz cheias, ' +
  'picada de batata-inglesa assada (240 g) ou 4 unidades pequenas de batata cozida (280 g) ou ' +
  '1 pegador de macarr\u00e3o cozido (110 g)';
const FRANGO =
  '100 gramas de peito de frango, sem pele, grelhado ou 100 gramas de carne magra ' +
  '(ac\u00e9m OU musculo OU file mignon OU patinho)';
const FRUTA =
  'UMA POR\u00c7\u00c3O DE FRUTA (1 ma\u00e7\u00e3 OU 1 banana OU 100g de mam\u00e3o OU 100g de mel\u00e3o OU ' +
  '2 rodelas de abacaxi OU 1 kiwi)';

const almocoA = {
  horario: '12:00',
  nome: 'ALMO\u00c7O',
  blocos: [
    {
      secao: 'ENTRADA',
      itens: [
        ARROZ,
        '12 colheres de sopa de feij\u00e3o carioca cozido (180 g)',
        FRANGO,
        '1 unidade de ovo de galinha (45 g)',
        'SALADA A VONTADE',
      ],
    },
    {
      secao: 'SOBREMESA',
      itens: [
        '2 colheres de sopa de doce de leite (38 g) ou 3 colheres de ch\u00e1 cheias de geleia de ' +
          'frutas (29 g) ou 1 unidade de chocolate ao leite (30 g)',
      ],
    },
  ],
};

function planoDoConsultorioA() {
  const cabecalho = [
    { x: 40, y: 560, tamanho: 20, negrito: true, texto: 'CL\u00cdNICA RAIZ' },
    { x: 40, y: 545, tamanho: 7, negrito: false, texto: 'NUTRI\u00c7\u00c3O E PERFORMANCE' },
    { x: 300, y: 560, tamanho: 9, negrito: false, texto: 'Dra. Helena Prado de Almeida' },
    { x: 300, y: 545, tamanho: 9, negrito: false, texto: 'helena@clinicaraiz.exemplo' },
    { x: 560, y: 560, tamanho: 9, negrito: false, texto: '+55 00 90000 0000' },
    { x: 560, y: 545, tamanho: 9, negrito: false, texto: 'CLINICA RAIZ' },
    { x: 40, y: 515, tamanho: 11, negrito: true, texto: 'INFORMA\u00c7\u00d5ES DO CLIENTE' },
    { x: 40, y: 495, tamanho: 9, negrito: true, texto: 'Joana Ribeiro da Silva' },
    { x: 300, y: 495, tamanho: 9, negrito: false, texto: 'IDADE 34 anos' },
    { x: 40, y: 465, tamanho: 11, negrito: true, texto: 'REFEI\u00c7\u00d5ES' },
  ];

  const pagina1 = [
    ...cabecalho,
    ...desenharColuna({
      x: 40,
      topo: 440,
      variante: 'DIA A DIA OP\u00c7\u00c3O 1',
      refeicoes: [
        {
          horario: '07:30',
          nome: 'CAF\u00c9 DA MANH\u00c3',
          blocos: [
            {
              itens: [
                '1 pao frances de p\u00e3o de sal (50 g) ou 2 fatias de p\u00e3o de forma integral (50 g) ' +
                  'ou 50 gramas de tapioca de goma',
                '2 unidades grandes de ovo, galinha, inteiro, cozido, mexido (122 g) ou 50 gramas ' +
                  'de pate de frango OU pate de atum (creme de ricota light OU requeij\u00e3o light)',
                '1 unidade de yakult (80 g)',
                FRUTA,
              ],
            },
          ],
        },
        almocoA,
      ],
    }),
    ...desenharColuna({
      x: 420,
      topo: 440,
      variante: 'DIA A DIA OP\u00c7\u00c3O 2',
      refeicoes: [
        {
          horario: '07:00',
          nome: 'CAF\u00c9 DA MANH\u00c3',
          blocos: [
            {
              itens: [
                '3 colheres de sopa cheias de aveia em flocos (45 g)',
                '3 colheres de chia',
                '2 unidades pequenas de iogurte natural (280 g)',
                FRUTA,
              ],
            },
          ],
        },
        { ...almocoA, horario: '12:30' },
      ],
    }),
  ];

  const pagina2 = [
    ...desenharColuna({
      x: 40,
      topo: 560,
      variante: '2 REFS (JEJUM)',
      tamanhoDoTitulo: 19,
      refeicoes: [
        {
          horario: '12:00',
          nome: 'ALMO\u00c7O',
          blocos: [
            {
              secao: 'ENTRADA',
              itens: [
                '4 escumadeiras m\u00e9dias cheias de arroz tipo 1 cozido (340 g) ou 8 colheres de ' +
                  'arroz cheias, picada de batata-inglesa assada (480 g)',
                '200 gramas de peito de frango, sem pele, grelhado',
                'SALADA A VONTADE',
              ],
            },
          ],
        },
        {
          horario: '16:00',
          nome: 'LANCHE DA TARDE',
          blocos: [
            {
              itens: [
                '8 fatias de p\u00e3o de forma industrializado (200 g)',
                '6 unidades de ovo de galinha (270 g)',
              ],
            },
            {
              secao: 'Notas',
              notas: ['Pode comer 3 p\u00e3es com ovo e 1 com doce de leite'],
            },
          ],
        },
      ],
    }),
    ...desenharColuna({
      x: 420,
      topo: 560,
      variante: 'DIA DE REF LIVRE',
      refeicoes: [
        {
          horario: '07:00',
          nome: 'CAF\u00c9 DA MANH\u00c3',
          blocos: [{ itens: ['1 unidade de yakult (80 g)', FRUTA] }],
        },
        {
          horario: '21:00',
          nome: 'JANTAR',
          blocos: [{ secao: 'ENTRADA', itens: ['REFEI\u00c7\u00c3O LIVRE !!!!!'] }],
        },
      ],
    }),
  ];

  return montarPdf([pagina1, pagina2]);
}

// ---------------------------------------------------------------------------
// Consultório B — outra marca, DUAS variantes, outros horários, outro recuo

function planoDoConsultorioB() {
  const cabecalho = [
    { x: 56, y: 566, tamanho: 16, negrito: true, texto: 'NUTRIVIDA CONSULT\u00d3RIO' },
    { x: 56, y: 550, tamanho: 9, negrito: false, texto: 'Dr. Caio Nogueira Esteves' },
    { x: 330, y: 566, tamanho: 9, negrito: false, texto: 'caio@nutrivida.exemplo' },
    { x: 330, y: 550, tamanho: 9, negrito: false, texto: '+55 00 98888 1111' },
    { x: 56, y: 522, tamanho: 10, negrito: true, texto: 'DADOS DO PACIENTE' },
    { x: 56, y: 506, tamanho: 9, negrito: true, texto: 'Marcos Antunes de Lima' },
    { x: 330, y: 506, tamanho: 9, negrito: false, texto: 'IDADE 41 anos' },
  ];

  const pagina = [
    ...cabecalho,
    ...desenharColuna({
      x: 56,
      topo: 470,
      degrau: 18,
      colunas: 56,
      tamanhoDoTitulo: 13,
      variante: 'PLANO DIA COMUM',
      refeicoes: [
        {
          horario: '06:45',
          nome: 'DESJEJUM',
          blocos: [
            {
              itens: [
                '1 x\u00edcara de caf\u00e9 com leite desnatado (200 ml)',
                '2 fatias de p\u00e3o integral (46 g) ou 1 tapioca m\u00e9dia (60 g)',
                '1 unidade de banana prata (86 g)',
              ],
            },
          ],
        },
        {
          horario: '11:30',
          nome: 'ALMO\u00c7O',
          blocos: [
            {
              secao: 'PRATO PRINCIPAL',
              itens: [
                '3 colheres de servir de arroz integral cozido (150 g) ou 2 batatas m\u00e9dias ' +
                  'cozidas (210 g)',
                '1 concha m\u00e9dia de feij\u00e3o preto (140 g)',
                '120 gramas de file de tilapia grelhado ou 120 gramas de patinho mo\u00eddo',
                'VERDURAS \u00c0 VONTADE',
              ],
            },
          ],
        },
        {
          horario: '19:40',
          nome: 'JANTAR',
          blocos: [
            {
              itens: ['1 prato fundo de sopa de legumes (350 ml)', '2 ovos cozidos (90 g)'],
            },
            { secao: 'Notas', notas: ['Evitar frituras nos dias de treino pesado.'] },
          ],
        },
      ],
    }),
    ...desenharColuna({
      x: 430,
      topo: 470,
      degrau: 18,
      colunas: 56,
      tamanhoDoTitulo: 13,
      variante: 'PLANO DIA DE TREINO',
      refeicoes: [
        {
          horario: '06:00',
          nome: 'PR\u00c9-TREINO',
          blocos: [
            {
              itens: [
                '1 unidade de banana com 1 colher de pasta de amendoim (110 g)',
                '1 dose de cafe\u00edna',
              ],
            },
          ],
        },
        {
          horario: '15:15',
          nome: 'LANCHE DA TARDE',
          blocos: [
            {
              itens: [
                '1 scoop de whey (30 g) ou 1 pote de iogurte grego natural (100 g)',
                'bater tudo com gelo',
              ],
            },
          ],
        },
      ],
    }),
  ];

  return montarPdf([pagina]);
}

// ---------------------------------------------------------------------------
// Consultório C — o plano que o reconhecimento por TAMANHO não enxerga
//
// Este arquivo existe por causa de quatro defeitos medidos, e cada linha dele
// aponta para um:
//
//  1. **Os títulos são negrito DO MESMO TAMANHO do corpo.** É o que sai de
//     material feito em Canva. Reconhecendo título só por tamanho, nenhum é
//     reconhecido: as duas variantes caem numa só e o dia fica com dois
//     "CAFÉ DA MANHÃ" dentro. Plano errado, sem nenhum aviso.
//  2. **Uma linha-rótulo ("Opção única") menos recuada que os itens.** Ela
//     fixava o recuo da refeição inteira e toda linha mais recuada virava
//     continuação: três itens colados num equivalente só, e com
//     `entendido: true`.
//  3. **Mililitro, numa observação.** "beber 500 ml de água" virava item de
//     500 g.
//  4. **Vírgula e barra ligando equivalentes**, que passavam caladas.
//
// Não há marcador de lista nenhum aqui — de propósito. Com marcador, achar o
// recuo dos itens é fácil; sem ele é que o leitor precisa se virar.

function planoDoConsultorioC() {
  const CORPO_C = 10;
  const MARGEM = 50;
  const RECUO_DO_ROTULO = 62;
  const RECUO_DO_ITEM = 78;
  const pedacos = [];
  let y = 770;
  const escrever = (texto, { x = MARGEM, negrito = false, tamanho = CORPO_C } = {}) => {
    pedacos.push({ x, y, tamanho, negrito, texto });
    y -= 16;
  };

  escrever('ESPA\u00c7O VIDA LEVE', { negrito: true });
  escrever('Dra. Let\u00edcia Moraes Quintana');
  escrever('contato@vidaleve.exemplo');
  y -= 8;
  escrever('DADOS DO PACIENTE', { negrito: true });
  escrever('Lucas Ferreira Campos', { negrito: true });
  escrever('IDADE 29 anos');
  y -= 14;

  // ---- Variante 1: título em NEGRITO, do tamanho do corpo.
  escrever('SEMANA A - DIA PADRAO', { negrito: true });
  escrever('07:00 CAFE DA MANHA', { negrito: true });
  // O rótulo que engolia a refeição: menos recuado que os itens.
  escrever('Opcao unica', { x: RECUO_DO_ROTULO });
  escrever('60 gramas de cuscuz', { x: RECUO_DO_ITEM });
  escrever('UMA PORCAO DE FRUTA (1 maca OU 1 banana OU 100g de mamao OU 1 kiwi)', {
    x: RECUO_DO_ITEM,
  });
  escrever('VERDURAS A VONTADE', { x: RECUO_DO_ITEM });
  escrever('Observacao: beber 500 ml de agua', { x: RECUO_DO_ITEM });
  y -= 10;

  // ---- Variante 2: mesmo título em negrito, mesmas refeições por nome.
  escrever('SEMANA B - DIA DE TREINO', { negrito: true });
  escrever('07:30 CAFE DA MANHA', { negrito: true });
  escrever('2 fatias de pao integral (46 g) / 1 tapioca media (60 g)', { x: RECUO_DO_ITEM });
  escrever('4 colheres de arroz cheias, picada de batata-inglesa assada (240 g)', {
    x: RECUO_DO_ITEM,
  });
  escrever('1 scoop de whey (30 g)', { x: RECUO_DO_ITEM });
  y -= 10;
  escrever('12:15 ALMOCO', { negrito: true });
  escrever('120 gramas de file de tilapia grelhado', { x: RECUO_DO_ITEM });
  escrever('SALADA A VONTADE', { x: RECUO_DO_ITEM });

  return montarPdf([pedacos], { largura: 595, altura: 842 });
}

// ---------------------------------------------------------------------------
// O PDF de miolo em imagem — o estado dos dois exemplos reais

function planoEmImagem() {
  // Só o título fica como texto, igual ao que o programa de desenho deixou
  // nos arquivos reais: o miolo inteiro virou figura.
  const pagina = [{ x: 40, y: 560, tamanho: 18, negrito: true, texto: 'DIA A DIA OP\u00c7\u00c3O 1' }];
  return montarPdf([pagina, [], []], { imagem: true });
}

// ---------------------------------------------------------------------------
// As EXPLICAÇÕES — o segundo PDF, que vira a "Conclusão"

/** Centraliza uma linha de texto corrido, como o original faz. */
function paragrafo(texto, y, largura = 100, x = 60) {
  return quebrar(texto, largura).map((parte, i) => ({
    x,
    y: y - i * 16,
    tamanho: 11,
    negrito: false,
    texto: parte,
  }));
}

/**
 * Como o arquivo real: o texto é texto, e os MACROS estão num gráfico —
 * aqui representado por uma imagem. É o caso que precisa produzir a frase
 * honesta "esses números estão numa imagem, digite-os à mão".
 */
function explicacaoSemMacros() {
  const pagina = [
    { x: 56, y: 566, tamanho: 16, negrito: true, texto: 'CL\u00cdNICA RAIZ' },
    { x: 56, y: 548, tamanho: 9, negrito: false, texto: 'Dra. Helena Prado de Almeida' },
    { x: 56, y: 520, tamanho: 9, negrito: true, texto: 'Joana Ribeiro da Silva' },
    { x: 330, y: 520, tamanho: 9, negrito: false, texto: 'IDADE 34 anos' },
    ...paragrafo('BEBER NO MINIMO 3.5 LITROS DE \u00c1GUA POR DIA.', 480),
    ...paragrafo(
      'CONSUMIR O M\u00c1XIMO DE VEGETAIS, LEGUMES E VERDURAS \u00c0 VONTADE POIS ESTES ' +
        'N\u00c3O POSSUEM CALORIAS NECESSARIAS PARA CONTABILIZA\u00c7\u00c3O, COM ISSO ' +
        'AJUDAM NA SACIEDADE E POR CONTA DAS FIBRAS TAMB\u00c9M AJUDAM NO FUNCIONAMENTO ' +
        'INTESTINAL.',
      450,
    ),
    ...paragrafo(
      'CONSIDERANDO ALTURA, SEXO, PESO, FATOR ATIVIDADE E IDADE FOI CALCULADA A DIETA COM ' +
        'UM DEFICIT CALORICO DE 700KCAL. A PROTEINA TEM FUN\u00c7\u00c3O DE MELHORAR A ' +
        'SINTESE PROTEICA QUE FACILITA A MANTER MASSA MUSCULAR. SEGUE TABELA DE CALORIAS ' +
        'BASEADA NAS INFORMA\u00c7\u00d5ES PASSADAS.',
      390,
    ),
  ];
  return montarPdf([pagina], { imagem: true });
}

/** O mesmo documento de outra clínica, com os macros ESCRITOS como texto. */
function explicacaoComMacros() {
  const pagina = [
    { x: 56, y: 566, tamanho: 16, negrito: true, texto: 'NUTRIVIDA CONSULT\u00d3RIO' },
    { x: 56, y: 548, tamanho: 9, negrito: false, texto: 'Dr. Caio Nogueira Esteves' },
    { x: 56, y: 520, tamanho: 9, negrito: true, texto: 'Marcos Antunes de Lima' },
    ...paragrafo('Meta de \u00e1gua: 3 litros por dia, distribu\u00eddos ao longo das horas.', 470),
    ...paragrafo(
      'O plano foi calculado para manuten\u00e7\u00e3o de massa magra durante a fase de ' +
        'treino. Ajuste as por\u00e7\u00f5es conforme a fome, mantendo as propor\u00e7\u00f5es.',
      440,
    ),
    { x: 60, y: 380, tamanho: 11, negrito: true, texto: 'Valor energ\u00e9tico: 2450 kcal' },
    { x: 60, y: 362, tamanho: 11, negrito: false, texto: 'Lip\u00eddios: 68.5g' },
    { x: 60, y: 344, tamanho: 11, negrito: false, texto: 'Carboidratos: 290.0g' },
    { x: 60, y: 326, tamanho: 11, negrito: false, texto: 'Prote\u00ednas: 165.0g' },
    { x: 60, y: 308, tamanho: 11, negrito: false, texto: 'Fibra alimentar: 38.2g' },
  ];
  return montarPdf([pagina]);
}

// ---------------------------------------------------------------------------

await mkdir(DESTINO, { recursive: true });
const arquivos = [
  ['plano-consultorio-a.pdf', planoDoConsultorioA()],
  ['plano-consultorio-b.pdf', planoDoConsultorioB()],
  ['plano-consultorio-c.pdf', planoDoConsultorioC()],
  ['plano-em-imagem.pdf', planoEmImagem()],
  ['explicacao-sem-macros.pdf', explicacaoSemMacros()],
  ['explicacao-com-macros.pdf', explicacaoComMacros()],
];
for (const [nome, bytes] of arquivos) {
  await writeFile(path.join(DESTINO, nome), bytes);
  console.log(`${path.join(DESTINO, nome)} — ${bytes.length} bytes`);
}
