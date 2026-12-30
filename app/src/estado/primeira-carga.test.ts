import { describe, expect, it } from 'vitest';
import { controleDePrimeiraCarga } from './primeira-carga';

/**
 * O par montagem + foco, do jeito que o React o executa:
 * o efeito de montagem roda primeiro (está declarado antes), e o efeito de
 * foco logo em seguida, porque montar é também receber o foco.
 */
describe('controleDePrimeiraCarga', () => {
  it('não repete o pedido no foco que vem junto com a montagem', () => {
    const controle = controleDePrimeiraCarga<string>();
    controle.carregou('buscar#1');
    expect(controle.deveAtualizarAoFocar('buscar#1')).toBe(false);
  });

  it('atualiza ao voltar o foco depois (é o recarregar-ao-voltar, de propósito)', () => {
    const controle = controleDePrimeiraCarga<string>();
    controle.carregou('buscar#1');
    controle.deveAtualizarAoFocar('buscar#1'); // foco da montagem
    expect(controle.deveAtualizarAoFocar('buscar#1')).toBe(true);
    expect(controle.deveAtualizarAoFocar('buscar#1')).toBe(true);
  });

  it('nova carga (outra data, outro paciente) também tem o seu primeiro foco', () => {
    const controle = controleDePrimeiraCarga<string>();
    controle.carregou('buscar#1');
    expect(controle.deveAtualizarAoFocar('buscar#1')).toBe(false);

    controle.carregou('buscar#2');
    expect(controle.deveAtualizarAoFocar('buscar#2')).toBe(false);
    expect(controle.deveAtualizarAoFocar('buscar#2')).toBe(true);
  });

  it('foco com chave diferente da carregada atualiza', () => {
    const controle = controleDePrimeiraCarga<string>();
    controle.carregou('buscar#1');
    expect(controle.deveAtualizarAoFocar('buscar#2')).toBe(true);
  });

  it('foco sem carga nenhuma antes atualiza', () => {
    const controle = controleDePrimeiraCarga<string>();
    expect(controle.deveAtualizarAoFocar('buscar#1')).toBe(true);
  });
});
