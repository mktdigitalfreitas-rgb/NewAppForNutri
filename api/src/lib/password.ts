import { randomInt } from 'node:crypto';
import bcrypt from 'bcryptjs';

/**
 * Custo do bcrypt. 10 é o padrão recomendado; nos testes caímos para o mínimo
 * porque a suíte cria dezenas de contas e cada hash custaria ~100 ms.
 */
const ROUNDS = process.env.NODE_ENV === 'test' ? 4 : 10;

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, ROUNDS);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

/**
 * Senha provisória do primeiro acesso do paciente.
 *
 * Sem caracteres ambíguos (O/0, I/l/1), porque na prática ela é ditada ou
 * mandada por mensagem, e alguém vai digitar errado.
 */
export function generateTempPassword(): string {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 8; i += 1) {
    // `randomInt` e não `Math.random()`: isto é uma credencial. O gerador do
    // V8 tem estado interno recuperável a partir das saídas observadas, e
    // quem cadastra pacientes VÊ as saídas (achado M1).
    out += alphabet[randomInt(alphabet.length)];
  }
  return out;
}
