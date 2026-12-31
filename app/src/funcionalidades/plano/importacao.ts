/**
 * O rascunho de uma importação de PDF, arrumado para a tela de revisão.
 *
 * ===========================================================================
 * O que esta tradução resolve
 * ===========================================================================
 *
 * O servidor devolve o rascunho na forma do DOCUMENTO: variantes → refeições
 * → seções → itens, cada item com o trecho original e as opções separadas
 * pelo "ou". `BlocoDeRevisao` (de `@/ui`) quer outra coisa: um bloco por
 * unidade de conferência, com título, trecho original, um nível de confiança
 * e o que o leitor entendeu.
 *
 * A unidade de conferência é a REFEIÇÃO, não o item. Uma nutricionista
 * confere "o almoço da opção 1 está certo?" olhando o almoço inteiro ao lado
 * do PDF; um bloco por linha daria quarenta cartões para um plano de quatro
 * variantes, e ela desistiria no décimo.
 *
 * ===========================================================================
 * Como a confiança é decidida, e por que ela nunca é otimista
 * ===========================================================================
 *
 *   entendido      todas as linhas foram entendidas
 *   em_duvida      ao menos uma linha não foi
 *   nao_entendido  nenhuma linha foi, ou a refeição saiu sem linha nenhuma
 *
 * Uma refeição vazia é `nao_entendido` e não `entendido`: "li e não achei
 * nada" é o caso em que o leitor mais erra, e marcá-lo como tudo certo é o
 * jeito de um plano vazio ser aprovado num dia corrido.
 *
 * Sem React: é a parte que dá para testar.
 */
import type {
  ConfiancaDaLeituraApi,
  ImportacaoDePlano,
  ItemDoRascunhoApi,
  RascunhoDoPlanoApi,
} from '@/api/tipos';
import { t } from '@/i18n';
import type { ItemDoPlano } from '@/ui/equivalentes';
import { separarMedida } from './do-servidor';

export interface LinhaDoRascunho {
  /** A linha no formato dos componentes, com os equivalentes separados. */
  item: ItemDoPlano;
  /** `false` quando o leitor não separou o que comer de quanto comer. */
  entendido: boolean;
  /** O trecho do PDF, como estava escrito. */
  original: string;
  secao: string | null;
}

export interface BlocoDoRascunho {
  id: string;
  /** "DIA A DIA OPÇÃO 1 · Almoço". */
  titulo: string;
  /** O trecho do PDF inteiro desta refeição, linha a linha. */
  original: string;
  confianca: ConfiancaDaLeituraApi;
  observacao: string | null;
  linhas: LinhaDoRascunho[];
  notas: string[];
  /** Quantas linhas pedem conferência. Zero = o bloco está limpo. */
  pendentes: number;
}

/** Um item do rascunho (que ainda não tem id de banco) vira uma linha. */
export function linhaDoRascunho(item: ItemDoRascunhoApi, id: string, secao: string | null): LinhaDoRascunho {
  return {
    item: {
      id,
      equivalentes: item.opcoes.map((opcao, indice) => {
        const { texto, medida } = separarMedida(opcao.descricao, opcao.gramas);
        return { id: `${id}.${indice}`, texto, medida };
      }),
      aVontade: item.semQuantidade,
    },
    entendido: item.entendido,
    original: item.original,
    secao,
  };
}

function confiancaDoBloco(linhas: readonly LinhaDoRascunho[]): ConfiancaDaLeituraApi {
  if (linhas.length === 0) return 'nao_entendido';
  const entendidas = linhas.filter((linha) => linha.entendido).length;
  if (entendidas === linhas.length) return 'entendido';
  if (entendidas === 0) return 'nao_entendido';
  return 'em_duvida';
}

function observacaoDoBloco(linhas: readonly LinhaDoRascunho[]): string | null {
  if (linhas.length === 0) return t('importacao.refeicaoSemLinhas');
  const pendentes = linhas.filter((linha) => !linha.entendido).length;
  if (pendentes === 0) return null;
  return pendentes === 1
    ? t('importacao.umaLinhaPendente')
    : t('importacao.nLinhasPendentes', { n: pendentes });
}

/**
 * Os blocos de conferência de um rascunho, na ordem do documento.
 *
 * A ordem é a do PDF e não a da confiança: a nutricionista confere contra o
 * arquivo, e reordenar os blocos faria as duas listas deixarem de casar.
 * Quem quer ver só o que falta usa o filtro da tela.
 */
export function blocosDoRascunho(rascunho: RascunhoDoPlanoApi | null): BlocoDoRascunho[] {
  const blocos: BlocoDoRascunho[] = [];
  for (const [iv, variante] of (rascunho?.variantes ?? []).entries()) {
    for (const [ir, refeicao] of variante.refeicoes.entries()) {
      const linhas: LinhaDoRascunho[] = [];
      for (const [is, secao] of refeicao.secoes.entries()) {
        for (const [ii, item] of secao.itens.entries()) {
          linhas.push(linhaDoRascunho(item, `${iv}.${ir}.${is}.${ii}`, secao.nome));
        }
      }
      blocos.push({
        id: `${iv}.${ir}`,
        titulo: `${variante.nome} · ${refeicao.nome}${refeicao.horario ? ` · ${refeicao.horario}` : ''}`,
        original: linhas.map((linha) => linha.original).join('\n'),
        confianca: confiancaDoBloco(linhas),
        observacao: observacaoDoBloco(linhas),
        linhas,
        notas: refeicao.notas,
        pendentes: linhas.filter((linha) => !linha.entendido).length || (linhas.length === 0 ? 1 : 0),
      });
    }
  }
  return blocos;
}

/**
 * Quantas coisas pedem conferência no rascunho inteiro.
 *
 * É o número da tarja de rascunho. Conta as LINHAS pendentes mais os trechos
 * que o leitor separou como não entendidos — os dois são trabalho da pessoa,
 * e somá-los é mais honesto do que mostrar só um dos dois.
 */
export function pendenciasDoRascunho(rascunho: RascunhoDoPlanoApi | null): number {
  const dasLinhas = blocosDoRascunho(rascunho).reduce((soma, bloco) => soma + bloco.pendentes, 0);
  return dasLinhas + (rascunho?.naoEntendido.length ?? 0);
}

/** Os blocos que a pessoa precisa olhar. É o filtro "só o que preciso conferir". */
export function somentePendentes(blocos: readonly BlocoDoRascunho[]): BlocoDoRascunho[] {
  return blocos.filter((bloco) => bloco.pendentes > 0);
}

/**
 * Uma linha de resumo para a lista de importações.
 *
 * Diz o que o arquivo é e em que pé está, sem prometer nada: um rascunho
 * nunca é descrito como "plano importado", porque ele ainda não vale.
 */
export function resumoDaImportacao(importacao: ImportacaoDePlano): string {
  const variantes = importacao.rascunho?.variantes.length ?? 0;
  const refeicoes =
    importacao.rascunho?.variantes.reduce((soma, v) => soma + v.refeicoes.length, 0) ?? 0;
  if (importacao.tipo === 'explicacao') {
    return importacao.conclusao ? t('importacao.resumoConclusao') : t('importacao.resumoVazio');
  }
  if (variantes === 0) return t('importacao.resumoVazio');
  return t('importacao.resumoPlano', { variantes, refeicoes });
}

/**
 * Pode publicar?
 *
 * Só rascunho, e só com alguma coisa dentro. O servidor já recusa os dois
 * casos; a tela confere antes para não oferecer um botão que vai dar erro —
 * e, no caso do plano vazio, porque oferecer "Publicar" sobre nada é um
 * convite a publicar nada.
 */
export function podePublicar(importacao: ImportacaoDePlano): boolean {
  if (importacao.status !== 'rascunho') return false;
  if (importacao.tipo === 'explicacao') return importacao.conclusao !== null;
  return (importacao.rascunho?.variantes.length ?? 0) > 0;
}
