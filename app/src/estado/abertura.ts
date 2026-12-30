/**
 * Quanto tempo o app leva para abrir, etapa por etapa.
 *
 * Existe porque a abertura foi "consertada" duas vezes por hipótese — a
 * partida a frio da API e o peso do pacote melhoraram de verdade, e o dono
 * continuou dizendo que não mudou. Sem número por etapa não há como saber
 * qual delas é a que ele sente, nem como provar que a próxima mudança serviu.
 *
 * O relógio é `performance.now()`, que existe nas duas plataformas e significa
 * coisas parecidas o bastante para o que se quer aqui:
 *
 *   web     tempo desde o início da navegação (inclui baixar e analisar o JS);
 *   nativo  tempo desde o início da máquina de JavaScript.
 *
 * Gravar é sempre: são seis entradas e um `performance.now()` cada, custo
 * irrelevante. **Imprimir** só acontece em desenvolvimento ou quando a medição
 * é pedida de propósito (`EXPO_PUBLIC_MEDIR_ABERTURA=1` na construção), para
 * que o app publicado não fique escrevendo no console do aparelho de ninguém.
 */

import { useEffect } from 'react';

export type EtapaDaAbertura =
  /** O primeiro código nosso rodou (este módulo foi avaliado). */
  | 'modulo'
  /** A preferência de aparência voltou do disco: a árvore já pode montar. */
  | 'aparencia'
  /** O token e a identidade guardada voltaram do disco. */
  | 'sessao-guardada'
  /**
   * A MOLDURA apareceu: o quadro seguinte ao primeiro commit do React. É
   * cabeçalho, abas e esqueleto — ainda pode ser "Abrindo…" ou roda girando.
   */
  | 'primeira-tela'
  /**
   * O CONTEÚDO apareceu: a tela tem o que a pessoa veio ver (o nome, os
   * números do dia, o formulário de entrada). É esta a marca que responde
   * "quanto tempo o app leva para abrir" — `primeira-tela` responde outra
   * pergunta, e confundir as duas já rendeu número errado no relatório.
   */
  | 'primeiro-conteudo'
  /** A fonte dos ícones terminou de carregar. */
  | 'fontes'
  /** `/auth/me` respondeu e a identidade foi confirmada (ou recusada). */
  | 'sessao-confirmada';

export interface Marco {
  etapa: EtapaDaAbertura;
  /** Milissegundos desde o começo, já arredondados. */
  em: number;
  /** Detalhe curto: "guardada", "sem sessão", "401"… */
  nota?: string;
}

const ORDEM: EtapaDaAbertura[] = [
  'modulo',
  'aparencia',
  'sessao-guardada',
  'primeira-tela',
  'primeiro-conteudo',
  'fontes',
  'sessao-confirmada',
];

/**
 * A linha legível de uma medição.
 *
 * Função pura e testada: é o que o relatório do dono cita, e um quadro que
 * mente sobre a ordem das etapas é pior do que nenhum quadro.
 */
export function formatarAbertura(marcos: readonly Marco[]): string {
  const ordenados = [...marcos].sort(
    (a, b) => ORDEM.indexOf(a.etapa) - ORDEM.indexOf(b.etapa) || a.em - b.em,
  );
  const partes = ordenados.map((marco, indice) => {
    const anterior = indice === 0 ? 0 : ordenados[indice - 1]!.em;
    const delta = Math.max(0, marco.em - anterior);
    const nota = marco.nota ? ` (${marco.nota})` : '';
    return `${marco.etapa}=${marco.em}ms +${delta}ms${nota}`;
  });
  return partes.join(' | ');
}

function agora(): number {
  const relogio = globalThis.performance;
  return typeof relogio?.now === 'function' ? Math.round(relogio.now()) : 0;
}

const marcos: Marco[] = [];

/** Liga a impressão. Em desenvolvimento sempre; publicado, só se pedido. */
const imprimindo =
  (typeof __DEV__ !== 'undefined' && __DEV__) ||
  process.env.EXPO_PUBLIC_MEDIR_ABERTURA === '1';

export function marcar(etapa: EtapaDaAbertura, nota?: string): void {
  if (marcos.some((marco) => marco.etapa === etapa)) return;
  marcos.push({ etapa, em: agora(), nota });
  if (!imprimindo) return;
  const ultimo = marcos[marcos.length - 1]!;
  // Uma linha por etapa, com prefixo fácil de filtrar no logcat e no console.
  console.log(`ABERTURA ${ultimo.etapa} ${ultimo.em}ms${nota ? ` (${nota})` : ''}`);
  // O resumo sai nas duas marcas que fecham uma etapa de percepção: a
  // moldura e o conteúdo. A segunda linha é a que vale; a primeira existe
  // para o caso de o conteúdo nunca chegar (rede caída, erro), e aí a
  // ausência da segunda é, ela mesma, o resultado.
  if (etapa === 'primeira-tela' || etapa === 'primeiro-conteudo') {
    console.log(`ABERTURA-RESUMO ${formatarAbertura(marcos)}${pintura()}`);
  }
}

/**
 * O que o NAVEGADOR sabe sobre o primeiro pixel (`first-contentful-paint`).
 * Vazio no nativo. Chama-se `pintura-web` e não `primeiro-conteudo` de
 * propósito: o navegador conta qualquer pixel de texto, inclusive o do
 * "Abrindo…". Quem responde pelo conteúdo de verdade é a marca.
 */
function pintura(): string {
  try {
    const entradas = globalThis.performance?.getEntriesByType?.('paint') ?? [];
    const primeira = entradas.find((e) => e.name === 'first-contentful-paint');
    return primeira ? ` | pintura-web=${Math.round(primeira.startTime)}ms` : '';
  } catch {
    return '';
  }
}

/**
 * O gancho que crava `primeiro-conteudo` quando uma tela tem o que mostrar.
 *
 * Fica numa `requestAnimationFrame` porque o que interessa é o quadro em que
 * a pessoa VÊ, e não aquele em que o React decidiu desenhar.
 *
 * Usado pelas telas em que uma abertura termina: "Hoje", a lista do
 * nutricionista e a tela de entrada. Só a primeira chamada vale (`marcar`
 * ignora repetição), então navegar depois não mexe no número.
 */
export function useMarcoDeConteudo(pronto: boolean, nota?: string): void {
  useEffect(() => {
    if (!pronto) return;
    const quadro = requestAnimationFrame(() => marcar('primeiro-conteudo', nota));
    return () => cancelAnimationFrame(quadro);
  }, [pronto, nota]);
}

/** Para quem quiser mostrar a medição numa tela de diagnóstico. */
export function marcosDaAbertura(): readonly Marco[] {
  return marcos;
}

marcar('modulo');
