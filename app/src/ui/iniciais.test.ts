import { describe, expect, it } from 'vitest';
import { iniciaisDoNome, tintaDoNome, TINTAS } from './iniciais';

describe('iniciaisDoNome', () => {
  it('primeira do primeiro nome e primeira do último', () => {
    expect(iniciaisDoNome('Ana Nogueira')).toBe('AN');
    expect(iniciaisDoNome('Maria Clara Souza Lima')).toBe('ML');
  });

  it('nome único devolve uma letra só', () => {
    // "AN" sugeriria um sobrenome que a pessoa não deu.
    expect(iniciaisDoNome('Ana')).toBe('A');
  });

  it('partícula não vira inicial', () => {
    expect(iniciaisDoNome('Ana de Souza')).toBe('AS');
    expect(iniciaisDoNome('João dos Santos')).toBe('JS');
    expect(iniciaisDoNome('Ana e Silva')).toBe('AS');
  });

  it('nome que é só partícula não quebra', () => {
    expect(iniciaisDoNome('de')).toBe('');
  });

  it('espaço a mais, espaço a menos', () => {
    expect(iniciaisDoNome('  Ana   Nogueira  ')).toBe('AN');
    expect(iniciaisDoNome('')).toBe('');
    expect(iniciaisDoNome('   ')).toBe('');
  });

  it('acento e caixa', () => {
    expect(iniciaisDoNome('érica Álvares')).toBe('ÉÁ');
  });
});

describe('tintaDoNome', () => {
  it('só devolve tinta da lista medida', () => {
    const nomes = ['Ana Nogueira', 'João dos Santos', 'Zuleica', 'érica Álvares', '', 'Bê'];
    for (const nome of nomes) expect(TINTAS).toContain(tintaDoNome(nome));
  });

  it('é estável: a mesma pessoa, a mesma cor, sempre', () => {
    expect(tintaDoNome('Ana Nogueira')).toBe(tintaDoNome('Ana Nogueira'));
    // Caixa e espaço não mudam a pessoa.
    expect(tintaDoNome('  ana nogueira ')).toBe(tintaDoNome('Ana Nogueira'));
  });

  it('distribui entre as quatro tintas', () => {
    const nomes = [
      'Ana Nogueira', 'Bruno Lima', 'Carla Souza', 'Diego Alves', 'Elisa Prado',
      'Fábio Rocha', 'Gisele Matos', 'Hugo Dias', 'Iara Nunes', 'Jonas Reis',
      'Kátia Lemos', 'Lucas Braga',
    ];
    const usadas = new Set(nomes.map(tintaDoNome));
    expect(usadas.size).toBeGreaterThan(1);
  });
});
