import { describe, expect, it } from 'vitest';
import {
  ACESSIBILIDADE_PADRAO,
  PISO_DE_ESCALA,
  TAMANHO_DO_ICONE,
  TETO_COMBINADO,
  escalaCombinada,
  fatorDoTextoDoApp,
  saneiaAcessibilidade,
} from './acessibilidade';
import { tetoDeAmpliacao } from './tipografia';
import { PIOR_ROTULO, larguraNecessariaDaPilula, planoDaPilula } from './pilula';

/**
 * A soma de duas ampliações — o motivo pelo qual o designer tinha recusado a
 * chave de "texto maior" — virou uma conta com teste.
 */
describe('a escala do texto não soma com a do aparelho', () => {
  it('quem está em 1,0 e escolhe Grande vai a 1,3', () => {
    expect(escalaCombinada({ escalaDoSistema: 1, escolha: 'grande' })).toBeCloseTo(1.3);
    expect(fatorDoTextoDoApp({ escalaDoSistema: 1, escolha: 'grande' })).toBeCloseTo(1.3);
  });

  it('quem JÁ está em 1,3 e escolhe Grande não muda nada', () => {
    expect(escalaCombinada({ escalaDoSistema: 1.3, escolha: 'grande' })).toBeCloseTo(1.3);
    expect(fatorDoTextoDoApp({ escalaDoSistema: 1.3, escolha: 'grande' })).toBe(1);
  });

  it('quem está em 200% no aparelho nunca chega a 260%', () => {
    expect(escalaCombinada({ escalaDoSistema: 2, escolha: 'grande' })).toBe(2);
    expect(fatorDoTextoDoApp({ escalaDoSistema: 2, escolha: 'grande' })).toBe(1);
  });

  it('nada passa do teto combinado, em nenhuma combinação', () => {
    for (const sistema of [0.85, 1, 1.15, 1.3, 1.5, 1.8, 2, 2.4, 3.2]) {
      for (const escolha of ['sistema', 'medio', 'grande'] as const) {
        const combinada = escalaCombinada({ escalaDoSistema: sistema, escolha });
        expect(combinada).toBeLessThanOrEqual(TETO_COMBINADO);
        // E nunca ENCOLHE o que o aparelho pediu — exceto pelo próprio teto.
        expect(combinada).toBeGreaterThanOrEqual(Math.min(sistema, TETO_COMBINADO));
        expect(fatorDoTextoDoApp({ escalaDoSistema: sistema, escolha })).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('o piso oferecido no app cabe nos tetos por papel de texto', () => {
    // Um piso maior que o teto de um papel seria uma escolha que a tela ignora
    // em silêncio — pior do que não oferecer.
    const menorTeto = Math.min(...Object.values(tetoDeAmpliacao));
    for (const piso of Object.values(PISO_DE_ESCALA)) {
      expect(piso).toBeLessThanOrEqual(menorTeto);
    }
  });

  it('valor estranho em disco cai no padrão', () => {
    expect(saneiaAcessibilidade(null)).toEqual(ACESSIBILIDADE_PADRAO);
    expect(saneiaAcessibilidade({ texto: 'gigante', icone: 'minusculo' })).toEqual(
      ACESSIBILIDADE_PADRAO,
    );
    expect(saneiaAcessibilidade({ texto: 'grande', altoContraste: 'sim' })).toEqual({
      ...ACESSIBILIDADE_PADRAO,
      texto: 'grande',
    });
  });
});

/**
 * O pior caso real, que é o que o dono vai testar: letra grande E ícone grande
 * ao mesmo tempo, no aparelho mais estreito.
 */
describe('a barra continua cabendo com ícone grande e letra grande', () => {
  const papeis = [
    { nome: 'nutricionista', destinos: 3, rotulo: PIOR_ROTULO.nutricionista },
    { nome: 'paciente', destinos: 4, rotulo: PIOR_ROTULO.paciente },
  ] as const;

  for (const papel of papeis) {
    for (const icone of Object.values(TAMANHO_DO_ICONE)) {
      it(`${papel.nome} com ícone de ${icone} px e escala combinada de 1,3`, () => {
        const plano = planoDaPilula({
          larguraUtil: 320,
          destinos: papel.destinos,
          rotuloMedido: papel.rotulo,
          escala: escalaCombinada({ escalaDoSistema: 1, escolha: 'grande' }),
          icone,
        });
        // Ou cabe, ou corta, ou vira só-ícones. O que não pode é a caixa pedir
        // mais do que a pílula tem.
        expect(plano.espacoParaORotulo).toBeLessThanOrEqual(plano.larguraAberta);
        expect(plano.larguraMaximaDoAtivo).toBeLessThanOrEqual(plano.larguraAberta);
      });
    }
  }

  it('a necessidade de largura cresce com o ícone, e o teste sabe quanto', () => {
    const normal = larguraNecessariaDaPilula({
      rotuloMedido: PIOR_ROTULO.paciente,
      destinos: 4,
      escala: 1.3,
      icone: TAMANHO_DO_ICONE.normal,
    });
    const enorme = larguraNecessariaDaPilula({
      rotuloMedido: PIOR_ROTULO.paciente,
      destinos: 4,
      escala: 1.3,
      icone: TAMANHO_DO_ICONE.enorme,
    });
    expect(normal).toBe(333);
    expect(enorme).toBe(341);
  });
});
