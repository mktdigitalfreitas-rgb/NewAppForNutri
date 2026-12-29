import type { Db } from '../db/index.js';
import type { Role, UserRow } from './types.js';

export interface NewUser {
  role: Role;
  name: string;
  email: string;
  passwordHash: string;
  mustChangePassword?: boolean;
}

/**
 * O e-mail é guardado em minúsculas e sem espaços nas pontas. Sem isso,
 * "Maria@x.com" e "maria@x.com " criariam duas contas, e a pessoa não
 * entenderia por que a senha "não funciona".
 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function createUser(db: Db, input: NewUser): Promise<UserRow> {
  const row = await db.get<UserRow>(
    `INSERT INTO users (role, name, email, password_hash, must_change_password)
     VALUES (@role, @name, @email, @passwordHash, @mustChange)
     RETURNING *`,
    {
      role: input.role,
      name: input.name.trim(),
      email: normalizeEmail(input.email),
      passwordHash: input.passwordHash,
      mustChange: input.mustChangePassword ? 1 : 0,
    },
  );
  return row!;
}

export async function findUserByEmail(db: Db, email: string): Promise<UserRow | undefined> {
  return db.get<UserRow>('SELECT * FROM users WHERE email = @email', {
    email: normalizeEmail(email),
  });
}

export async function findUserById(db: Db, id: number): Promise<UserRow | undefined> {
  return db.get<UserRow>('SELECT * FROM users WHERE id = @id', { id });
}

export async function updatePassword(db: Db, userId: number, passwordHash: string): Promise<void> {
  await db.run(
    `UPDATE users SET password_hash = @passwordHash, must_change_password = 0
     WHERE id = @userId`,
    { passwordHash, userId },
  );
}

export async function updateUserProfile(
  db: Db,
  userId: number,
  input: { name?: string; email?: string },
): Promise<void> {
  const sets: string[] = [];
  const params: Record<string, unknown> = { userId };
  if (input.name !== undefined) {
    sets.push('name = @name');
    params.name = input.name.trim();
  }
  if (input.email !== undefined) {
    sets.push('email = @email');
    params.email = normalizeEmail(input.email);
  }
  if (sets.length === 0) return;
  await db.run(`UPDATE users SET ${sets.join(', ')} WHERE id = @userId`, params);
}

/**
 * Apaga a conta. As cascatas do esquema levam ficha, diário, mensagens e o
 * resto — é o direito de exclusão da LGPD, cumprido no banco e não a mão.
 */
export async function deleteUser(db: Db, userId: number): Promise<void> {
  await db.run('DELETE FROM users WHERE id = @userId', { userId });
}

export async function recordConsent(db: Db, userId: number, version: string): Promise<void> {
  await db.run(
    `INSERT INTO consents (user_id, version) VALUES (@userId, @version)
     ON CONFLICT (user_id, version) DO NOTHING`,
    { userId, version },
  );
}

export async function hasConsent(db: Db, userId: number, version: string): Promise<boolean> {
  const row = await db.get<{ id: number }>(
    'SELECT id FROM consents WHERE user_id = @userId AND version = @version',
    { userId, version },
  );
  return row !== undefined;
}

/**
 * Os aceites de termo de um usuário, prontos para ir ao app.
 *
 * O apelido `AS "acceptedAt"` não é estilo: é a fronteira. Todo o resto da API
 * entrega camelCase ao app (ver `publicUser`), e esta função era a única que
 * deixava escapar o nome cru da coluna. O app lia `acceptedAt`, recebia
 * `undefined`, e a tela de Perfil do nutricionista fechava o aplicativo
 * inteiro ao formatar essa data — só para quem já tinha aceitado o termo,
 * que é por isso que não aparecia em conta de teste nenhuma.
 */
export async function listConsents(
  db: Db,
  userId: number,
): Promise<Array<{ version: string; acceptedAt: string }>> {
  return db.all(
    'SELECT version, accepted_at AS "acceptedAt" FROM consents WHERE user_id = @userId ORDER BY id',
    { userId },
  );
}
