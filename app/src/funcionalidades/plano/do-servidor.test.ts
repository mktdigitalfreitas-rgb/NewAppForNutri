/**
 * O teste que faltava: as duas pontas do plano, passando uma pela outra.
 *
 * Cada caso abaixo nasceu de uma divergência real entre
 * `variantesParaOApp()` (servidor) e `escolha-de-equivalentes.tsx` (tela).
 * Nenhuma delas fazia `tsc` falhar nos dois lados; a tela é que sairia errada.
 *
 * O caso que importa está em "não duplica a medida caseira": é o que imprimia
 * "… arroz tipo 1 cozido (170 g) (2 escumadeiras médias cheias)" em toda
 * linha do plano, sem erro nenhum em lugar nenhum.
 */
import { describe, expect, it } from 'vitest';
import type { ItemDoPlanoApi, VarianteDoPlanoApi } from '@/api/tipos';
import {
  equivalenteEmVigor,
  quantasEscondidas,
  temEscolha,
  textoDoEquivalente,
} from '@/ui/equivalentes';
import {
  contextoDaLinha,
  itemDoServidor,
  refeicaoDoServidor,
  resumoDaVariante,
  separarMedida,
  varianteInicial,
  variantesDoServidor,
} from './do-servidor';

/** A linha real do PDF do dono, com seis equivalentes numa linha só. */
const ARROZ: ItemDoPlanoApi = {
  id: 41,
  secao: null,
  semQuantidade: false,
  entendido: true,
  original:
    '2 escumadeiras médias cheias de arroz tipo 1 cozido (170 g) ou 4 unidades pequenas de batata cozida (280 g)',
  opcoes: [
    {
      id: 101,
      descricao: '2 escumadeiras médias cheias de arroz tipo 1 cozido (170 g)',
      gramas: 170,
      medida: '2 escumadeiras médias cheias',
      variacoes: [],
    },
    {
      id: 102,
      descricao: '4 unidades pequenas de batata cozida (280 g)',
      gramas: 280,
      medida: '4 unidades pequenas',
      variacoes: [],
    },
  ],
};

describe('separarMedida', () => {
  it('tira a quantidade do fim e devolve as duas partes', () => {
    expect(separarMedida('2 fatias médias de pão de forma integral (50 g)', 50)).toEqual({
      texto: '2 fatias médias de pão de forma integral',
      medida: '50 g',
    });
  });

  it('mantém a unidade COMO ESTAVA ESCRITA: mililitro não vira grama', () => {
    // O leitor do servidor guarda mililitro no campo `gramas`; é um atalho
    // dele. Confiar nesse campo transformaria "200 ml" em "200 g".
    expect(separarMedida('1 copo de leite desnatado (200 ml)', 200)).toEqual({
      texto: '1 copo de leite desnatado',
      medida: '200 ml',
    });
  });

  it('não confunde parêntese de explicação com quantidade', () => {
    expect(separarMedida('1 pote de iogurte (sem açúcar)', null)).toEqual({
      texto: '1 pote de iogurte (sem açúcar)',
      medida: null,
    });
  });

  it('cai para as gramas quando o texto não traz a quantidade', () => {
    expect(separarMedida('frango grelhado', 120)).toEqual({
      texto: 'frango grelhado',
      medida: '120 g',
    });
  });

  it('não inventa medida quando não há nenhuma', () => {
    expect(separarMedida('SALADA À VONTADE', null)).toEqual({
      texto: 'SALADA À VONTADE',
      medida: null,
    });
  });

  it('não devolve texto vazio quando o equivalente é só a quantidade', () => {
    expect(separarMedida('(170 g)', 170)).toEqual({ texto: '(170 g)', medida: null });
  });
});

describe('itemDoServidor', () => {
  it('traduz os nomes dos campos que as duas pontas escreviam diferente', () => {
    const item = itemDoServidor(ARROZ);
    expect(item.id).toBe('41');
    expect(item.equivalentes).toHaveLength(2);
    expect(item.equivalentes[0]!.id).toBe('101');
    expect(item.aVontade).toBe(false);
  });

  it('não duplica a medida caseira ao remontar a linha', () => {
    const item = itemDoServidor(ARROZ);
    const vigente = equivalenteEmVigor(item)!;
    // Esta é a linha que o paciente lê. Ela tem de ser IGUAL ao PDF.
    expect(textoDoEquivalente(vigente)).toBe(
      '2 escumadeiras médias cheias de arroz tipo 1 cozido (170 g)',
    );
    expect(textoDoEquivalente(vigente)).not.toContain(') (');
  });

  it('respeita a escolha do paciente, gravada por chave de texto', () => {
    const item = itemDoServidor(ARROZ);
    const escolhido = equivalenteEmVigor(item, { '41': '102' })!;
    expect(textoDoEquivalente(escolhido)).toBe('4 unidades pequenas de batata cozida (280 g)');
  });

  it('o "ou mais N" sai certo depois da tradução', () => {
    const item = itemDoServidor(ARROZ);
    expect(quantasEscondidas(item)).toBe(1);
    expect(temEscolha(item)).toBe(true);
  });

  it('"à vontade" vem de semQuantidade, e não da contagem de opções', () => {
    const salada = itemDoServidor({
      id: 7,
      secao: null,
      semQuantidade: true,
      entendido: true,
      original: 'SALADA À VONTADE',
      opcoes: [
        { id: 70, descricao: 'SALADA À VONTADE', gramas: null, medida: null, variacoes: [] },
      ],
    });
    expect(salada.aVontade).toBe(true);
    // Uma linha de alternativa única NÃO é "à vontade": é quantidade a
    // respeitar, e o componente não pode marcá-la como sem medida.
    const unica = itemDoServidor({ ...ARROZ, opcoes: [ARROZ.opcoes[0]!] });
    expect(unica.aVontade).toBe(false);
    expect(temEscolha(unica)).toBe(false);
  });
});

describe('refeicaoDoServidor', () => {
  const refeicao = {
    id: 9,
    nome: 'Almoço',
    horario: '12:30',
    notas: null,
    itens: [
      { ...ARROZ, secao: 'Acompanhamentos' },
      {
        id: 42,
        secao: 'Acompanhamentos',
        semQuantidade: false,
        entendido: false,
        original: 'alternar conforme orientação da consulta',
        opcoes: [],
      },
      { ...ARROZ, id: 43, secao: null },
    ],
  };

  it('agrupa por seção consecutiva, sem reordenar a lista', () => {
    const montada = refeicaoDoServidor(refeicao);
    expect(montada.secoes.map((secao) => secao.nome)).toEqual(['Acompanhamentos', null]);
    expect(montada.secoes[0]!.itens).toHaveLength(2);
  });

  it('guarda o original de cada linha e marca a que não foi entendida', () => {
    const montada = refeicaoDoServidor(refeicao);
    expect(montada.naoEntendidos).toEqual(['42']);
    expect(montada.originais['42']).toBe('alternar conforme orientação da consulta');
  });

  it('não cria o campo kcal quando o servidor o omitiu', () => {
    const montada = refeicaoDoServidor(refeicao);
    // A chave desligada é ausência de campo, não zero: `'kcal' in` é o único
    // jeito de distinguir "desligado" de "refeição sem energia declarada".
    expect('kcal' in montada).toBe(false);
    expect('kcal' in refeicaoDoServidor({ ...refeicao, kcal: 820 })).toBe(true);
  });
});

describe('variantes', () => {
  const variantes: VarianteDoPlanoApi[] = [
    {
      id: 1,
      nome: 'DIA A DIA OPÇÃO 1',
      padrao: false,
      refeicoes: [
        { id: 1, nome: 'Café', horario: null, notas: null, itens: [] },
        { id: 2, nome: 'Almoço', horario: null, notas: null, itens: [] },
      ],
    },
    {
      id: 2,
      nome: '2 REFS (JEJUM)',
      padrao: true,
      refeicoes: [{ id: 3, nome: 'Almoço', horario: null, notas: null, itens: [] }],
    },
  ];

  it('dá ao seletor o id em texto e o resumo que o servidor não manda', () => {
    const montadas = variantesDoServidor(variantes);
    expect(montadas[0]!.seletor).toEqual({
      id: '1',
      nome: 'DIA A DIA OPÇÃO 1',
      resumo: '2 refeições',
    });
    expect(montadas[1]!.seletor.resumo).toBe('1 refeição');
  });

  it('o resumo conta refeições e não fala de energia', () => {
    expect(resumoDaVariante([{ nome: 'Almoço' }, { nome: 'Jantar' }])).toBe('2 refeições');
    expect(resumoDaVariante([{ nome: 'Almoço' }])).not.toMatch(/kcal|caloria/i);
  });

  it('abre na variante padrão quando não há escolha gravada', () => {
    const montadas = variantesDoServidor(variantes);
    expect(varianteInicial(montadas)).toBe('2');
  });

  it('honra a escolha gravada, e esquece a que sumiu do plano novo', () => {
    const montadas = variantesDoServidor(variantes);
    expect(varianteInicial(montadas, '1')).toBe('1');
    expect(varianteInicial(montadas, '99')).toBe('2');
    expect(varianteInicial([], '1')).toBeNull();
  });

  it('plano montado à mão não tem variante nenhuma', () => {
    expect(variantesDoServidor(undefined)).toEqual([]);
    expect(variantesDoServidor([])).toEqual([]);
  });
});

describe('contextoDaLinha', () => {
  it('junta refeição e seção para o leitor de tela', () => {
    expect(contextoDaLinha('Almoço', 'Acompanhamentos')).toBe('Almoço · Acompanhamentos');
    expect(contextoDaLinha('Almoço', null)).toBe('Almoço');
  });
});
