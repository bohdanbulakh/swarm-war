import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.spec.ts'],
    setupFiles: ['test/setup.ts'],
    // src/config.ts requires these at import time; the tests never reach a real database or sign real tokens with it.
    env: { DATABASE_URL: 'postgres://unused', JWT_SECRET: 'test-secret' },
  },
});
