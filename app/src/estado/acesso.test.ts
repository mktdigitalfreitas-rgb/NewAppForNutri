import { describe, expect, it } from 'vitest';
import { decidirAcessoProtegido } from './acesso';

/**
 * Achado B2: ao sair da conta, a tela protegida era renderizada mais uma vez
 * sem token e o `throw` de `useToken` virava tela de erro com rastro de pilha
 * — nos dois papéis, e também logo depois de excluir a conta.
 */
describe('decidirAcessoProtegido', () => {
  it('sem sessão, volta para a entrada em vez de estourar', () => {
    expect(decidirAcessoProtegido({ carregando: false, token: null })).toBe('voltarParaEntrada');
  });

  it('enquanto a sessão é lida do aparelho, espera', () => {
    // Este é o caso que NÃO pode virar redirecionamento: na abertura do app o
    // token ainda está sendo buscado do armazenamento seguro, e mandar para a
    // entrada aqui deslogaria quem já estava dentro.
    expect(decidirAcessoProtegido({ carregando: true, token: null })).toBe('esperar');
  });

  it('com token, libera', () => {
    expect(decidirAcessoProtegido({ carregando: false, token: 'abc' })).toBe('liberado');
    expect(decidirAcessoProtegido({ carregando: true, token: 'abc' })).toBe('liberado');
  });

  it('token vazio é o mesmo que não ter sessão', () => {
    expect(decidirAcessoProtegido({ carregando: false, token: '' })).toBe('voltarParaEntrada');
  });
});
