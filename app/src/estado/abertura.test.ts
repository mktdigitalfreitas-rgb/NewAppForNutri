import { beforeEach, describe, expect, it } from 'vitest';
import {
  aberturaTerminou,
  aoTerminarAAbertura,
  formatarAbertura,
  marcar,
  reiniciarAberturaParaTeste,
  type Marco,
} from './abertura';

describe('formatarAbertura', () => {
  it('põe as etapas na ordem da abertura, não na ordem em que chegaram', () => {
    // A confirmação da sessão termina DEPOIS da primeira tela agora; a fonte
    // pode terminar a qualquer momento. O quadro tem de contar a história na
    // ordem certa mesmo assim.
    const marcos: Marco[] = [
      { etapa: 'modulo', em: 300 },
      { etapa: 'sessao-confirmada', em: 1800 },
      { etapa: 'primeira-tela', em: 410 },
      { etapa: 'aparencia', em: 380 },
    ];
    const linha = formatarAbertura(marcos);
    expect(linha.indexOf('modulo')).toBeLessThan(linha.indexOf('aparencia'));
    expect(linha.indexOf('aparencia')).toBeLessThan(linha.indexOf('primeira-tela'));
    expect(linha.indexOf('primeira-tela')).toBeLessThan(linha.indexOf('sessao-confirmada'));
  });

  it('mostra o tempo de cada etapa e o quanto ela custou', () => {
    expect(
      formatarAbertura([
        { etapa: 'modulo', em: 300 },
        { etapa: 'primeira-tela', em: 410 },
      ]),
    ).toBe('modulo=300ms +300ms | primeira-tela=410ms +110ms');
  });

  it('mostra a nota quando há uma', () => {
    expect(formatarAbertura([{ etapa: 'sessao-guardada', em: 12, nota: 'sem token' }])).toBe(
      'sessao-guardada=12ms +12ms (sem token)',
    );
  });

  it('nunca imprime diferença negativa', () => {
    const linha = formatarAbertura([
      { etapa: 'primeira-tela', em: 410 },
      { etapa: 'fontes', em: 50 },
    ]);
    expect(linha).not.toContain('+-');
  });
});

/**
 * O aviso de "a abertura terminou".
 *
 * Existe para que coisas secundárias com rede — o contador de mensagens não
 * lidas, a faixa da semana na coluna do computador — esperem a pessoa já estar
 * vendo o conteúdo. Sem ele, a alternativa seria um `setTimeout` arbitrário,
 * que é adivinhação e envelhece mal.
 */
describe('aoTerminarAAbertura', () => {
  beforeEach(() => {
    reiniciarAberturaParaTeste();
  });

  it('avisa quando o conteúdo aparece, e não antes', () => {
    let avisos = 0;
    aoTerminarAAbertura(() => {
      avisos += 1;
    });
    expect(avisos).toBe(0);
    // Outras etapas não disparam: só o conteúdo encerra a abertura.
    marcar('primeira-tela');
    marcar('fontes');
    expect(avisos).toBe(0);
    marcar('primeiro-conteudo');
    expect(avisos).toBe(1);
  });

  it('quem chega depois é avisado na hora', () => {
    marcar('primeiro-conteudo');
    let avisado = false;
    aoTerminarAAbertura(() => {
      avisado = true;
    });
    expect(avisado).toBe(true);
    expect(aberturaTerminou()).toBe(true);
  });

  it('cancelar a inscrição impede o aviso', () => {
    let avisos = 0;
    const cancelar = aoTerminarAAbertura(() => {
      avisos += 1;
    });
    cancelar();
    marcar('primeiro-conteudo');
    expect(avisos).toBe(0);
  });

  it('avisa uma vez só, mesmo com a marca repetida', () => {
    let avisos = 0;
    aoTerminarAAbertura(() => {
      avisos += 1;
    });
    marcar('primeiro-conteudo');
    marcar('primeiro-conteudo');
    expect(avisos).toBe(1);
  });
});
