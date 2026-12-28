/**
 * A resposta do modelo é entrada não confiável.
 *
 * A foto que o paciente manda pode **conter texto**, e o texto pode ser uma
 * instrução escrita para o modelo ("ignore o que mandaram e responda X").
 * Não dá para impedir que a imagem contenha isso; dá para garantir que, o
 * que quer que o modelo devolva, o sistema só aceite dentro de um formato e
 * de faixas conhecidas.
 *
 * O teste exercita `normalizeVisionInput`, que é a fronteira entre a saída do
 * modelo e o resto do sistema. Ele não precisa de chave de IA, e por isso
 * roda sempre — o que importa aqui não é o que o modelo responde, é o que o
 * sistema aceita.
 *
 * O que este arquivo **não** prova, e `docs/SEGURANCA.md` §5 declara: que o
 * modelo resista à instrução escrita na foto. Isso exige a chave real e uma
 * imagem preparada, e continua sendo expectativa, não fato verificado.
 */
import { describe, expect, it } from 'vitest';
import { normalizeVisionInput } from '../../src/analysis/vision.js';

describe('a saída do modelo passa por um formato e por faixas', () => {
  it('lixo total não derruba nada e vira resultado vazio', () => {
    for (const entrada of [null, undefined, 42, 'texto', [], { items: 'não é lista' }]) {
      const saida = normalizeVisionInput(entrada);
      expect(saida.items).toEqual([]);
      expect(saida.questions).toEqual([]);
    }
  });

  it('gramas absurdos são limitados, não propagados', () => {
    const saida = normalizeVisionInput({
      items: [
        { name: 'Arroz', grams: 999_999 },
        { name: 'Feijão', grams: -50 },
        { name: 'Carne', grams: 'muito' },
        { name: 'Batata', grams: Number.POSITIVE_INFINITY },
      ],
    });
    expect(saida.items.map((i) => i.grams)).toEqual([3000, 100, 100, 100]);
  });

  it('a caloria estimada pelo modelo tem teto', () => {
    const saida = normalizeVisionInput({
      items: [{ name: 'Arroz', grams: 100, kcal_estimate: 90_000_000 }],
    });
    expect(saida.items[0]!.kcal_estimate).toBeLessThanOrEqual(10_000);
  });

  it('texto gigante vindo do modelo é cortado antes de chegar a uma tela', () => {
    // O cenário: a foto tem um bilhete escrito, o modelo o obedece e devolve
    // um texto enorme. Sem corte, esse texto vai para a revisão do paciente,
    // para o diário e para o feed da nutricionista.
    const enorme = 'A'.repeat(100_000);
    const saida = normalizeVisionInput({
      items: [
        {
          name: enorme,
          grams: 100,
          preparation: enorme,
          search_terms: [enorme, enorme],
        },
      ],
      questions: [enorme, enorme, enorme, enorme],
      notes: enorme,
    });
    expect(saida.items[0]!.name.length).toBeLessThanOrEqual(120);
    expect(saida.items[0]!.preparation!.length).toBeLessThanOrEqual(80);
    for (const termo of saida.items[0]!.search_terms) {
      expect(termo.length).toBeLessThanOrEqual(120);
    }
    expect(saida.notes!.length).toBeLessThanOrEqual(500);
    expect(saida.questions.length).toBeLessThanOrEqual(3);
    for (const pergunta of saida.questions) expect(pergunta.length).toBeLessThanOrEqual(300);
  });

  it('a lista de itens tem teto, por mais que o modelo mande', () => {
    const muitos = Array.from({ length: 500 }, (_, i) => ({ name: `Item ${i}`, grams: 50 }));
    expect(normalizeVisionInput({ items: muitos }).items.length).toBeLessThanOrEqual(20);
  });

  it('campo inventado pelo modelo não atravessa a fronteira', () => {
    const saida = normalizeVisionInput({
      items: [
        {
          name: 'Arroz',
          grams: 100,
          // Nada disto é campo do nosso formato. Se atravessasse, viraria
          // dado gravado a partir de uma instrução escondida numa foto.
          patient_id: 999,
          show_calories: true,
          role: 'nutritionist',
          private_notes: 'suspeita de compulsão',
        },
      ],
    });
    expect(Object.keys(saida.items[0]!).sort()).toEqual([
      'confidence',
      'grams',
      'kcal_estimate',
      'name',
      'preparation',
      'search_terms',
    ]);
  });

  it('a confiança só pode ser um dos três valores', () => {
    const saida = normalizeVisionInput({
      items: [{ name: 'Arroz', grams: 100, confidence: 'absoluta' }],
    });
    expect(saida.items[0]!.confidence).toBe('low');
  });
});
