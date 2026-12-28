/**
 * De onde vêm os segredos que este sistema emite (achado M1).
 *
 * Três credenciais nasciam de `Math.random()`: a senha provisória do
 * paciente (`src/lib/password.ts`), o Código do Profissional e o PIN de 4
 * dígitos (`src/data/patients.ts`). O PRNG do V8 é um xorshift128+ com
 * estado interno recuperável a partir de saídas observadas — e quem cadastra
 * contas **vê** as saídas.
 *
 * **Como se testa isto, honestamente.** Não dá para provar aleatoriedade com
 * um teste de unidade: uma amostra pequena de `Math.random()` passa em
 * qualquer teste estatístico que caiba numa suíte. O que dá para fazer, e é
 * o que vale, é duas coisas:
 *
 *  1. garantir que o gerador fraco não voltou ao código que emite
 *     credencial — um teste de regressão sobre a fonte, que falhava antes da
 *     correção e passa depois;
 *  2. conferir as propriedades que o produto depende (tamanho, alfabeto sem
 *     caractere ambíguo, ausência de repetição grosseira).
 *
 * O resto — construir o solver que prevê a próxima senha provisória — é
 * trabalho de Rodada 3, e `docs/SEGURANCA.md` o declara como *provável*, não
 * como provado.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { generateTempPassword } from '../../src/lib/password.js';

/** Arquivos que emitem credencial. Nenhum deles pode usar `Math.random`. */
const FONTES_DE_CREDENCIAL = [
  'src/lib/password.ts',
  'src/data/patients.ts',
];

describe('M1: credencial não sai de gerador não criptográfico', () => {
  it.each(FONTES_DE_CREDENCIAL)('%s não usa Math.random', (caminho) => {
    const fonte = readFileSync(new URL(`../../${caminho}`, import.meta.url), 'utf8');
    // O comentário que EXPLICA a troca cita o nome; por isso olhamos só as
    // linhas de código, não as de comentário.
    const codigo = fonte
      .split('\n')
      .filter((linha) => !linha.trimStart().startsWith('//') && !linha.trimStart().startsWith('*'))
      .join('\n');
    expect(codigo, `${caminho} voltou a usar Math.random para gerar segredo`).not.toContain(
      'Math.random',
    );
    expect(codigo).toContain('randomInt');
  });

  it('a senha provisória tem 8 caracteres, sem O/0 nem I/l/1', () => {
    for (let i = 0; i < 50; i += 1) {
      const senha = generateTempPassword();
      expect(senha).toHaveLength(8);
      expect(senha).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/);
    }
  });

  it('50 senhas provisórias seguidas são 50 senhas diferentes', () => {
    const vistas = new Set<string>();
    for (let i = 0; i < 50; i += 1) vistas.add(generateTempPassword());
    expect(vistas.size).toBe(50);
  });
});
