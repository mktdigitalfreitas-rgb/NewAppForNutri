/**
 * As mensagens de validação que o PACIENTE lê.
 *
 * **O defeito (achado P3 do fiscal).** O tradutor de erros devolve
 * `issues[0].message` cru, e o padrão do Zod é inglês de programador. Numa
 * resposta de verdade saiu:
 *
 * ```json
 * { "error": "validation_error",
 *   "message": "Too big: expected string to have <=80 characters" }
 * ```
 *
 * O aplicativo mostra essa frase na tela. A regra do projeto — o app SEMPRE
 * recebe português sem jargão — estava sendo furada por omissão, e por
 * omissão ela se fura de novo na próxima validação que alguém escrever. Por
 * isso o conserto é um mapa global (`src/lib/validacao.ts`) e não uma frase
 * escrita a mais em cada esquema.
 */
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { criarApp, criarNutricionista, chamar, type Harness } from './apoio.js';
import { instalarMensagensEmPortugues } from '../src/lib/validacao.js';

instalarMensagensEmPortugues();

/** Nenhuma mensagem pode ter cheiro de inglês de programador. */
const JARGAO = /\b(expected|received|string|invalid|too big|too small|required|number|array|at least)\b/i;

describe('o mapa de mensagens', () => {
  const mensagem = (esquema: z.ZodType, valor: unknown): string => {
    const resultado = esquema.safeParse(valor);
    expect(resultado.success).toBe(false);
    return resultado.error!.issues[0]!.message;
  };

  it('o caso exato do achado: texto grande demais', () => {
    const texto = mensagem(z.object({ nome: z.string().max(80) }), { nome: 'x'.repeat(81) });
    expect(texto).not.toMatch(JARGAO);
    expect(texto).toContain('80');
    expect(texto).toContain('nome');
  });

  it('campo que faltou não vira "esperava um texto, recebeu undefined"', () => {
    const texto = mensagem(z.object({ email: z.string() }), {});
    expect(texto).toBe('Faltou preencher "email".');
  });

  it('tipo errado diz o que ele precisa ser, em português', () => {
    expect(mensagem(z.object({ peso: z.number() }), { peso: 'abc' })).toBe(
      '"peso" precisa ser um número.',
    );
  });

  it('número fora da faixa', () => {
    expect(mensagem(z.object({ dias: z.number().max(120) }), { dias: 900 })).toBe(
      '"dias" precisa ser no máximo 120.',
    );
    expect(mensagem(z.object({ dias: z.number().min(1) }), { dias: 0 })).toBe(
      '"dias" precisa ser no mínimo 1.',
    );
  });

  it('lista comprida demais fala de itens, não de "elements"', () => {
    const texto = mensagem(z.object({ itens: z.array(z.string()).max(2) }), {
      itens: ['a', 'b', 'c'],
    });
    expect(texto).not.toMatch(JARGAO);
    expect(texto).toContain('2 itens');
  });

  it('opção inválida lista as opções', () => {
    const texto = mensagem(z.object({ tipo: z.enum(['cafe', 'almoco']) }), { tipo: 'ceia' });
    expect(texto).not.toMatch(JARGAO);
    expect(texto).toContain('cafe');
  });

  it('e-mail torto ganha uma frase que ajuda', () => {
    expect(mensagem(z.object({ email: z.email() }), { email: 'fulano' })).toContain('@');
  });

  it('item de lista é apontado pela posição, contando do 1', () => {
    const texto = mensagem(z.object({ nomes: z.array(z.string().min(2)) }), { nomes: ['ok', 'x'] });
    expect(texto).toContain('item 2');
  });

  /**
   * A mensagem escrita à mão no esquema continua ganhando. É assim que o Zod
   * resolve e é o que queremos: quem escreveu a regra explica melhor do que
   * qualquer mapa genérico.
   */
  it('não atropela a mensagem que alguém escreveu à mão', () => {
    expect(mensagem(z.object({ nome: z.string().min(2, 'Informe o seu nome.') }), { nome: 'a' })).toBe(
      'Informe o seu nome.',
    );
  });

  /** A rede do Zod em ptBR cobre o que o mapa não previu — nunca inglês. */
  it('o que o mapa não prevê cai em português, não em inglês', () => {
    const texto = mensagem(z.union([z.number(), z.boolean()]), 'oi');
    expect(/[a-z]/i.test(texto)).toBe(true);
    expect(texto).not.toMatch(/expected|received/i);
  });
});

describe('a resposta da API', () => {
  let h: Harness;

  it('devolve a validação em português, com o campo', async () => {
    h = await criarApp();
    try {
      const nutri = await criarNutricionista(h.app, 'ana.validacao@exemplo.com');
      const resposta = await chamar(h.app, 'POST', '/patients', {
        token: nutri.token,
        body: { name: 'a'.repeat(200), email: 'novo.paciente@exemplo.com' },
      });
      expect(resposta.status).toBe(400);
      expect(resposta.body.error).toBe('validation_error');
      expect(resposta.body.message).not.toMatch(JARGAO);
      expect(resposta.body.message).toContain('120');
      expect(resposta.body.field).toBe('name');
    } finally {
      await h.close();
    }
  });
});
