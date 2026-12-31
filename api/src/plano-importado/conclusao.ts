/**
 * O segundo PDF: a EXPLICAÇÃO do plano, que o dono quer atrás de um botão
 * "Conclusão" — separada das refeições, nunca misturada com elas.
 *
 * ===========================================================================
 * Por que separada
 * ===========================================================================
 *
 * São usos diferentes. O plano se consulta todo dia, na hora de comer, com
 * fome e pressa. A explicação se lê uma vez e se relê quando bate a dúvida
 * de por que a dieta é assim ("por que só 2022 kcal?", "por que tanta
 * proteína?"). Jogar a justificativa do déficit calórico no meio do café da
 * manhã atrapalha as duas leituras.
 *
 * ===========================================================================
 * O que dá para ler, e o que não dá
 * ===========================================================================
 *
 * No exemplo real, o texto corrido (meta de água, justificativa do déficit)
 * está como TEXTO e sai inteiro. **Os macros, não**: eles estão dentro de um
 * gráfico, que é imagem. 2022 kcal, 46,3 g de lipídios, 252,6 g de
 * carboidratos, 145 g de proteínas e 46,8 g de fibra são pixels, e nenhuma
 * leitura de texto os alcança.
 *
 * Então eles saem quando estão escritos e ficam em branco quando não estão —
 * com o aviso de que não estavam, para a nutricionista digitar. O que não se
 * faz é inventar: um número de caloria errado no plano de alguém é pior que
 * um campo vazio, porque o campo vazio a pessoa vê.
 */
import { esconderNumerosDeDieta } from '../lib/numeros-de-dieta.js';
import { lerCabecalho, type CabecalhoDoDocumento } from './cabecalho.js';
import type { Linha } from './colunas.js';

export interface ConclusaoDoPlano {
  /** Meta diária de água, em mililitros. */
  aguaMl: number | null;
  kcal: number | null;
  proteinaG: number | null;
  carboidratoG: number | null;
  lipidioG: number | null;
  fibraG: number | null;
  /** O texto corrido, em parágrafos, como estava no PDF. */
  paragrafos: string[];
  /** O que o PDF não entregou, em português, para a pessoa completar. */
  faltando: string[];
}

/**
 * `165.0` é cento e sessenta e cinco, não mil seiscentos e cinquenta.
 *
 * Tirar todo ponto antes de converter — que era a primeira versão — lia
 * "Proteínas: 165.0g" como 1650 g de proteína. Num plano alimentar, um macro
 * dez vezes maior não é um arredondamento: é um documento que a nutricionista
 * vai conferir e descobrir que o importador não sabe ler número.
 *
 * A regra: com vírgula, ela é o decimal e o ponto é milhar (padrão daqui);
 * sem vírgula, o ponto só é milhar quando separa grupos de três dígitos
 * exatos (`2.450`), e é decimal em qualquer outro caso (`165.0`, `38.25`).
 */
const numero = (texto: string): number => {
  const limpo = texto.trim();
  if (limpo.includes(',')) return Number(limpo.replace(/\./g, '').replace(',', '.'));
  if (/^\d{1,3}(\.\d{3})+$/.test(limpo)) return Number(limpo.replace(/\./g, ''));
  return Number(limpo);
};

/** `3.5 LITROS`, `3,5 L`, `3500 ml`, `2 litros por dia`. */
function lerAgua(texto: string): number | null {
  const litros = /(\d+(?:[.,]\d+)?)\s*(?:l\b|litros?\b)/i.exec(texto);
  if (litros) {
    const valor = Number(litros[1]!.replace(',', '.'));
    if (valor > 0 && valor < 20) return Math.round(valor * 1000);
  }
  const ml = /(\d{3,5})\s*ml\b/i.exec(texto);
  if (ml) return Number(ml[1]);
  return null;
}

/**
 * Um macro escrito em qualquer das formas que aparecem na prática:
 * `Proteínas 145.0g`, `PROTEINA: 145 g`, `145 g de proteína`.
 */
function lerMacro(linhas: string[], nomes: string[]): number | null {
  const padraoNomes = nomes.join('|');
  for (const linha of linhas) {
    // `[^\d\n]{0,24}?` entre o nome e o número para alcançar "Fibra
    // ALIMENTAR: 38.2g" e "Proteína TOTAL 165 g" — o rótulo raramente vem
    // colado no valor.
    const depois = new RegExp(
      `(?:${padraoNomes})[^\\d\\n]{0,24}?(\\d+(?:[.,]\\d+)?)\\s*g\\b`,
      'i',
    );
    const antes = new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*g\\b[^.\\n]{0,20}?(?:${padraoNomes})`, 'i');
    const casa = depois.exec(linha) ?? antes.exec(linha);
    if (casa) return numero(casa[1]!);
  }
  return null;
}

function lerKcal(linhas: string[]): number | null {
  for (const linha of linhas) {
    const casa =
      /(\d{3,5}(?:[.,]\d+)?)\s*(?:kcal|calorias?)\b/i.exec(linha) ??
      /(?:valor\s+energ\w*|calorias?)\s*[:\-]?\s*(\d{3,5}(?:[.,]\d+)?)/i.exec(linha);
    if (!casa) continue;
    const valor = numero(casa[1]!);
    /**
     * O déficit também é escrito em kcal ("DEFICIT CALORICO DE 700KCAL"), e
     * tomá-lo pela meta seria um erro grosseiro e silencioso. Uma meta
     * diária abaixo de 800 kcal não existe num plano de consultório.
     */
    if (/d[eé]ficit|super[aá]vit|a\s*menos|a\s*mais/i.test(linha) && valor < 1200) continue;
    if (valor < 800 || valor > 7000) continue;
    return valor;
  }
  return null;
}

/**
 * O CABEÇALHO NÃO É EXPLICAÇÃO — e ele chega ao paciente se ninguém o tirar.
 *
 * O topo do documento traz a marca do consultório, o contato do profissional
 * e **o nome e a idade de quem o PDF diz ser**. Esse nome pode ser de outra
 * pessoa: os arquivos se chamam todos "plano.pdf", e importar o errado é o
 * erro mais provável do mundo real. Emendado no corpo da Conclusão, ele vira
 * texto que a paciente desta ficha lê na tela dela — dado pessoal de
 * terceiro entregue a quem não tem nada com isso.
 *
 * O corte é por FORMA, como tudo aqui: sai o que o leitor de cabeçalho já
 * reconheceu (nome, profissional, marca, contatos) e o que tem cara de
 * identificação (e-mail, "IDADE 34 anos"). O texto corrido não é tocado.
 */
function linhaDeCabecalho(texto: string, cabecalho: CabecalhoDoDocumento): boolean {
  const limpo = texto.trim();
  const iguais = [
    cabecalho.pacienteNoDocumento,
    cabecalho.profissional,
    cabecalho.consultorio,
    ...cabecalho.contatos,
  ].filter((valor): valor is string => Boolean(valor));
  if (iguais.some((valor) => valor.trim() === limpo)) return true;
  if (/[\w.+-]+@[\w-]+\.[\w.-]+/.test(limpo)) return true;
  if (/^\s*idade\b/i.test(limpo)) return true;
  // Uma linha que é SÓ o nome do paciente do documento, com rótulo colado
  // ("PACIENTE: Joana Ribeiro da Silva").
  if (
    cabecalho.pacienteNoDocumento &&
    limpo.length <= cabecalho.pacienteNoDocumento.length + 16 &&
    limpo.includes(cabecalho.pacienteNoDocumento)
  ) {
    return true;
  }
  return false;
}

export function lerConclusao(
  linhas: Linha[],
  cabecalho?: CabecalhoDoDocumento,
): ConclusaoDoPlano {
  const textos = linhas.map((linha) => linha.texto.trim()).filter((t) => t.length > 0);
  const doDocumento =
    cabecalho ?? lerCabecalho(linhas.filter((linha) => linha.pagina === 1).slice(0, 40));

  const aguaMl = textos.map(lerAgua).find((valor) => valor !== null) ?? null;
  const kcal = lerKcal(textos);
  const proteinaG = lerMacro(textos, ['prote[ií]na']);
  const carboidratoG = lerMacro(textos, ['carboidrato', 'carbo\\b', 'cho\\b']);
  const lipidioG = lerMacro(textos, ['lip[ií]dio', 'gordura']);
  const fibraG = lerMacro(textos, ['fibra']);

  /**
   * Os parágrafos: linhas de texto corrido emendadas quando a anterior não
   * terminou em pontuação. Um PDF quebra o parágrafo em linhas de desenho, e
   * mostrá-las como foram desenhadas deixa a leitura picotada na tela do
   * celular, que tem outra largura.
   */
  const paragrafos: string[] = [];
  const LINHA_DE_PARAGRAFO = 42;
  for (const texto of textos) {
    // Linha curtíssima ou que é só número solto não é parágrafo de texto.
    if (texto.length < 12) continue;
    // Nem o cabeçalho, que é identificação de terceiro e não explicação.
    if (linhaDeCabecalho(texto, doDocumento)) continue;
    const anterior = paragrafos[paragrafos.length - 1];
    /**
     * Emenda só o que É continuação: a linha anterior é LONGA e não terminou
     * em pontuação, ou seja, o parágrafo transbordou. Sem a exigência de
     * comprimento, o cabeçalho inteiro (nome do consultório, profissional,
     * paciente, idade — tudo curto e sem ponto final) era costurado no
     * primeiro parágrafo da explicação.
     */
    const continua =
      anterior !== undefined &&
      anterior.length >= LINHA_DE_PARAGRAFO &&
      !/[.!?:]$/.test(anterior);
    if (continua) {
      paragrafos[paragrafos.length - 1] = `${anterior} ${texto}`;
    } else {
      paragrafos.push(texto);
    }
  }

  const faltando: string[] = [];
  const emFalta: Array<[unknown, string]> = [
    [kcal, 'as calorias do dia'],
    [proteinaG, 'as proteínas'],
    [carboidratoG, 'os carboidratos'],
    [lipidioG, 'os lipídios'],
    [fibraG, 'as fibras'],
  ];
  const ausentes = emFalta.filter(([valor]) => valor === null).map(([, nome]) => nome);
  if (ausentes.length > 0) {
    faltando.push(
      `Não achei ${ausentes.join(', ')} escritos neste PDF. ` +
        'Nos planos desse formato esses números costumam estar dentro de um GRÁFICO, ' +
        'que é imagem — e imagem eu não leio. Digite-os à mão; deixá-los em branco ' +
        'é melhor do que eu chutar.',
    );
  }
  if (aguaMl === null) {
    faltando.push('Não achei a meta de água neste PDF.');
  }

  return {
    aguaMl,
    kcal,
    proteinaG,
    carboidratoG,
    lipidioG,
    fibraG,
    paragrafos: paragrafos.slice(0, 40),
    faltando,
  };
}

/**
 * A explicação SEM número de caloria e de macro, para o paciente cuja chave
 * `show_calories` está desligada.
 *
 * **Isto nasceu de um teste que pegou um vazamento real.** Os macros não
 * moram só nos campos numéricos: eles estão escritos no CORPO do documento
 * ("Valor energético: 2450 kcal", "DEFICIT CALORICO DE 700KCAL"). Esconder
 * os campos e devolver o texto inteiro entregaria pela porta dos fundos
 * exatamente o número que a nutricionista decidiu não mostrar àquela pessoa
 * — e essa decisão costuma ter nome clínico: transtorno alimentar,
 * contagem obsessiva, ansiedade com número.
 *
 * **Cai o número, e não o parágrafo** — e esta é uma correção, não o desenho
 * original. A primeira versão jogava fora todo parágrafo que citasse número,
 * e no texto real do dono isso apagava a justificativa inteira do déficit,
 * que é exatamente o que a pessoa abre esta tela para ler. Hoje o número vira
 * `—` e a frase fica: "CALCULADA A DIETA COM UM DEFICIT CALORICO DE —". O
 * paciente continua avisado de que houve corte, porque texto picotado sem
 * explicação parece defeito.
 */
export function textoSemNumeros(corpo: string | null): {
  texto: string | null;
  escondeuTrechos: boolean;
} {
  if (!corpo) return { texto: null, escondeuTrechos: false };
  const filtrado = esconderNumerosDeDieta(corpo);
  const aviso =
    'Alguns números de caloria e de macronutrientes não aparecem aqui, ' +
    'porque a sua nutricionista deixou os números desligados no seu aplicativo. ' +
    'Se quiser vê-los, fale com ela.';
  const texto = filtrado.escondeu ? `${filtrado.texto}\n\n${aviso}` : (filtrado.texto ?? '');
  return {
    texto: texto.trim().length > 0 ? texto.trim() : null,
    escondeuTrechos: filtrado.escondeu,
  };
}
