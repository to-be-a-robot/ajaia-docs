import { defineConfig } from 'vitest/config';

// Tests run against a throwaway SQLite file (prisma/test.db), never dev.db.
export const TEST_DATABASE_URL = 'file:./test.db';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    globalSetup: ['tests/global-setup.ts'],
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: TEST_DATABASE_URL,
      SESSION_SECRET: 'test-secret',
    },
    // All files share one SQLite DB, so run them one after another.
    fileParallelism: false,
  },
});
