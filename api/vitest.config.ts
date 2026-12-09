import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    // Cada arquivo abre o seu próprio Postgres em memória (PGlite), então os
    // arquivos podem rodar em paralelo sem disputar o mesmo banco.
    env: { NODE_ENV: 'test' },
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
