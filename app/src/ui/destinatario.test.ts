/**
 * A conferência de "é mesmo desta pessoa?".
 *
 * O caso que importa é o FALSO NEGATIVO: deixar passar como igual um plano
 * que é de outra pessoa. O falso positivo (avisar à toa) custa um toque; o
 * falso negativo custa um plano alimentar trocado.
 */
import { describe, expect, it } from 'vitest';
import { compararNomes, pedacosDoNome } from './destinatario';

describe('os pedaços do nome', () => {
  it('tira acento, caixa e pontuação', () => {
    expect(pedacosDoNome('José Antônio Nóbrega-Silva')).toEqual([
      'jose',
      'antonio',
      'nobrega',
      'silva',
    ]);
  });

  it('tira as partículas, que são ruído de comparação em português', () => {
    expect(pedacosDoNome('Daniel Braga de Pereira')).toEqual(['daniel', 'braga', 'pereira']);
    expect(pedacosDoNome('Maria das Dores e Silva')).toEqual(['maria', 'dores', 'silva']);
  });

  it('nome vazio não vira pedaço nenhum', () => {
    expect(pedacosDoNome('   ')).toEqual([]);
  });
});

describe('comparar o nome do arquivo com o do paciente', () => {
  it('igual é igual, com ou sem acento e caixa', () => {
    expect(compararNomes('Daniel Braga Pereira', 'daniel braga pereira')).toBe('igual');
    expect(compararNomes('José Antônio Silva', 'Jose Antonio Silva')).toBe('igual');
  });

  it('nome do meio a mais continua sendo a mesma pessoa', () => {
    expect(compararNomes('Maria Silva', 'Maria Aparecida Silva')).toBe('igual');
  });

  it('o caso que motivou tudo: PDF de outra pessoa na ficha errada', () => {
    expect(compararNomes('Daniel Braga Pereira', 'Helena Duarte')).toBe('diferente');
  });

  it('só o primeiro nome em comum é "parecido", e parecido avisa', () => {
    expect(compararNomes('Daniel Braga Pereira', 'Daniel Moraes Lima')).toBe('parecido');
  });

  it('só o sobrenome em comum também avisa: irmãos existem', () => {
    expect(compararNomes('Daniel Braga Pereira', 'Rafael Costa Pereira')).toBe('parecido');
  });

  it('sem nome de um dos lados, não inventa alarme', () => {
    expect(compararNomes('', 'Helena Duarte')).toBe('igual');
    expect(compararNomes('Daniel Braga Pereira', '')).toBe('igual');
  });

  it('nome invertido é parecido, nunca diferente', () => {
    expect(compararNomes('Pereira Daniel', 'Daniel Pereira')).toBe('parecido');
  });
});
