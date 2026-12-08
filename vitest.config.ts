import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/tests/**/*Test.ts'],
    exclude: ['tests/e2e/**', 'node_modules/**'],
    globals: false,
  },
});
