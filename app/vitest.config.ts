import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

/**
 * Os testes do APP cobrem a lógica pura: as regras que decidem número, estado
 * e navegação, sem React e sem React Native. É de propósito — montar a árvore
 * de componentes do Expo num runner de nó custa caro e cobre pouco; o que
 * quebrou de verdade nesta rodada (gramas que zeravam as calorias, token de
 * troca de senha descartado, tela protegida sem sessão) é tudo regra pura, e
 * agora cada uma tem teste.
 *
 * A tela em si continua coberta pelo roteiro de teste manual.
 */
export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
