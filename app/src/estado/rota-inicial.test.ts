import { describe, expect, it } from 'vitest';
import { areaDe, decidirRota, ROTA_ENTRAR, ROTA_TROCAR_SENHA } from './rota-inicial';

const paciente = { role: 'patient' as const, mustChangePassword: false };
const nutri = { role: 'nutritionist' as const, mustChangePassword: false };

const em = (segmentos: string[], resto: Partial<Parameters<typeof decidirRota>[0]> = {}) =>
  decidirRota({
    carregando: false,
    token: 'abc',
    usuario: paciente,
    segmentos,
    ...resto,
  });

describe('decidirRota', () => {
  it('enquanto a sessão é lida do aparelho, não mexe em nada', () => {
    expect(em(['(paciente)'], { carregando: true, token: null, usuario: null })).toEqual({
      tipo: 'ficar',
    });
  });

  it('sem sessão, qualquer tela protegida vai para a entrada', () => {
    expect(em(['(paciente)', 'perfil'], { token: null, usuario: null })).toEqual({
      tipo: 'ir',
      para: ROTA_ENTRAR,
    });
    // Já na entrada, fica: senão o "Criar conta" nunca abriria.
    expect(em(['entrada', 'cadastrar-nutricionista'], { token: null, usuario: null })).toEqual({
      tipo: 'ficar',
    });
  });

  it('quem precisa trocar a senha não sai da tela de troca', () => {
    const primeiroAcesso = { role: 'patient' as const, mustChangePassword: true };
    expect(em(['(paciente)'], { usuario: primeiroAcesso })).toEqual({
      tipo: 'ir',
      para: ROTA_TROCAR_SENHA,
    });
    expect(em(['entrada', 'entrar'], { usuario: primeiroAcesso })).toEqual({
      tipo: 'ir',
      para: ROTA_TROCAR_SENHA,
    });
    expect(em(['entrada', 'trocar-senha'], { usuario: primeiroAcesso })).toEqual({
      tipo: 'ficar',
    });
  });

  /**
   * Achado N1: o botão "Trocar senha" do Perfil era um botão morto. A regra
   * devolvia para a área qualquer rota do grupo `entrada`, e a tela de troca
   * mora lá. Estes dois casos falham na regra antiga.
   */
  it('quem já está dentro PODE abrir a troca de senha pelo Perfil', () => {
    expect(em(['entrada', 'trocar-senha'])).toEqual({ tipo: 'ficar' });
    expect(em(['entrada', 'trocar-senha'], { usuario: nutri })).toEqual({ tipo: 'ficar' });
  });

  it('mas continua sendo devolvido das outras telas de entrada', () => {
    expect(em(['entrada', 'entrar'])).toEqual({ tipo: 'ir', para: '/(paciente)' });
    expect(em(['entrada', 'cadastrar-nutricionista'], { usuario: nutri })).toEqual({
      tipo: 'ir',
      para: '/(nutricionista)',
    });
  });

  it('cada papel fica na sua área e é devolvido da área do outro', () => {
    expect(em(['(paciente)', 'progresso'])).toEqual({ tipo: 'ficar' });
    expect(em(['(nutricionista)'], { usuario: nutri })).toEqual({ tipo: 'ficar' });
    expect(em(['(nutricionista)', 'ferramentas'])).toEqual({ tipo: 'ir', para: '/(paciente)' });
    expect(em(['(paciente)', 'hoje'], { usuario: nutri })).toEqual({
      tipo: 'ir',
      para: '/(nutricionista)',
    });
  });

  it('a ficha do paciente é do nutricionista, e não é devolvida para a lista', () => {
    expect(em(['paciente', '[id]'], { usuario: nutri })).toEqual({ tipo: 'ficar' });
    // Para o paciente, essa rota não é dele.
    expect(em(['paciente', '[id]'])).toEqual({ tipo: 'ir', para: '/(paciente)' });
  });

  /**
   * A galeria estava inalcançável desde que existe: digitava-se `/dev/gallery`
   * e o roteador desfazia a navegação no quadro seguinte. O fiscal reclamou
   * duas vezes.
   */
  describe('a galeria de componentes', () => {
    it('abre em desenvolvimento, com ou sem sessão', () => {
      expect(em(['dev', 'gallery'], { emDesenvolvimento: true })).toEqual({ tipo: 'ficar' });
      expect(em(['dev', 'gallery'], { emDesenvolvimento: true, usuario: nutri })).toEqual({
        tipo: 'ficar',
      });
      expect(
        em(['dev', 'gallery'], { emDesenvolvimento: true, token: null, usuario: null }),
      ).toEqual({ tipo: 'ficar' });
    });

    it('em produção o grupo `dev` não tem exceção nenhuma', () => {
      // Sem sessão: vai para a entrada, como qualquer tela.
      expect(em(['dev', 'gallery'], { token: null, usuario: null })).toEqual({
        tipo: 'ir',
        para: ROTA_ENTRAR,
      });
      // Com sessão: volta para a área do papel.
      expect(em(['dev', 'gallery'])).toEqual({ tipo: 'ir', para: '/(paciente)' });
      expect(em(['dev', 'gallery'], { usuario: nutri })).toEqual({
        tipo: 'ir',
        para: '/(nutricionista)',
      });
    });

    it('a exceção vale para `dev` e só para `dev`, mesmo em desenvolvimento', () => {
      // O buraco a evitar: abrir o grupo não pode virar "sem sessão, fica onde
      // estiver". A área do paciente continua fechada para quem não entrou.
      expect(
        em(['(paciente)', 'perfil'], { emDesenvolvimento: true, token: null, usuario: null }),
      ).toEqual({ tipo: 'ir', para: ROTA_ENTRAR });
      expect(
        em(['(nutricionista)'], { emDesenvolvimento: true, token: null, usuario: null }),
      ).toEqual({ tipo: 'ir', para: ROTA_ENTRAR });
      expect(
        em(['paciente', '[id]'], { emDesenvolvimento: true, token: null, usuario: null }),
      ).toEqual({ tipo: 'ir', para: ROTA_ENTRAR });
      // E a área do outro papel continua sendo devolvida.
      expect(em(['(nutricionista)'], { emDesenvolvimento: true })).toEqual({
        tipo: 'ir',
        para: '/(paciente)',
      });
    });
  });

  it('a raiz não é entrada: ela redireciona', () => {
    expect(em([])).toEqual({ tipo: 'ir', para: '/(paciente)' });
  });
});

describe('areaDe', () => {
  it('leva cada papel para a sua área', () => {
    expect(areaDe('nutritionist')).toBe('/(nutricionista)');
    expect(areaDe('patient')).toBe('/(paciente)');
    expect(areaDe(undefined)).toBe('/(paciente)');
  });
});
