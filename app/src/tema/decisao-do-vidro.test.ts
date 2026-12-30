import { describe, expect, it } from 'vitest';
import {
  deveMedirFps,
  ehASuperficieDaVez,
  motivoGlobalDoVidro,
  superficieOpaca,
  type Condicoes,
  type MotivoSemVidro,
} from './decisao-do-vidro';

/**
 * O vidro da moldura toca TODAS as telas. Na Rodada 5 a única rede sob essa
 * decisão era leitura humana, e o fiscal achou três coisas lendo. Estes testes
 * cobrem o que é lógica pura: quem manda no desfoque, qual superfície o pinta,
 * quando a superfície fica opaca de verdade e quando o medidor de fps liga.
 */

const tudoLiberado: Condicoes = {
  preferencia: 'sistema',
  reduzirDoSistema: false,
  travadoPorFps: false,
  plataformaDesfoca: true,
};

describe('motivoGlobalDoVidro — quem manda no desfoque', () => {
  it('desfoca quando ninguém impede', () => {
    expect(motivoGlobalDoVidro(tudoLiberado)).toBeNull();
  });

  it('a pessoa tem a primeira palavra: "Sem vidro" desliga', () => {
    expect(motivoGlobalDoVidro({ ...tudoLiberado, preferencia: 'opaco' })).toBe('preferencia');
  });

  it('"Reduzir transparência" do aparelho desliga mesmo com a preferência em Sistema', () => {
    expect(motivoGlobalDoVidro({ ...tudoLiberado, reduzirDoSistema: true })).toBe('sistema');
  });

  it('plataforma que não pinta desfoque (Android) não desfoca', () => {
    expect(motivoGlobalDoVidro({ ...tudoLiberado, plataformaDesfoca: false })).toBe('plataforma');
  });

  it('o piso de fps desliga pelo resto da sessão', () => {
    expect(motivoGlobalDoVidro({ ...tudoLiberado, travadoPorFps: true })).toBe('fps');
  });

  it('a escolha da pessoa vence o motivo do aparelho no texto mostrado', () => {
    // Os dois impedem; quem a galeria deve nomear é a pessoa, não o aparelho.
    const motivo = motivoGlobalDoVidro({
      ...tudoLiberado,
      preferencia: 'opaco',
      reduzirDoSistema: true,
      travadoPorFps: true,
      plataformaDesfoca: false,
    });
    expect(motivo).toBe('preferencia');
  });
});

describe('ehASuperficieDaVez — uma superfície desfocada por vez', () => {
  const moldura = { id: 1, camada: 'moldura' as const };
  const folha = { id: 2, camada: 'folha' as const };

  it('sem ninguém registrado, ninguém desfoca', () => {
    expect(ehASuperficieDaVez([], 1, 'moldura')).toBe(false);
  });

  it('com uma só, é ela', () => {
    expect(ehASuperficieDaVez([moldura], 1, 'moldura')).toBe(true);
  });

  it('entre iguais, quem registrou primeiro ganha', () => {
    const outra = { id: 3, camada: 'moldura' as const };
    expect(ehASuperficieDaVez([moldura, outra], 1, 'moldura')).toBe(true);
    expect(ehASuperficieDaVez([moldura, outra], 3, 'moldura')).toBe(false);
  });

  it('a folha TOMA o desfoque da moldura, mesmo tendo registrado depois', () => {
    expect(ehASuperficieDaVez([moldura, folha], 2, 'folha')).toBe(true);
    expect(ehASuperficieDaVez([moldura, folha], 1, 'moldura')).toBe(false);
  });

  it('fechada a folha, o desfoque volta para a moldura', () => {
    expect(ehASuperficieDaVez([moldura], 1, 'moldura')).toBe(true);
  });

  it('id certo com camada errada não desfoca', () => {
    expect(ehASuperficieDaVez([moldura], 1, 'folha')).toBe(false);
  });
});

describe('superficieOpaca — "Sem vidro" tem de ser sem vidro', () => {
  it('fica opaca quando a translucidez foi recusada', () => {
    const recusas: MotivoSemVidro[] = ['preferencia', 'sistema', 'fps'];
    for (const motivo of recusas) expect(superficieOpaca(motivo)).toBe(true);
  });

  it('segue translúcida quando o desfoque só não coube agora', () => {
    // `ocupado`: continua sendo vidro, apenas não é a superfície que desfoca.
    expect(superficieOpaca('ocupado')).toBe(false);
    // `plataforma`: no Android a moldura é translúcida e fosca por cor, e isso
    // é uma escolha declarada em docs/DESIGN.md, não uma degradação.
    expect(superficieOpaca('plataforma')).toBe(false);
  });

  it('a superfície que está desfocando não é opaca', () => {
    expect(superficieOpaca('pintando')).toBe(false);
  });
});

describe('deveMedirFps — não medir o custo do que não existe', () => {
  const base = {
    permitido: true,
    superficies: 1,
    jaMediu: false,
    travadoPorFps: false,
    semMedidor: false,
  };

  it('mede quando há desfoque de verdade na tela e ainda não há veredito', () => {
    expect(deveMedirFps(base)).toBe(true);
  });

  it('NÃO mede onde o desfoque nunca é pintado (Android: permitido = false)', () => {
    // Era o achado de desempenho: 3,5 s de contagem de quadros a cada abertura
    // do app, medindo o custo de um desfoque que a plataforma não pinta.
    expect(deveMedirFps({ ...base, permitido: false })).toBe(false);
  });

  it('não mede sem superfície de vidro montada', () => {
    expect(deveMedirFps({ ...base, superficies: 0 })).toBe(false);
  });

  it('mede uma vez por sessão', () => {
    expect(deveMedirFps({ ...base, jaMediu: true })).toBe(false);
    expect(deveMedirFps({ ...base, travadoPorFps: true })).toBe(false);
  });

  it('a galeria desliga o medidor para demonstrar o vidro', () => {
    expect(deveMedirFps({ ...base, semMedidor: true })).toBe(false);
  });
});
