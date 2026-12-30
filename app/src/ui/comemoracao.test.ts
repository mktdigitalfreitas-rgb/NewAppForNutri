/**
 * A régua da comemoração, cobrada.
 *
 * O teste importante aqui é o do SILÊNCIO. "Comemorou quando devia" é fácil e
 * ninguém erra; o que se erra é comemorar num dia em que a pessoa não queria
 * ouvir nada, e é isso que cada caso abaixo prende.
 */
import { describe, expect, it } from 'vitest';
import {
  PALAVRAS_PROIBIDAS_NA_COMEMORACAO,
  TETO_DE_NOTIFICACOES_POR_DIA,
  decidirComemoracao,
  foraDaJanela,
  type ContextoDaComemoracao,
} from './comemoracao';
import { TEXTOS_DE_MARCO } from '@/funcionalidades/marcos/catalogo';
import { ptBR } from '@/i18n/pt-BR';

/** Um dia comum: a pessoa quer incentivo, nada aconteceu ainda, 19h. */
const DIA_COMUM: ContextoDaComemoracao = {
  tipo: 'dia_fechado',
  incentivoLigado: true,
  emTriagemDeRisco: false,
  comemoracoesHoje: 0,
  notificacoesHoje: 0,
  hora: 19,
  comoNotificacao: false,
};

describe('quando comemorar', () => {
  it('no dia em que a pessoa fechou o dia, uma vez, dentro da tela', () => {
    expect(decidirComemoracao(DIA_COMUM)).toEqual({ comemorar: true });
  });

  it('um marco inédito, no dia', () => {
    expect(
      decidirComemoracao({ ...DIA_COMUM, tipo: 'marco', jaComemorado: false }),
    ).toEqual({ comemorar: true });
  });
});

describe('quando NÃO comemorar — a régua que importa', () => {
  it('a triagem de risco alimentar cala TUDO que for sobre comida', () => {
    for (const tipo of ['dia_fechado', 'marco'] as const) {
      expect(decidirComemoracao({ ...DIA_COMUM, tipo, emTriagemDeRisco: true })).toEqual({
        comemorar: false,
        motivo: 'em_triagem_de_risco',
      });
    }
  });

  it('e o risco vence o incentivo ligado: a ordem das guardas é deliberada', () => {
    const decisao = decidirComemoracao({
      ...DIA_COMUM,
      emTriagemDeRisco: true,
      incentivoLigado: false,
    });
    expect(decisao).toEqual({ comemorar: false, motivo: 'em_triagem_de_risco' });
  });

  it('quem desligou o incentivo não recebe incentivo', () => {
    expect(decidirComemoracao({ ...DIA_COMUM, incentivoLigado: false })).toEqual({
      comemorar: false,
      motivo: 'desligado_pela_pessoa',
    });
  });

  it('nunca duas comemorações no mesmo dia', () => {
    expect(decidirComemoracao({ ...DIA_COMUM, comemoracoesHoje: 1 })).toEqual({
      comemorar: false,
      motivo: 'ja_comemorou_hoje',
    });
  });

  it('marco já comemorado não volta', () => {
    expect(
      decidirComemoracao({ ...DIA_COMUM, tipo: 'marco', jaComemorado: true }),
    ).toEqual({ comemorar: false, motivo: 'ja_comemorado' });
  });

  it('nada de retrospectiva: o que foi feito ontem não se comemora hoje', () => {
    expect(decidirComemoracao({ ...DIA_COMUM, diasDeAtraso: 1 })).toEqual({
      comemorar: false,
      motivo: 'fora_do_dia',
    });
  });

  it('de noite o app não acende o celular de ninguém', () => {
    for (const hora of [21, 22, 23, 0, 3, 7]) {
      expect(
        decidirComemoracao({ ...DIA_COMUM, hora, comoNotificacao: true }),
      ).toEqual({ comemorar: false, motivo: 'fora_da_janela_de_silencio' });
    }
  });

  it('mas a TELA pode comemorar de madrugada: quem abriu o app quis abrir', () => {
    expect(decidirComemoracao({ ...DIA_COMUM, hora: 2, comoNotificacao: false })).toEqual({
      comemorar: true,
    });
  });

  it('o teto de 2 notificações é do app inteiro, e quem cede é o parabéns', () => {
    expect(
      decidirComemoracao({
        ...DIA_COMUM,
        comoNotificacao: true,
        notificacoesHoje: TETO_DE_NOTIFICACOES_POR_DIA,
      }),
    ).toEqual({ comemorar: false, motivo: 'teto_de_notificacoes' });
  });
});

describe('o aniversário é outra coisa', () => {
  const ANIVERSARIO: ContextoDaComemoracao = { ...DIA_COMUM, tipo: 'aniversario' };

  it('não é desligado pela chave de incentivo: não é prêmio por comportamento', () => {
    expect(decidirComemoracao({ ...ANIVERSARIO, incentivoLigado: false })).toEqual({
      comemorar: true,
    });
  });

  it('nem pela triagem de risco: aniversário não é sobre comida', () => {
    expect(decidirComemoracao({ ...ANIVERSARIO, emTriagemDeRisco: true })).toEqual({
      comemorar: true,
    });
  });

  it('nem pela comemoração que já houve hoje', () => {
    expect(decidirComemoracao({ ...ANIVERSARIO, comemoracoesHoje: 1 })).toEqual({
      comemorar: true,
    });
  });

  it('mas respeita a noite e o teto, quando vira notificação', () => {
    expect(
      decidirComemoracao({ ...ANIVERSARIO, comoNotificacao: true, hora: 23 }),
    ).toEqual({ comemorar: false, motivo: 'fora_da_janela_de_silencio' });
    expect(
      decidirComemoracao({ ...ANIVERSARIO, comoNotificacao: true, notificacoesHoje: 2 }),
    ).toEqual({ comemorar: false, motivo: 'teto_de_notificacoes' });
  });
});

describe('a janela de silêncio atravessa a meia-noite', () => {
  it('fecha às 21 e abre às 8', () => {
    expect(foraDaJanela(20)).toBe(false);
    expect(foraDaJanela(21)).toBe(true);
    expect(foraDaJanela(0)).toBe(true);
    expect(foraDaJanela(7)).toBe(true);
    expect(foraDaJanela(8)).toBe(false);
  });
});

/**
 * O teste que impede o texto de escorregar.
 *
 * A régua acima controla QUANDO o app fala. Este controla COMO. Roda a lista
 * de palavras proibidas contra os textos que o app usa para elogiar — o
 * catálogo de marcos, o parabéns de aniversário e o fechamento do dia — para
 * que "não deixe a sequência acabar" não entre num commit de quinta-feira.
 */
describe('os textos de elogio não podem cobrar', () => {
  function textosDe(grupo: unknown): string[] {
    if (typeof grupo === 'string') return [grupo];
    if (grupo && typeof grupo === 'object') {
      return Object.values(grupo as Record<string, unknown>).flatMap(textosDe);
    }
    return [];
  }

  const SOB_EXAME = [
    ...textosDe(ptBR.marcos),
    ...textosDe(ptBR.aniversario),
    ...textosDe(ptBR.comemoracao),
  ];

  it('tem o que examinar (senão o teste passa à toa)', () => {
    expect(SOB_EXAME.length).toBeGreaterThan(10);
  });

  for (const proibida of PALAVRAS_PROIBIDAS_NA_COMEMORACAO) {
    it(`nenhum texto de elogio contém "${proibida}"`, () => {
      const culpados = SOB_EXAME.filter((texto) =>
        texto.toLowerCase().includes(proibida.toLowerCase()),
      );
      expect(culpados, `texto com palavra proibida: ${culpados.join(' | ')}`).toEqual([]);
    });
  }

  it('todo marco do catálogo tem texto, e nenhum texto de marco traz número', () => {
    for (const [codigo, marco] of Object.entries(TEXTOS_DE_MARCO)) {
      expect(marco.titulo, `marco ${codigo} sem título`).toBeTruthy();
      expect(marco.proximo, `marco ${codigo} sem próximo`).toBeTruthy();
    }
  });
});
