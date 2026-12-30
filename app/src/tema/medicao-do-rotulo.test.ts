/**
 * O teste que faltava: a FIAÇÃO da medição do rótulo de aba.
 *
 * `pilula.test.ts` prova a aritmética e provou certo — e a catraca foi
 * publicada mesmo assim, porque o defeito morava no estado guardado do
 * componente, não na conta. Aqui se prova a outra metade: que uma medição só
 * sobrevive enquanto o mundo em que ela foi tirada sobrevive.
 *
 * O caso de regressão abaixo é o do fiscal, com os números dele.
 */

import { describe, expect, it } from 'vitest';
import {
  aplicarMedicao,
  chaveDaMedicao,
  medicaoVazia,
  medicaoVigente,
  tamanhoDesenhadoDoRotulo,
  tetoDoRotulo,
  type InsumosDaMedicao,
} from './medicao-do-rotulo';
import { PIOR_ROTULO } from './pilula';
import { tetoDeMoldura } from './tipografia';

/**
 * Nutricionista em 320 px, ícone padrão, letra no tamanho do aparelho.
 *
 * O `satisfies Record<keyof InsumosDaMedicao, unknown>` é o P3 da Rodada 11, e
 * é pequeno mas vale escrever por quê. O caso "muda quando qualquer insumo
 * muda" percorre `Object.keys(BASE)` — os campos da CONSTANTE, não os do
 * TIPO. Um insumo novo e **opcional** acrescentado a `InsumosDaMedicao`
 * passava calado por 17 testes e pelo `tsc`: a constante continuava válida
 * como `InsumosDaMedicao`, a varredura simplesmente não o via, e a chave
 * podia esquecê-lo sem ninguém reclamar. Com o `satisfies`, `keyof` inclui o
 * campo opcional, `Record` o torna obrigatório e a constante **para de
 * compilar** até que ele entre aqui — e, entrando aqui, entra na varredura.
 */
const BASE = {
  rotulo: 'Ferramentas',
  tamanhoDaFonte: 14,
  tamanhoDoIcone: 24,
  espacoParaORotulo: 85,
  soIcones: false,
} satisfies InsumosDaMedicao & Record<keyof InsumosDaMedicao, unknown>;

describe('a chave da medição', () => {
  /**
   * O teste que teria pego o P1 antes de publicar.
   *
   * Não afirma "a fonte entra na chave" — afirma que CADA insumo entra. Se
   * alguém acrescentar um insumo ao tipo e esquecer de incluí-lo na chave, este
   * caso falha, porque percorre os campos do próprio objeto em vez de uma lista
   * escrita à mão.
   */
  it('muda quando qualquer insumo muda — um a um, sem exceção', () => {
    const outro = {
      rotulo: 'Progresso',
      tamanhoDaFonte: 18,
      tamanhoDoIcone: 32,
      espacoParaORotulo: 110,
      soIcones: true,
    } satisfies InsumosDaMedicao & Record<keyof InsumosDaMedicao, unknown>;
    const campos = Object.keys(BASE) as (keyof InsumosDaMedicao)[];
    expect(campos).toHaveLength(5);
    for (const campo of campos) {
      const mexido = { ...BASE, [campo]: outro[campo] } as InsumosDaMedicao;
      expect(mexido[campo], `o caso de ${campo} não muda nada`).not.toBe(BASE[campo]);
      expect(chaveDaMedicao(mexido), `${campo} ficou de fora da chave`).not.toBe(
        chaveDaMedicao(BASE),
      );
    }
  });

  it('é a mesma para o mesmo mundo', () => {
    expect(chaveDaMedicao({ ...BASE })).toBe(chaveDaMedicao(BASE));
  });

  it('não confunde dois mundos pela emenda dos campos', () => {
    // Sem separador, 'ab' + 14 e 'a' + 'b14' dariam a mesma emenda.
    expect(chaveDaMedicao({ ...BASE, rotulo: 'ab', tamanhoDaFonte: 14 })).not.toBe(
      chaveDaMedicao({ ...BASE, rotulo: 'a', tamanhoDaFonte: 14 }),
    );
  });
});

describe('a medição vigente', () => {
  it('reaproveita a medição enquanto o mundo é o mesmo', () => {
    const chave = chaveDaMedicao(BASE);
    const guardada = aplicarMedicao(medicaoVazia(chave), 85);
    expect(medicaoVigente(guardada, chave)).toBe(guardada);
  });

  it('descarta a medição assim que o mundo muda', () => {
    const guardada = aplicarMedicao(medicaoVazia(chaveDaMedicao(BASE)), 85);
    const nova = chaveDaMedicao({ ...BASE, tamanhoDaFonte: 18 });
    expect(medicaoVigente(guardada, nova)).toEqual({ chave: nova, largura: 0 });
  });
});

describe('aplicar uma medição nova', () => {
  it('arredonda para cima: meio pixel a menos corta a última letra', () => {
    expect(aplicarMedicao(medicaoVazia('k'), 109.8).largura).toBe(110);
  });

  it('devolve a mesma referência quando nada muda, para não girar em falso', () => {
    const uma = aplicarMedicao(medicaoVazia('k'), 85);
    expect(aplicarMedicao(uma, 85)).toBe(uma);
    expect(aplicarMedicao(uma, 92)).not.toBe(uma);
  });

  it('ignora medida não positiva (primeiro quadro, ícone sem fonte ainda)', () => {
    const vazia = medicaoVazia('k');
    expect(aplicarMedicao(vazia, 0)).toBe(vazia);
    expect(aplicarMedicao(vazia, -3)).toBe(vazia);
    expect(aplicarMedicao(vazia, Number.NaN)).toBe(vazia);
  });
});

describe('o teto do rótulo', () => {
  it('é o espaço inteiro enquanto ninguém mediu neste mundo', () => {
    expect(tetoDoRotulo({ medicao: medicaoVazia('k'), espacoParaORotulo: 110 })).toBe(110);
  });

  it('é a medição, quando ela cabe', () => {
    expect(
      tetoDoRotulo({ medicao: { chave: 'k', largura: 85 }, espacoParaORotulo: 110 }),
    ).toBe(85);
  });

  it('é cortado pelo espaço, quando a medição é maior que a caixa', () => {
    expect(
      tetoDoRotulo({ medicao: { chave: 'k', largura: 140 }, espacoParaORotulo: 110 }),
    ).toBe(110);
  });
});

/**
 * A REGRESSÃO, com os números do fiscal.
 *
 * ```
 * nutricionista, 320 px, aba Ferramentas (rótulo 85 px, maxWidth 85 px)
 * → engrenagem → Acessibilidade → "Muito maior" (só a letra)
 * → tocar Ferramentas na própria barra, SEM recarregar:
 *       fs=18px  maxWidth=85px  texto=85  CORTADO (110/85)
 * → depois de recarregar: maxWidth=110px, texto 109,8, inteiro
 * ```
 *
 * Reproduzida sem componente nenhum, porque o errado nunca foi a conta: era
 * guardar `85` e continuar usando depois que a letra foi de 14 para 18 px.
 *
 * O espaço da caixa entra como PARÂMETRO, e não derivado de uma largura de
 * janela, por honestidade: o que o fiscal leu no DOM foi o teto e o texto, não
 * o espaço; e o defeito é o mesmo em qualquer caixa — recarregar não podia ser
 * a única forma de a medição valer de novo.
 */
describe('regressão P1: mudar a letra pela engrenagem, sem recarregar', () => {
  /** O rótulo "Ferramentas" a 14 px e a 18 px, medido no DOM pelo fiscal. */
  const MEDIDO = { normal: 85, muitoMaior: 109.8 } as const;

  /** A caixa apertada do papel do paciente em 390 px, a do caso do fiscal, e folgada. */
  const ESPACOS = [77, 110, 140] as const;

  for (const espacoParaORotulo of ESPACOS) {
    it(`com ${espacoParaORotulo} px de caixa, o teto deixa de ser o de 14 px`, () => {
      const insumos: InsumosDaMedicao = {
        rotulo: 'Ferramentas',
        tamanhoDaFonte: 14,
        tamanhoDoIcone: 24,
        espacoParaORotulo,
        soIcones: false,
      };

      // Mundo 1: letra do aparelho. Mede 85, e o teto é 85 cortado pela caixa.
      const chave14 = chaveDaMedicao(insumos);
      const medido14 = aplicarMedicao(medicaoVazia(chave14), MEDIDO.normal);
      const teto14 = tetoDoRotulo({ medicao: medido14, espacoParaORotulo });
      expect(teto14).toBe(Math.min(MEDIDO.normal, espacoParaORotulo));

      // Mundo 2: "Muito maior". 14 px → 18 px, e a medição velha não vale mais.
      const chave18 = chaveDaMedicao({ ...insumos, tamanhoDaFonte: 18 });
      const vigente = medicaoVigente(medido14, chave18);
      expect(vigente.largura).toBe(0);

      // No quadro imediato o teto é a caixa INTEIRA — nunca mais o teto velho.
      expect(tetoDoRotulo({ medicao: vigente, espacoParaORotulo })).toBe(espacoParaORotulo);

      // E, medido o texto de 18 px, o teto é ele mesmo (ou a caixa, se não couber).
      const medido18 = aplicarMedicao(vigente, MEDIDO.muitoMaior);
      expect(tetoDoRotulo({ medicao: medido18, espacoParaORotulo })).toBe(
        Math.min(Math.ceil(MEDIDO.muitoMaior), espacoParaORotulo),
      );
    });
  }

  /**
   * O caso do fiscal, nomeado: na caixa que ele leu, o rótulo passa de cortado
   * a inteiro — 85 → 110 — sem recarregar nada.
   */
  it('a caixa de 110 px: "CORTADO (110/85)" vira o rótulo inteiro', () => {
    const insumos: InsumosDaMedicao = {
      rotulo: 'Ferramentas',
      tamanhoDaFonte: 14,
      tamanhoDoIcone: 24,
      espacoParaORotulo: 110,
      soIcones: false,
    };
    const medido14 = aplicarMedicao(medicaoVazia(chaveDaMedicao(insumos)), MEDIDO.normal);
    const vigente = medicaoVigente(medido14, chaveDaMedicao({ ...insumos, tamanhoDaFonte: 18 }));
    const medido18 = aplicarMedicao(vigente, MEDIDO.muitoMaior);
    expect(tetoDoRotulo({ medicao: medido18, espacoParaORotulo: 110 })).toBe(110);
  });

  /** O papel do paciente, com os rótulos dele: "CORTADO (89/69)" no build no ar. */
  it('paciente: 69 px a 14 px não prende o rótulo de 89 px a 18 px', () => {
    const insumos: InsumosDaMedicao = {
      rotulo: 'Progresso',
      tamanhoDaFonte: 14,
      tamanhoDoIcone: 24,
      espacoParaORotulo: 100,
      soIcones: false,
    };
    const medido14 = aplicarMedicao(medicaoVazia(chaveDaMedicao(insumos)), PIOR_ROTULO.paciente);
    expect(tetoDoRotulo({ medicao: medido14, espacoParaORotulo: 100 })).toBe(PIOR_ROTULO.paciente);
    const vigente = medicaoVigente(medido14, chaveDaMedicao({ ...insumos, tamanhoDaFonte: 18 }));
    const medido18 = aplicarMedicao(vigente, 89);
    expect(tetoDoRotulo({ medicao: medido18, espacoParaORotulo: 100 })).toBe(89);
  });

  it('o ícone maior também invalida: é a outra porta do mesmo quarto', () => {
    const chave = chaveDaMedicao(BASE);
    const medido = aplicarMedicao(medicaoVazia(chave), 85);
    expect(medicaoVigente(medido, chaveDaMedicao({ ...BASE, tamanhoDoIcone: 32 })).largura).toBe(0);
  });
});

/**
 * A REGRESSÃO DA RODADA 11 — a mesma catraca, pela porta do aparelho.
 *
 * Sonda do fiscal, rodada contra estes módulos antes do conserto:
 *
 * ```
 * sistema=1,00 -> fonte=14  DESENHADO=14,00  chave igual a 1,0? SIM
 * sistema=1,30 -> fonte=14  DESENHADO=18,20  chave igual a 1,0? SIM
 * sistema=2,00 -> fonte=14  DESENHADO=18,20  chave igual a 1,0? SIM
 * ```
 *
 * Com a chave do app em "Do aparelho" (o padrão), o fator do app é 1 e o
 * campo `tamanhoDaFonte` ficava em 14 para qualquer ampliação feita nos
 * Ajustes do sistema — 14 px e 18,2 px desenhados produziam a MESMA chave.
 */
describe('regressão P1: a escala do aparelho entra na chave', () => {
  /** O que `useFonteEscalada(14, 1.3)` devolve com a chave do app em "sistema". */
  const PEDIDO = 14;

  function chaveCom(escalaDoAparelho: number): string {
    return chaveDaMedicao({
      ...BASE,
      tamanhoDaFonte: tamanhoDesenhadoDoRotulo({
        tamanhoPedido: PEDIDO,
        escalaDoAparelho,
        teto: tetoDeMoldura.aba,
      }),
    });
  }

  it('14 px e 18,2 px desenhados não podem ter a mesma chave', () => {
    expect(chaveCom(1.3)).not.toBe(chaveCom(1));
  });

  it('acima do teto do rótulo de aba, a chave para de mudar — e deve parar', () => {
    // `maxFontSizeMultiplier={1.3}` trava o texto: 1,3 e 2,0 desenham igual, e
    // uma chave que mudasse aqui jogaria fora uma medição ainda válida.
    expect(chaveCom(2)).toBe(chaveCom(1.3));
  });

  it('a conta do tamanho desenhado é a do comentário: pedido × min(escala, teto)', () => {
    expect(
      tamanhoDesenhadoDoRotulo({ tamanhoPedido: 14, escalaDoAparelho: 1.3, teto: 1.3 }),
    ).toBeCloseTo(18.2, 5);
    expect(
      tamanhoDesenhadoDoRotulo({ tamanhoPedido: 14, escalaDoAparelho: 2, teto: 1.3 }),
    ).toBeCloseTo(18.2, 5);
    expect(
      tamanhoDesenhadoDoRotulo({ tamanhoPedido: 14, escalaDoAparelho: 1, teto: 1.3 }),
    ).toBe(14);
  });

  it('escala estranha do aparelho não encolhe nada', () => {
    for (const ruim of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(
        tamanhoDesenhadoDoRotulo({ tamanhoPedido: 14, escalaDoAparelho: ruim, teto: 1.3 }),
      ).toBe(14);
    }
  });

  /**
   * O caso vivo, inteiro: a pessoa amplia a letra nos Ajustes do iOS com o app
   * aberto. Antes, a medição de 14 px sobrevivia e cortava o texto de 18,2.
   */
  it('ampliar a letra NO APARELHO joga fora a medição de antes', () => {
    const chave14 = chaveCom(1);
    const medido14 = aplicarMedicao(medicaoVazia(chave14), 85);
    expect(medido14.largura).toBe(85);

    const vigente = medicaoVigente(medido14, chaveCom(1.3));
    expect(vigente.largura).toBe(0);
    expect(tetoDoRotulo({ medicao: vigente, espacoParaORotulo: 120 })).toBe(120);
  });
});

/**
 * P3: a medição que encolhe com o texto cortado, e não volta.
 *
 * O fiscal leu 77 px ao vivo contra 73 px depois de recarregar, na mesma tela.
 * O `onLayout` de um `<Text numberOfLines={1} ellipsizeMode="tail">` reporta a
 * linha JÁ truncada: um número menor que a caixa, que vira teto e nunca mais
 * sobe, porque o texto seguinte é medido dentro do teto menor.
 */
describe('P3: medição de texto que encheu a caixa não vira teto', () => {
  const CAIXA = { espacoParaORotulo: 77, toleranciaDeReticencias: 18.2 };

  it('a medição encostada na borda devolve o teto à caixa inteira', () => {
    const vazia = medicaoVazia('k');
    const depois = aplicarMedicao(vazia, 73, CAIXA);
    expect(depois.largura).toBe(0);
    expect(tetoDoRotulo({ medicao: depois, espacoParaORotulo: 77 })).toBe(77);
  });

  it('não gira em falso: medida truncada atrás de medida truncada é a mesma referência', () => {
    const vazia = medicaoVazia('k');
    const uma = aplicarMedicao(vazia, 73, CAIXA);
    expect(uma).toBe(vazia);
    expect(aplicarMedicao(uma, 74, CAIXA)).toBe(uma);
  });

  it('uma medição guardada é DESFEITA quando o texto passa a encostar na borda', () => {
    const cabia = aplicarMedicao(medicaoVazia('k'), 40, CAIXA);
    expect(cabia.largura).toBe(40);
    expect(aplicarMedicao(cabia, 73, CAIXA).largura).toBe(0);
  });

  it('texto que cabe com folga continua valendo como teto', () => {
    expect(aplicarMedicao(medicaoVazia('k'), 50, CAIXA).largura).toBe(50);
  });

  it('sem caixa informada a guarda não existe — o comportamento antigo', () => {
    expect(aplicarMedicao(medicaoVazia('k'), 73).largura).toBe(73);
    expect(
      aplicarMedicao(medicaoVazia('k'), 73, { espacoParaORotulo: 0, toleranciaDeReticencias: 18 })
        .largura,
    ).toBe(73);
  });
});
