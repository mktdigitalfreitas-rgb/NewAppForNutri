import { describe, expect, it } from 'vitest';
import { codigoCurto, dataDaAtualizacao, textoDaVersao, versaoEmUmaLinha } from './versao';

/**
 * O rodapé de versão do Perfil. É o texto que o paciente vai ler em voz alta
 * quando o profissional perguntar "o que aparece no rodapé?", e é a prova de
 * que uma atualização pelo ar chegou ao aparelho. Testar aqui é o que permite
 * conferir a frase sem celular na mão.
 */
describe('textoDaVersao', () => {
  it('no navegador (sem a biblioteca de atualizações) mostra só a versão do app', () => {
    expect(textoDaVersao({ versaoDoApp: '1.0.0', atualizacoesAtivas: false })).toEqual({
      versao: 'Versão 1.0.0',
      origem: null,
    });
    // Nem mesmo valores soltos do substituto web viram afirmação.
    expect(
      textoDaVersao({
        versaoDoApp: '1.0.0',
        atualizacoesAtivas: false,
        pacoteDaInstalacao: false,
        identificador: '',
      }).origem,
    ).toBeNull();
  });

  it('sem saber a versão do app, diz isso em vez de "Versão undefined"', () => {
    expect(textoDaVersao({}).versao).toBe('Versão do app não identificada');
    expect(textoDaVersao({ versaoDoApp: '   ' }).versao).toBe('Versão do app não identificada');
  });

  it('rodando o pacote que veio no APK, diz que é o original da instalação', () => {
    const texto = textoDaVersao({
      versaoDoApp: '1.0.0',
      atualizacoesAtivas: true,
      pacoteDaInstalacao: true,
      publicadaEm: new Date(2026, 11, 28, 9, 30),
      identificador: 'A1B2C3D4-5678-90AB-CDEF-1234567890AB',
    });
    expect(texto.versao).toBe('Versão 1.0.0');
    expect(texto.origem).toBe('Conteúdo original da instalação, de 28/12/2026 · código a1b2c3d4');
  });

  it('rodando uma atualização baixada, mostra a data e o código curto', () => {
    const texto = textoDaVersao({
      versaoDoApp: '1.0.0',
      atualizacoesAtivas: true,
      pacoteDaInstalacao: false,
      publicadaEm: new Date(2026, 11, 30, 14, 5),
      identificador: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
    });
    expect(texto.origem).toBe('Atualização de 30/12/2026 · código f47ac10b');
  });

  it('sem jargão: nada de updateId, manifesto ou build na tela', () => {
    const tudo = versaoEmUmaLinha({
      versaoDoApp: '1.0.0',
      atualizacoesAtivas: true,
      pacoteDaInstalacao: false,
      publicadaEm: new Date(2026, 11, 30),
      identificador: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
    }).toLowerCase();
    for (const palavra of ['updateid', 'manifest', 'build', 'embedded', 'runtime', 'ota']) {
      expect(tudo).not.toContain(palavra);
    }
  });

  it('atualização sem data ou sem identificador ainda diz o essencial', () => {
    expect(
      textoDaVersao({ versaoDoApp: '1.0.0', atualizacoesAtivas: true, pacoteDaInstalacao: false })
        .origem,
    ).toBe('Com uma atualização recebida pelo app');
    expect(
      textoDaVersao({
        versaoDoApp: '1.0.0',
        atualizacoesAtivas: true,
        pacoteDaInstalacao: true,
        identificador: 'abc',
      }).origem,
    ).toBe('Conteúdo original da instalação · código abc');
  });

  it('data inválida não vira "Invalid Date" nem derruba a frase', () => {
    expect(dataDaAtualizacao(new Date('não é data'))).toBeNull();
    expect(dataDaAtualizacao(null)).toBeNull();
    expect(
      textoDaVersao({
        versaoDoApp: '1.0.0',
        atualizacoesAtivas: true,
        pacoteDaInstalacao: false,
        publicadaEm: new Date('não é data'),
      }).origem,
    ).toBe('Com uma atualização recebida pelo app');
  });

  it('a data sai no formato de quem lê, com dia e mês de dois dígitos', () => {
    expect(dataDaAtualizacao(new Date(2027, 0, 5))).toBe('05/01/2027');
  });

  it('o código curto tem 8 caracteres em minúsculas, e some quando não existe', () => {
    expect(codigoCurto('F47AC10B-58CC-4372')).toBe('f47ac10b');
    expect(codigoCurto('')).toBeNull();
    expect(codigoCurto(null)).toBeNull();
    expect(codigoCurto(undefined)).toBeNull();
  });

  it('em uma linha só, junta versão e origem com separador', () => {
    expect(versaoEmUmaLinha({ versaoDoApp: '1.0.0', atualizacoesAtivas: false })).toBe(
      'Versão 1.0.0',
    );
    expect(
      versaoEmUmaLinha({
        versaoDoApp: '1.0.1',
        atualizacoesAtivas: true,
        pacoteDaInstalacao: false,
        publicadaEm: new Date(2026, 11, 30),
        identificador: 'abcdef1234',
      }),
    ).toBe('Versão 1.0.1 · Atualização de 30/12/2026 · código abcdef12');
  });
});
