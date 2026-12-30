import { describe, expect, it } from 'vitest';
import {
  ICONE_DA_ABA,
  PIOR_ROTULO,
  PISO_DO_ROTULO,
  larguraDoRotuloNaCaixa,
  larguraNecessariaDaPilula,
  larguraOcupadaPelaPilula,
  planoDaPilula,
} from './pilula';
import { ALVO_MINIMO_DE_TOQUE, RESPIRO_DA_PILULA } from './respiro';

/**
 * A conta que faltava: "o que o leiaute PRECISA × o que a pílula TEM".
 *
 * Nenhum dos 25 arquivos de teste do app renderiza componente, e esta conta
 * não existia em lugar nenhum — foi por aí que o defeito que o dono fotografou
 * chegou ao build publicado e lá ficou. Agora ela é função pura, e o pior caso
 * de cada papel (o rótulo mais largo, a fonte ampliada, o ícone aumentado) é
 * uma linha de teste.
 *
 * As larguras são as de aparelho de verdade: 320 (Android em "tamanho de
 * exibição: maior"), 360 (o celular mediano do Brasil), 390 (o aparelho do
 * dono) e 412 (a referência do Pixel, que é também o modo telefone do
 * computador).
 */

const LARGURAS = [320, 360, 390, 412] as const;
const ESCALAS = [1, 1.3] as const;
const PAPEIS = [
  { nome: 'nutricionista', destinos: 3, rotulo: PIOR_ROTULO.nutricionista },
  { nome: 'paciente', destinos: 4, rotulo: PIOR_ROTULO.paciente },
] as const;

describe('larguraNecessariaDaPilula', () => {
  it('é rótulo + 44 × (destinos − 1) + 111, com o ícone padrão', () => {
    expect(
      larguraNecessariaDaPilula({ rotuloMedido: 0, destinos: 1, escala: 1 }),
    ).toBe(111);
    expect(
      larguraNecessariaDaPilula({ rotuloMedido: 100, destinos: 4, escala: 1 }),
    ).toBe(100 + 44 * 3 + 111);
  });

  it('cresce com a escala do texto, até o teto do rótulo de aba (1,3)', () => {
    const a = larguraNecessariaDaPilula({ rotuloMedido: 100, destinos: 3, escala: 1 });
    const b = larguraNecessariaDaPilula({ rotuloMedido: 100, destinos: 3, escala: 1.3 });
    const c = larguraNecessariaDaPilula({ rotuloMedido: 100, destinos: 3, escala: 2 });
    expect(b).toBeGreaterThan(a);
    // 2,0 não pede mais do que 1,3: o rótulo de aba tem teto próprio, e contar
    // a escala crua inventaria uma necessidade que o texto nunca terá.
    expect(c).toBe(b);
  });

  it('cresce com o tamanho do ícone, pixel a pixel', () => {
    const padrao = larguraNecessariaDaPilula({ rotuloMedido: 80, destinos: 4, escala: 1 });
    const grande = larguraNecessariaDaPilula({
      rotuloMedido: 80,
      destinos: 4,
      escala: 1,
      icone: ICONE_DA_ABA + 8,
    });
    expect(grande - padrao).toBe(8);
  });

  /**
   * Os dois números que o fiscal mediu, e que são a parte do defeito que NÃO
   * era bug: com a fonte em 1,3 o paciente precisa de 333 px, e um Android em
   * "tamanho de exibição: maior" dá 320. Sem o modo só-ícones a barra do
   * paciente simplesmente não cabia nesse aparelho.
   */
  it('confere com a medição do fiscal: 310 e 333 px com a fonte em 1,3', () => {
    expect(
      larguraNecessariaDaPilula({
        rotuloMedido: PIOR_ROTULO.nutricionista,
        destinos: 3,
        escala: 1.3,
      }),
    ).toBe(310);
    expect(
      larguraNecessariaDaPilula({ rotuloMedido: PIOR_ROTULO.paciente, destinos: 4, escala: 1.3 }),
    ).toBe(333);
  });
});

describe('o pior rótulo de cada papel, em cada aparelho', () => {
  for (const papel of PAPEIS) {
    for (const largura of LARGURAS) {
      for (const escala of ESCALAS) {
        const caso = `${papel.nome} em ${largura} px com a fonte em ${escala}`;

        it(`${caso}: o rótulo pregado nunca passa do espaço disponível`, () => {
          const plano = planoDaPilula({
            larguraUtil: largura,
            destinos: papel.destinos,
            rotuloMedido: papel.rotulo,
            escala,
          });
          // A catraca da Rodada 8 pregava a PRIMEIRA medição como largura de
          // leiaute, inclusive a medição feita numa janela maior ou com o
          // ícone ainda sem fonte (largura 0). Aqui a medição entra exagerada
          // de propósito — 600 px, o dobro de qualquer pílula — e a saída
          // continua cabendo.
          for (const medida of [papel.rotulo, 600, 0]) {
            const caixa = larguraDoRotuloNaCaixa({
              rotuloMedido: medida,
              escala,
              espacoParaORotulo: plano.espacoParaORotulo,
            });
            expect(caixa).toBeLessThanOrEqual(plano.espacoParaORotulo);
          }
        });

        it(`${caso}: o conteúdo nunca é maior do que a caixa`, () => {
          const plano = planoDaPilula({
            larguraUtil: largura,
            destinos: papel.destinos,
            rotuloMedido: papel.rotulo,
            escala,
          });
          const caixa = plano.soIcones
            ? 0
            : larguraDoRotuloNaCaixa({
                rotuloMedido: 600,
                escala,
                espacoParaORotulo: plano.espacoParaORotulo,
              });
          const ocupado = larguraOcupadaPelaPilula({
            destinos: papel.destinos,
            larguraDoRotulo: caixa,
          });
          expect(ocupado).toBeLessThanOrEqual(plano.larguraAberta);
        });

        it(`${caso}: faltando espaço, a saída é reticências — nunca transbordo`, () => {
          const plano = planoDaPilula({
            larguraUtil: largura,
            destinos: papel.destinos,
            rotuloMedido: papel.rotulo,
            escala,
          });
          if (plano.rotuloInteiroCabe || plano.soIcones) return;
          const caixa = larguraDoRotuloNaCaixa({
            rotuloMedido: papel.rotulo,
            escala,
            espacoParaORotulo: plano.espacoParaORotulo,
          });
          // Cortado pelo espaço real: é o `maxWidth` que produz as reticências
          // DENTRO da bolha, em vez de um rótulo inteiro por cima do vizinho.
          expect(caixa).toBe(plano.espacoParaORotulo);
          expect(caixa).toBeLessThan(papel.rotulo * Math.min(escala, 1.3));
        });

        it(`${caso}: cada vizinho mantém o alvo mínimo de toque`, () => {
          const plano = planoDaPilula({
            larguraUtil: largura,
            destinos: papel.destinos,
            rotuloMedido: papel.rotulo,
            escala,
          });
          const sobra =
            plano.larguraAberta - RESPIRO_DA_PILULA * 2 - plano.larguraMaximaDoAtivo;
          expect(sobra).toBeGreaterThanOrEqual(
            (papel.destinos - 1) * ALVO_MINIMO_DE_TOQUE - 0.5,
          );
        });
      }
    }
  }

  /**
   * O caso da foto, em números: a barra da nutricionista no aparelho do dono.
   * Cabia com folga — a largura nunca foi o problema —, e tem de continuar
   * cabendo com rótulo inteiro, sem reticências.
   */
  it('a nutricionista em 390 px mostra o rótulo inteiro', () => {
    const plano = planoDaPilula({
      larguraUtil: 390,
      destinos: 3,
      rotuloMedido: PIOR_ROTULO.nutricionista,
      escala: 1,
    });
    expect(plano.rotuloInteiroCabe).toBe(true);
    expect(plano.soIcones).toBe(false);
  });

  it('o paciente em 320 px com a fonte em 1,3 não some: corta ou vira só ícones', () => {
    const plano = planoDaPilula({
      larguraUtil: 320,
      destinos: 4,
      rotuloMedido: PIOR_ROTULO.paciente,
      escala: 1.3,
    });
    expect(plano.rotuloInteiroCabe).toBe(false);
    const caixa = plano.soIcones
      ? 0
      : larguraDoRotuloNaCaixa({
          rotuloMedido: PIOR_ROTULO.paciente,
          escala: 1.3,
          espacoParaORotulo: plano.espacoParaORotulo,
        });
    expect(
      larguraOcupadaPelaPilula({ destinos: 4, larguraDoRotulo: caixa }),
    ).toBeLessThanOrEqual(plano.larguraAberta);
  });
});

describe('o piso do rótulo', () => {
  it('abaixo dele a barra vira só de ícones', () => {
    // Cinco destinos num aparelho estreito: o espaço do rótulo cai abaixo do
    // piso, e aí o rótulo deixa de informar enquanto continua custando largura
    // dos outros. Nesse ponto todos ficam só com ícone.
    const plano = planoDaPilula({
      larguraUtil: 320,
      destinos: 5,
      rotuloMedido: 69,
      escala: 1,
    });
    expect(plano.espacoParaORotulo).toBeLessThan(PISO_DO_ROTULO);
    expect(plano.soIcones).toBe(true);
  });

  it('o pior caso real — ícone grande E letra grande ao mesmo tempo — sempre cabe', () => {
    for (const papel of PAPEIS) {
      for (const largura of LARGURAS) {
        const plano = planoDaPilula({
          larguraUtil: largura,
          destinos: papel.destinos,
          rotuloMedido: papel.rotulo,
          escala: 1.3,
          // O maior ícone que a acessibilidade oferece: 24 → 32.
          icone: 32,
        });
        const caixa = plano.soIcones
          ? 0
          : larguraDoRotuloNaCaixa({
              rotuloMedido: 600,
              escala: 1.3,
              espacoParaORotulo: plano.espacoParaORotulo,
            });
        const ocupado = larguraOcupadaPelaPilula({
          destinos: papel.destinos,
          icone: 32,
          larguraDoRotulo: caixa,
        });
        expect(ocupado).toBeLessThanOrEqual(plano.larguraAberta);
      }
    }
  });

  it('nunca mostra rótulo em caixa menor que o piso', () => {
    for (const papel of PAPEIS) {
      for (const largura of LARGURAS) {
        for (const escala of ESCALAS) {
          for (const icone of [24, 28, 32]) {
            const plano = planoDaPilula({
              larguraUtil: largura,
              destinos: papel.destinos,
              rotuloMedido: papel.rotulo,
              escala,
              icone,
            });
            if (!plano.soIcones) {
              expect(plano.espacoParaORotulo).toBeGreaterThanOrEqual(
                PISO_DO_ROTULO * Math.min(escala, 1.3),
              );
            }
          }
        }
      }
    }
  });
});

/**
 * P2 da Rodada 11 — o piso de 56 px deixava um rótulo ilegível de pé.
 *
 * Medição do fiscal, no build publicado, papel do paciente, 320 px limpos,
 * letra em "Muito maior": `Progresso fs=18px maxW=77px CORTADO=true`. A conta
 * de `soIcones` pedia `77 < 56 × 1,3 = 72,8` — falso por 4,2 px —, e o
 * resultado era a pior das três saídas: um rótulo que existe, custa 77 px dos
 * vizinhos e não se deixa ler. Com o piso em 60, `77 < 78` e a barra assume o
 * modo só-ícones.
 */
describe('P2: o paciente em 320 px com a letra grande', () => {
  const PLANO = planoDaPilula({
    larguraUtil: 320,
    destinos: 4,
    rotuloMedido: PIOR_ROTULO.paciente,
    escala: 1.3,
  });

  it('é a caixa de 77 px que o fiscal mediu', () => {
    expect(PLANO.espacoParaORotulo).toBe(77);
  });

  it('não insiste num rótulo cortado: vira só ícones', () => {
    expect(PLANO.soIcones).toBe(true);
  });

  it('e com a letra normal o rótulo continua existindo — o piso não apagou nada', () => {
    const normal = planoDaPilula({
      larguraUtil: 320,
      destinos: 4,
      rotuloMedido: PIOR_ROTULO.paciente,
      escala: 1,
    });
    expect(normal.soIcones).toBe(false);
  });

  /**
   * O que o piso NÃO pode fazer: apagar rótulo em aparelho comum. 360 px é o
   * celular mais vendido no Brasil, e lá o rótulo fica, nos dois papéis.
   */
  it('em 360 px nenhum papel perde o rótulo na letra normal', () => {
    for (const papel of PAPEIS) {
      const plano = planoDaPilula({
        larguraUtil: 360,
        destinos: papel.destinos,
        rotuloMedido: papel.rotulo,
        escala: 1,
      });
      expect(plano.soIcones, `${papel.nome} perdeu o rótulo em 360 px`).toBe(false);
    }
  });
});
