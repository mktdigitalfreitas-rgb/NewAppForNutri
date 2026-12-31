import { describe, expect, it } from 'vitest';
import type { ImportacaoDePlano, RascunhoDoPlanoApi } from '@/api/tipos';
import { textoDoEquivalente } from '@/ui/equivalentes';
import {
  blocosDoRascunho,
  pendenciasDoRascunho,
  podePublicar,
  resumoDaImportacao,
  somentePendentes,
} from './importacao';

function item(original: string, entendido: boolean, opcoes: string[] = []) {
  return {
    original,
    entendido,
    semQuantidade: false,
    opcoes: opcoes.map((descricao) => ({
      descricao,
      gramas: null,
      medida: null,
      variacoes: [],
    })),
  };
}

const rascunho: RascunhoDoPlanoApi = {
  variantes: [
    {
      nome: 'DIA A DIA OPÇÃO 1',
      refeicoes: [
        {
          nome: 'Café da manhã',
          horario: '07:00',
          notas: ['tomar devagar'],
          secoes: [
            {
              nome: null,
              itens: [
                item('2 fatias de pão integral (50 g)', true, [
                  '2 fatias de pão integral (50 g)',
                  '1 tapioca média (60 g)',
                ]),
              ],
            },
          ],
        },
        {
          nome: 'Almoço',
          horario: null,
          notas: [],
          secoes: [
            {
              nome: 'Acompanhamentos',
              itens: [
                item('arroz, feijão', true, ['arroz (170 g)']),
                item('alternar conforme a consulta', false),
              ],
            },
          ],
        },
        { nome: 'Ceia', horario: null, notas: [], secoes: [] },
      ],
    },
  ],
  naoEntendido: [{ trecho: 'OBS: beber água', pagina: 2, motivo: 'sem comida' }],
  linhasLidas: 40,
  linhasAproveitadas: 36,
};

describe('blocosDoRascunho', () => {
  it('faz um bloco por refeição, na ordem do documento', () => {
    const blocos = blocosDoRascunho(rascunho);
    expect(blocos.map((bloco) => bloco.titulo)).toEqual([
      'DIA A DIA OPÇÃO 1 · Café da manhã · 07:00',
      'DIA A DIA OPÇÃO 1 · Almoço',
      'DIA A DIA OPÇÃO 1 · Ceia',
    ]);
  });

  it('a confiança nunca é otimista', () => {
    const [cafe, almoco, ceia] = blocosDoRascunho(rascunho);
    expect(cafe!.confianca).toBe('entendido');
    expect(almoco!.confianca).toBe('em_duvida');
    // Refeição sem linha nenhuma é "não entendido", e não "tudo certo": é o
    // caso em que o leitor mais erra, e aprová-lo publica um plano vazio.
    expect(ceia!.confianca).toBe('nao_entendido');
    expect(ceia!.pendentes).toBe(1);
  });

  it('o bloco limpo não tem observação, e o sujo diz quantas linhas faltam', () => {
    const [cafe, almoco] = blocosDoRascunho(rascunho);
    expect(cafe!.observacao).toBeNull();
    expect(almoco!.observacao).toBe('1 linha pede a sua conferência.');
  });

  it('guarda o trecho original de cada refeição, para conferir com o PDF', () => {
    const [, almoco] = blocosDoRascunho(rascunho);
    expect(almoco!.original).toBe('arroz, feijão\nalternar conforme a consulta');
  });

  it('separa os equivalentes do jeito que o componente os lê', () => {
    const [cafe] = blocosDoRascunho(rascunho);
    const linha = cafe!.linhas[0]!;
    expect(linha.item.equivalentes).toHaveLength(2);
    // A mesma tradução do plano aprovado: a quantidade sai do texto e volta
    // entre parênteses, uma vez só.
    expect(textoDoEquivalente(linha.item.equivalentes[0]!)).toBe(
      '2 fatias de pão integral (50 g)',
    );
    expect(textoDoEquivalente(linha.item.equivalentes[0]!)).not.toContain(') (');
  });

  it('os ids das linhas são estáveis e únicos dentro do rascunho', () => {
    const ids = blocosDoRascunho(rascunho).flatMap((bloco) =>
      bloco.linhas.map((linha) => linha.item.id),
    );
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('rascunho ausente não derruba a tela', () => {
    expect(blocosDoRascunho(null)).toEqual([]);
  });
});

describe('pendenciasDoRascunho', () => {
  it('soma as linhas pendentes e os trechos que ficaram de fora', () => {
    // 1 linha do almoço + 1 refeição vazia + 1 trecho não entendido.
    expect(pendenciasDoRascunho(rascunho)).toBe(3);
  });

  it('é zero quando não há nada a conferir', () => {
    expect(
      pendenciasDoRascunho({
        variantes: [
          {
            nome: 'Único',
            refeicoes: [
              { nome: 'Almoço', horario: null, notas: [], secoes: [{ nome: null, itens: [item('arroz', true, ['arroz'])] }] },
            ],
          },
        ],
        naoEntendido: [],
        linhasLidas: 1,
        linhasAproveitadas: 1,
      }),
    ).toBe(0);
  });
});

describe('somentePendentes', () => {
  it('deixa fora o que já está conferido', () => {
    const titulos = somentePendentes(blocosDoRascunho(rascunho)).map((b) => b.titulo);
    expect(titulos).toEqual([
      'DIA A DIA OPÇÃO 1 · Almoço',
      'DIA A DIA OPÇÃO 1 · Ceia',
    ]);
  });
});

function importacao(parcial: Partial<ImportacaoDePlano>): ImportacaoDePlano {
  return {
    id: 1,
    tipo: 'plano',
    status: 'rascunho',
    arquivo: { nome: 'plano.pdf', bytes: 1024, paginas: 3, impressao: 'abc123' },
    documento: null,
    avisos: [],
    rascunho,
    naoEntendido: [],
    conclusao: null,
    criadoEm: '2026-12-30T10:00:00.000Z',
    aprovadoEm: null,
    leituraMs: 320,
    ...parcial,
  };
}

describe('podePublicar', () => {
  it('só rascunho', () => {
    expect(podePublicar(importacao({}))).toBe(true);
    expect(podePublicar(importacao({ status: 'aprovado' }))).toBe(false);
    expect(podePublicar(importacao({ status: 'descartado' }))).toBe(false);
  });

  it('não oferece publicar sobre um plano vazio', () => {
    const vazio = { ...rascunho, variantes: [] };
    expect(podePublicar(importacao({ rascunho: vazio }))).toBe(false);
    expect(podePublicar(importacao({ rascunho: null }))).toBe(false);
  });

  it('a explicação depende da conclusão, não das variantes', () => {
    expect(podePublicar(importacao({ tipo: 'explicacao', rascunho: null }))).toBe(false);
    expect(
      podePublicar(
        importacao({
          tipo: 'explicacao',
          rascunho: null,
          conclusao: {
            aguaMl: 3500,
            kcal: null,
            proteinaG: null,
            carboidratoG: null,
            lipidioG: null,
            fibraG: null,
            paragrafos: ['porque sim'],
            faltando: [],
          },
        }),
      ),
    ).toBe(true);
  });
});

describe('resumoDaImportacao', () => {
  it('conta variantes e refeições, sem prometer que já vale', () => {
    const resumo = resumoDaImportacao(importacao({}));
    expect(resumo).toBe('1 variantes do dia · 3 refeições');
    expect(resumo).not.toMatch(/importado|em vigor|ativo/i);
  });

  it('diz quando não reconheceu nada', () => {
    expect(resumoDaImportacao(importacao({ rascunho: null }))).toBe(
      'Nada reconhecido neste arquivo',
    );
  });
});
