/**
 * "O paciente não vê números de kcal/macros em NENHUMA tela" (PRD §8).
 *
 * ===========================================================================
 * O vazamento que este arquivo existe para fechar
 * ===========================================================================
 *
 * A chave `show_calories` era aplicada campo a campo: com ela desligada, a
 * API não envia `kcal`, `proteinG` e companhia. Só que o número também vem
 * ESCRITO dentro do texto livre, e por aí ele saiu inteiro:
 *
 *   • `description` e `substitutions` da refeição, em `/me/today` — a TELA
 *     INICIAL do paciente — e em `/me/plan`;
 *   • `notas` da refeição importada, `original` do item e `descricao` do
 *     equivalente, no plano em variantes.
 *
 * Uma nota importada dizendo "TOTAL DO DIA: 2450 kcal, 165 g de proteina"
 * entregava, na primeira tela que a pessoa abre, exatamente o número que a
 * nutricionista decidiu não mostrar a ela. Essa decisão costuma ter nome
 * clínico.
 *
 * ===========================================================================
 * E o que NÃO pode ser escondido
 * ===========================================================================
 *
 * A porção de comida em gramas. "60 gramas de cuscuz" é o que a pessoa usa
 * para montar o prato; apagar isso não protege ninguém — quebra o plano. E o
 * parágrafo de explicação também fica: cai o número, não o texto em volta.
 */
import { describe, expect, it } from 'vitest';
import {
  chamar,
  criarApp,
  criarNutricionista,
  criarPaciente,
  type Harness,
} from './apoio.js';
import { esconderNumerosDeDieta } from '../src/lib/numeros-de-dieta.js';
import { textoSemNumeros } from '../src/plano-importado/conclusao.js';

describe('o filtro, em si', () => {
  it('derruba caloria e macro, com unidade ou sem ela', () => {
    expect(esconderNumerosDeDieta('TOTAL DO DIA: 2450 kcal, 165 g de proteina.').texto)
      .not.toMatch(/2450|165/);
    // Sem unidade nenhuma: "Valor energético: 2450" passava inteiro.
    expect(esconderNumerosDeDieta('Valor energético: 2450').texto).not.toContain('2450');
    expect(esconderNumerosDeDieta('Valor energetico: 2450').texto).not.toContain('2450');
    expect(esconderNumerosDeDieta('Proteínas: 165.0g').texto).not.toContain('165');
    expect(esconderNumerosDeDieta('Fibra alimentar: 38.2g').texto).not.toContain('38.2');
    expect(esconderNumerosDeDieta('DEFICIT CALORICO DE 700KCAL').texto).not.toContain('700');
  });

  /**
   * A correção que mais importa para quem lê: a primeira versão jogava fora o
   * PARÁGRAFO inteiro que citasse número, e com isso apagava a justificativa
   * do déficit — que é o motivo de a tela existir.
   */
  it('derruba o número, e não o parágrafo', () => {
    const texto =
      'CONSIDERANDO ALTURA, SEXO, PESO E IDADE FOI CALCULADA A DIETA COM UM DEFICIT ' +
      'CALORICO DE 700KCAL. A PROTEINA TEM A FUNÇÃO DE MANTER A MASSA MAGRA.';
    const saida = esconderNumerosDeDieta(texto);
    expect(saida.escondeu).toBe(true);
    expect(saida.texto).toContain('CONSIDERANDO ALTURA');
    expect(saida.texto).toContain('MASSA MAGRA');
    expect(saida.texto).not.toContain('700');
  });

  it('não encosta na porção de comida', () => {
    const intactos = [
      '60 gramas de cuscuz',
      '2 escumadeiras médias cheias de arroz tipo 1 cozido (170 g) ou 4 colheres (240 g)',
      '1 unidade de banana prata (86 g)',
      'pão rico em fibras (50 g)',
      'patê de atum rico em proteína ou 2 fatias de pão de forma',
      'VERDURAS À VONTADE',
      'BEBER NO MINIMO 3.5 LITROS DE ÁGUA POR DIA.',
    ];
    for (const texto of intactos) {
      const saida = esconderNumerosDeDieta(texto);
      expect([texto, saida.escondeu]).toEqual([saida.texto, false]);
    }
  });

  it('texto vazio continua vazio, e não vira travessão', () => {
    expect(esconderNumerosDeDieta(null).texto).toBeNull();
    expect(textoSemNumeros(null)).toEqual({ texto: null, escondeuTrechos: false });
  });
});

// ---------------------------------------------------------------------------

interface Cenario {
  h: Harness;
  nutri: { token: string; id: number; email: string; inviteCode: { code: string; pin: string } };
  paciente: { token: string; id: number };
}

async function cenarioSemCalorias(sufixo: string): Promise<Cenario> {
  const h = await criarApp();
  const nutri = await criarNutricionista(h.app, `ana.numeros.${sufixo}@exemplo.com`);
  const paciente = await criarPaciente(h.app, nutri, {
    email: `p.numeros.${sufixo}@exemplo.com`,
  });
  await chamar(h.app, 'PATCH', `/patients/${paciente.id}/settings`, {
    token: nutri.token,
    body: { showCalories: false },
  });
  return { h, nutri, paciente };
}

const NOTA_IMPORTADA = 'TOTAL DO DIA: 2450 kcal, 165 g de proteina.';

describe('com as calorias desligadas, o número não sai nem pelo texto', () => {
  it('/me/today e /me/plan: descrição e substituições passam pelo filtro', async () => {
    const c = await cenarioSemCalorias('plano');
    try {
      const salvo = await chamar(c.h.app, 'PUT', `/patients/${c.paciente.id}/plan`, {
        token: c.nutri.token,
        body: {
          meals: [
            {
              name: 'Almoço',
              time: '12:30',
              kcal: 820,
              description: `${NOTA_IMPORTADA} Coma devagar, 60 gramas de cuscuz.`,
              substitutions: 'pode trocar por 2 ovos (14 g de proteína)',
            },
          ],
        },
      });
      expect(salvo.status).toBe(200);

      for (const rota of ['/me/today', '/me/plan']) {
        const resposta = await chamar(c.h.app, 'GET', rota, { token: c.paciente.token });
        const corpo = JSON.stringify(resposta.body);
        expect([rota, corpo.includes('2450')]).toEqual([rota, false]);
        expect([rota, corpo.includes('165')]).toEqual([rota, false]);
        expect([rota, corpo.includes('820')]).toEqual([rota, false]);
        expect([rota, corpo.includes('14 g')]).toEqual([rota, false]);
        // E a porção de comida continua lá, que é o ponto.
        expect([rota, corpo.includes('60 gramas de cuscuz')]).toEqual([rota, true]);
      }
    } finally {
      await c.h.close();
    }
  });

  it('e com as calorias LIGADAS o texto sai inteiro', async () => {
    const h = await criarApp();
    try {
      const nutri = await criarNutricionista(h.app, 'ana.numeros.on@exemplo.com');
      const paciente = await criarPaciente(h.app, nutri, {
        email: 'p.numeros.on@exemplo.com',
      });
      await chamar(h.app, 'PUT', `/patients/${paciente.id}/plan`, {
        token: nutri.token,
        body: { meals: [{ name: 'Almoço', time: '12:30', description: NOTA_IMPORTADA }] },
      });
      const resposta = await chamar(h.app, 'GET', '/me/today', { token: paciente.token });
      expect(JSON.stringify(resposta.body)).toContain('2450');
    } finally {
      await h.close();
    }
  });

  /**
   * O plano em VARIANTES, que é o que a importação de PDF produz: as notas da
   * refeição, o texto cru do item e a descrição do equivalente.
   */
  it('o plano importado também: notas, original e descrição do equivalente', async () => {
    const c = await cenarioSemCalorias('variantes');
    try {
      const variante = await c.h.db.get<{ id: number }>(
        `INSERT INTO plan_variants (patient_id, name, position, is_default)
         VALUES (@p, 'PLANO DIA COMUM', 0, 1) RETURNING id`,
        { p: c.paciente.id },
      );
      const refeicao = await c.h.db.get<{ id: number }>(
        `INSERT INTO diet_meals (patient_id, variant_id, name, time, description, position)
         VALUES (@p, @v, 'ALMOÇO', '12:00', @d, 0) RETURNING id`,
        { p: c.paciente.id, v: variante!.id, d: NOTA_IMPORTADA },
      );
      const item = await c.h.db.get<{ id: number }>(
        `INSERT INTO diet_meal_items (meal_id, section, position, free_amount, raw_text, parsed)
         VALUES (@m, NULL, 0, 0, @cru, 1) RETURNING id`,
        { m: refeicao!.id, cru: '60 gramas de cuscuz (180 kcal)' },
      );
      await c.h.db.run(
        `INSERT INTO diet_meal_item_options (item_id, position, description, grams)
         VALUES (@i, 0, @d, 60)`,
        { i: item!.id, d: '60 gramas de cuscuz — 180 kcal, 4 g de proteína' },
      );

      const resposta = await chamar(c.h.app, 'GET', '/me/plan', { token: c.paciente.token });
      const corpo = JSON.stringify(resposta.body);
      expect(corpo).not.toContain('2450');
      expect(corpo).not.toContain('180 kcal');
      expect(corpo).not.toContain('4 g de proteína');
      expect(corpo).toContain('60 gramas de cuscuz');
    } finally {
      await c.h.close();
    }
  });
});
