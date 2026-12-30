import { describe, expect, it } from 'vitest';
import {
  FAIXA_DO_TOPO,
  LARGURA_DE_TELEFONE,
  LIMIAR_DO_COMPUTADOR,
  LIMIAR_DO_ROTULO,
  MEDIDA_DO_TEXTO,
  PALCO,
  TRILHO_COM_ROTULO,
  TRILHO_SO_ICONE,
  formaDaJanela,
  saneiaVisao,
} from './computador';

/**
 * O teste que importa mais do que todos os outros deste arquivo:
 * **abaixo de 1024 px nada muda**. Se um dia alguém mexer nos limiares e a
 * tela pequena ganhar trilho, palco largo ou botão de alternar, isto quebra.
 */
describe('a tela pequena não muda', () => {
  const estreitas = [320, 360, 390, 412, 430, 768, 834, 1023];

  it('não ganha trilho, nem palco largo, nem botão', () => {
    for (const largura of estreitas) {
      const forma = formaDaJanela({ largura, naWeb: true });
      expect(forma.computador, `${largura}px`).toBe(false);
      expect(forma.trilho).toBe('nenhum');
      expect(forma.larguraDoTrilho).toBe(0);
      expect(forma.palco).toBe(720);
      expect(forma.podeAlternar).toBe(false);
      expect(forma.modoTelefone).toBe(false);
      expect(forma.faixaDoTopo).toBe(0);
    }
  });

  it('nem mesmo com a visão de telefone gravada no aparelho', () => {
    for (const largura of estreitas) {
      const forma = formaDaJanela({ largura, visao: 'telefone', naWeb: true });
      expect(forma.modoTelefone, `${largura}px`).toBe(false);
      expect(forma.palco).toBe(720);
    }
  });
});

describe('o trilho lateral', () => {
  it('aparece exatamente em 1024', () => {
    expect(formaDaJanela({ largura: LIMIAR_DO_COMPUTADOR - 1 }).trilho).toBe('nenhum');
    expect(formaDaJanela({ largura: LIMIAR_DO_COMPUTADOR }).trilho).toBe('icone');
  });

  it('é só ícone entre 1024 e 1199, e ganha rótulo em 1200', () => {
    expect(formaDaJanela({ largura: 1024 }).larguraDoTrilho).toBe(TRILHO_SO_ICONE);
    expect(formaDaJanela({ largura: LIMIAR_DO_ROTULO - 1 }).larguraDoTrilho).toBe(TRILHO_SO_ICONE);
    expect(formaDaJanela({ largura: LIMIAR_DO_ROTULO }).larguraDoTrilho).toBe(TRILHO_COM_ROTULO);
    expect(formaDaJanela({ largura: 1920 }).trilho).toBe('rotulo');
  });

  it('não depende da web: um tablet deitado o ganha igual', () => {
    expect(formaDaJanela({ largura: 1280, naWeb: false }).trilho).toBe('rotulo');
  });
});

describe('o palco', () => {
  it('para em 1120, por mais larga que seja a janela', () => {
    for (const largura of [1024, 1440, 1920, 3840]) {
      expect(formaDaJanela({ largura }).palco).toBe(PALCO);
    }
  });

  /**
   * A conta que escolheu o 1120: em 1440 o leiaute preenche a tela sem
   * desperdiçar margem — trilho + respiro dos dois lados + palco ≥ 1440.
   */
  it('em 1440 o palco cabe inteiro e quase não sobra margem', () => {
    const forma = formaDaJanela({ largura: 1440 });
    const disponivel = 1440 - forma.larguraDoTrilho - 32 * 2; // 1136
    expect(forma.palco).toBeLessThanOrEqual(disponivel);
    // 16 px de folga: o palco preenche 1440 sem centralizar de forma visível.
    expect(disponivel - forma.palco).toBeLessThan(32);
  });

  it('divide nas duas colunas sem nenhuma cair abaixo de um celular', () => {
    // Nutricionista: 360 + 24 + 736. Paciente: 676 + 24 + 420.
    expect(360 + 24 + 736).toBe(PALCO);
    expect(676 + 24 + 420).toBe(PALCO);
    expect(Math.min(360, 736, 676, 420)).toBeGreaterThanOrEqual(360);
  });

  it('deixa o texto corrido mais estreito do que o palco', () => {
    expect(MEDIDA_DO_TEXTO).toBeLessThan(PALCO);
  });

  /*
    O teste de `PALCO_LARGO` saiu junto com a constante (Rodada 9): ele era o
    único lugar do app que a mencionava, e um teste que prova a coerência de um
    número que tela nenhuma usa prova só que o número existe. O porquê de
    apagar em vez de aplicar está em `computador.ts`.
  */
});

describe('o botão de trocar de leiaute', () => {
  it('só existe na web e só a partir de 1024', () => {
    expect(formaDaJanela({ largura: 1440, naWeb: true }).podeAlternar).toBe(true);
    expect(formaDaJanela({ largura: 1440, naWeb: false }).podeAlternar).toBe(false);
    expect(formaDaJanela({ largura: 1023, naWeb: true }).podeAlternar).toBe(false);
  });

  it('no modo telefone desfaz o trilho e estreita o palco', () => {
    const forma = formaDaJanela({ largura: 1440, visao: 'telefone', naWeb: true });
    expect(forma.modoTelefone).toBe(true);
    expect(forma.computador).toBe(false);
    expect(forma.trilho).toBe('nenhum');
    expect(forma.palco).toBe(LARGURA_DE_TELEFONE);
    // E o botão continua lá: sem ele não há como voltar.
    expect(forma.podeAlternar).toBe(true);
    // A faixa fica FORA do aparelho: a pré-visualização não ganha vão nenhum.
    expect(forma.faixaDoTopo).toBe(0);
  });

  it('no computador a faixa do topo reserva espaço para não cobrir a engrenagem', () => {
    expect(formaDaJanela({ largura: 1440, naWeb: true }).faixaDoTopo).toBe(FAIXA_DO_TOPO);
    // Sem botão não há faixa: o app nativo em tablet não ganha vão nenhum.
    expect(formaDaJanela({ largura: 1440, naWeb: false }).faixaDoTopo).toBe(0);
  });

  it('a largura útil no modo telefone é a do telefone, não a da janela', () => {
    expect(formaDaJanela({ largura: 1920, visao: 'telefone', naWeb: true }).larguraUtil).toBe(
      LARGURA_DE_TELEFONE,
    );
    expect(formaDaJanela({ largura: 1440 }).larguraUtil).toBe(1440 - TRILHO_COM_ROTULO);
  });
});

describe('a escolha guardada', () => {
  it('só aceita os dois valores que existem', () => {
    expect(saneiaVisao('telefone')).toBe('telefone');
    expect(saneiaVisao('computador')).toBe('computador');
    for (const lixo of [null, undefined, '', 'celular', 42, {}, ['telefone']]) {
      expect(saneiaVisao(lixo)).toBe('computador');
    }
  });
});
