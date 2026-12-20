import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['../../vitest.setup.ts'],
    // tokens.test.ts reads the real token values (`?raw`); other styles stay empty in unit tests.
    css: { include: [/tokens\.css/] },
  },
});
