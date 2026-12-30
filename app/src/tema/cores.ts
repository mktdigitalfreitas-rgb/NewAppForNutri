import { useContext } from 'react';
import { useColorScheme } from 'react-native';
import { ContextoDeTema, type NomeDeTema } from './contexto';
import { marca } from './marca';

/**
 * Cor, em três camadas (padrão W3C de design tokens):
 *
 *   referência → `paleta`, valores crus, sem papel
 *   semântica  → `claro` / `escuro`, um papel por chave
 *   componente → dentro de cada componente de `ui/`
 *
 * Nenhum componente escreve valor cru; nenhuma tela escreve cor nenhuma.
 * Todos os números de contraste citados aqui estão medidos em `docs/DESIGN.md`.
 */

const paleta = {
  // Verdes da marca
  verde600: marca.corPrincipal,
  verde400: marca.corPrincipalEscuro,
  verde050: '#E8F3EC',
  verde950: '#17291F',

  // Quente
  terra600: marca.corAcento,
  terra400: marca.corAcentoEscuro,
  terra050: '#FBF0E4',
  terra950: '#2B1E12',

  // Neutros claros
  neve: '#FFFFFF',
  /** Bisel do aparelho desenhado no modo telefone. Decorativo, de propósito fraco. */
  biselClaro: '#CBD5CE',
  bruma: '#F4F7F5',
  brumaVerde: '#EAF4EE',
  nevoa: '#F2F4F2',
  linha: '#E3E8E4',
  linhaForte: '#7E8C85',
  tinta: '#101A14',
  tintaFraca: '#55635B',
  tintaApagada: '#64736B',

  // Neutros escuros
  breu: '#0C1210',
  biselEscuro: '#232A26',
  breuVerde: '#101A16',
  grafite: '#151B18',
  grafiteClaro: '#1E2420',
  linhaEscura: '#28302C',
  linhaForteEscura: '#5F6D65',
  giz: '#E9F0EB',
  gizFraco: '#A3B0A7',
  gizApagado: '#8A9890',

  // Orientação (nunca punição — ver The No-Blame Red Rule em DESIGN.md)
  ambar600: '#7A5D10',
  ambar400: '#E3BE62',
  ambar050: '#FBF4E2',
  ambar950: '#2B2411',
  terracota600: '#B4451F',
  terracota400: '#F08A62',
  terracota050: '#FBEDE7',
  terracota950: '#2E1A12',

  // Aurora — lavagem de fundo, baixa saturação
  auroraMenta: '#CFE9DC',
  auroraAgua: '#DCEBF2',
  auroraAreia: '#F3E6D6',
  auroraMentaNoite: '#15302A',
  auroraAguaNoite: '#172A33',
  auroraAreiaNoite: '#2E2318',
  // Sem `as const`: os papéis semânticos abaixo precisam do tipo `string`,
  // senão `escuro` não é atribuível à forma de `claro`.
};

/** Tema claro — "manhã clara". */
const claro = {
  fundo: paleta.bruma,
  /** Topo da lavagem de aurora, para degradê de fundo sem dependência nova. */
  fundoAurora: paleta.brumaVerde,
  cartao: paleta.neve,
  /** Superfície de vidro. 0.72 é o mínimo em que texto apagado passa AA sobre a aurora. */
  cartaoVidro: 'rgba(255,255,255,0.72)',
  /**
   * Vidro de MOLDURA (folha) — Rodada 5.
   *
   * Na Rodada 7 a barra de abas SAIU daqui: ela virou pílula flutuante e
   * opaca (`molduraOpaca`). O MOTIVO escrito aqui estava errado e o fiscal
   * achou na Rodada 8: os 4,14:1 são o verde ativo sobre a aurora CRUA, sem
   * material nenhum por cima — com este vidro de verdade a medição dá 4,72:1 a
   * 4,83:1, que passa no AA. A pílula continua opaca por motivos que não
   * dependem daquele número (4,67:1 garantido sobre qualquer fundo, inclusive
   * foto rolando por baixo; e idêntica no Android, onde não há desfoque).
   * Sobrou a folha, que é onde o vidro sempre fez mais sentido — ela abre POR
   * CIMA de conteúdo de verdade.
   *
   * Mais opaco que `cartaoVidro` de propósito, e o motivo é medido: a moldura
   * flutua sobre conteúdo que a pessoa rola, então o pior caso é uma foto
   * preta passando por baixo. A 0.94 o rótulo inativo (`textoFraco`) dá 5.53:1
   * e o ativo (`principal`) 4.65:1 sobre preto puro — passam. A 0.82, que era
   * bonito, dariam 3.27:1 e 3.49:1 e reprovariam. O efeito de vidro aqui vem
   * de FLUTUAR (forma, sombra, conteúdo deslizando sob a borda) e do fosco,
   * não de transparecer.
   */
  molduraVidro: 'rgba(255,255,255,0.94)',
  /**
   * A MESMA moldura, sem translucidez nenhuma — Rodada 6.
   *
   * "Sem vidro" tem de ser sem vidro. Até a rodada passada o ramo sem desfoque
   * pintava `molduraVidro`, que é translúcido: quem escolhia "Sem vidro" no
   * app, ou ligava "Reduzir transparência" do aparelho, continuava com a barra
   * deixando o conteúdo passar a 6%. O token opaco faltava, e o fiscal achou.
   *
   * Contraste sobe, nunca desce: `textoFraco` vai de 5.53 para 6.32 e
   * `principal` de 4.65 para 5.32 (tabela em `docs/DESIGN.md`). Quem pediu
   * menos transparência não paga por isso com legibilidade.
   */
  /*
     E, desde a Rodada 7, é o material fixo da pílula de navegação: lá não há
     escolha de vidro a fazer, é opaca sempre, nos dois sistemas.
  */
  molduraOpaca: paleta.neve,
  borda: paleta.linha,
  /** Borda de CONTROLE (campo, chip): 1.4.11 exige 3:1, e `borda` dá 1.24:1. */
  bordaForte: paleta.linhaForte,
  /** Borda luminosa do vidro — é ela que dá a profundidade, não a sombra. */
  bordaVidro: 'rgba(255,255,255,0.85)',
  texto: paleta.tinta,
  textoFraco: paleta.tintaFraca,
  textoApagado: paleta.tintaApagada,
  principal: paleta.verde600,
  principalFraco: paleta.verde050,
  principalTexto: paleta.neve,
  acento: paleta.terra600,
  acentoFraco: paleta.terra050,
  alerta: paleta.terracota600,
  alertaFraco: paleta.terracota050,
  aviso: paleta.ambar600,
  avisoFraco: paleta.ambar050,
  sucesso: paleta.verde600,
  sucessoFraco: paleta.verde050,
  neutroFraco: paleta.nevoa,
  /**
   * O bisel da moldura de aparelho (modo telefone no computador).
   *
   * Não é superfície de conteúdo e não recebe texto nem controle: é enfeite de
   * baixíssimo contraste (≈1,3:1 sobre `fundo`), para o olho ler "isto é a
   * borda" sem disputar atenção com o app lá dentro.
   */
  aparelho: paleta.biselClaro,
  /** Anel de foco de teclado (2.4.7). Importa sobretudo na web, que é o build publicado. */
  foco: paleta.verde600,
  auroraA: paleta.auroraMenta,
  auroraB: paleta.auroraAgua,
  auroraC: paleta.auroraAreia,
};

/** Tema escuro — "aurora noturna". */
const escuro: typeof claro = {
  fundo: paleta.breu,
  fundoAurora: paleta.breuVerde,
  cartao: paleta.grafite,
  cartaoVidro: 'rgba(32,41,36,0.72)',
  /**
   * 0.94, e não 0.92 — Rodada 6.
   *
   * O código dizia 0.92 e a tabela de contraste do `DESIGN.md` estava
   * calculada a 0.94: o documento prometia uma margem que o código não tinha
   * (6.21 em vez de 6.60 no rótulo inativo da aba; nada reprovava no AA, mas a
   * promessa era falsa). Alinhei pelo valor MAIS OPACO, por duas razões: é o
   * que a tabela publicada já afirmava, e mais opacidade só melhora o par mais
   * traiçoeiro do app — texto de moldura sobre o conteúdo que passa por baixo.
   * O claro e o escuro passam a ter a mesma espessura de material, o que é uma
   * frase a menos para explicar.
   */
  molduraVidro: 'rgba(21,27,24,0.94)',
  molduraOpaca: paleta.grafite,
  borda: paleta.linhaEscura,
  bordaForte: paleta.linhaForteEscura,
  bordaVidro: 'rgba(118,150,132,0.28)',
  texto: paleta.giz,
  textoFraco: paleta.gizFraco,
  textoApagado: paleta.gizApagado,
  principal: paleta.verde400,
  principalFraco: paleta.verde950,
  principalTexto: '#06140C',
  acento: paleta.terra400,
  acentoFraco: paleta.terra950,
  alerta: paleta.terracota400,
  alertaFraco: paleta.terracota950,
  aviso: paleta.ambar400,
  avisoFraco: paleta.ambar950,
  sucesso: paleta.verde400,
  sucessoFraco: '#16291D',
  neutroFraco: paleta.grafiteClaro,
  aparelho: paleta.biselEscuro,
  foco: paleta.verde400,
  auroraA: paleta.auroraMentaNoite,
  auroraB: paleta.auroraAguaNoite,
  auroraC: paleta.auroraAreiaNoite,
};

export type Cores = typeof claro;

export const temas = { claro, escuro } as const;

/**
 * Nome do tema em vigor.
 *
 * Ordem: o que `<ProvedorDeTema/>` impuser; na falta dele, o aparelho. Os dois
 * hooks são chamados sempre, em toda renderização — a escolha é do VALOR, não
 * de chamar ou não um hook.
 */
export function useNomeDoTema(): NomeDeTema {
  const imposto = useContext(ContextoDeTema);
  const sistema = useColorScheme();
  return imposto ?? (sistema === 'dark' ? 'escuro' : 'claro');
}

export function useCores(): Cores {
  return temas[useNomeDoTema()];
}

/** Útil para a galeria e para teste: o tema pelo nome, sem passar pelo sistema. */
export function coresDoTema(nome: 'claro' | 'escuro'): Cores {
  return temas[nome];
}
