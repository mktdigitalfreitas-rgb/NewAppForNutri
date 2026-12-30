import { describe, expect, it } from 'vitest';
import { controleDeVigencia } from './vigencia';

describe('controleDeVigencia', () => {
  it('deixa aplicar a confirmação enquanto nada aconteceu', () => {
    expect(controleDeVigencia().aindaVale()).toBe(true);
  });

  it('não deixa aplicar depois de o provedor sair da árvore', () => {
    const v = controleDeVigencia();
    v.desmontou();
    expect(v.aindaVale()).toBe(false);
  });

  it('não deixa aplicar depois de a pessoa SAIR (achado R4-1)', () => {
    const v = controleDeVigencia();
    // A tela apareceu em 400 ms, a pessoa tocou em "Sair" aos 2 s, e só aos
    // 8 s o `/auth/me` da abertura respondeu 200.
    v.anotarSaida();
    expect(v.aindaVale()).toBe(false);
  });

  it('a saída é definitiva: nada em viagem volta a valer depois dela', () => {
    const v = controleDeVigencia();
    v.anotarSaida();
    v.desmontou();
    expect(v.aindaVale()).toBe(false);
  });
});
