import { defineConfig } from 'vitest/config';

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl?.includes('submarket_test_db')) {
  throw new Error(
    'E2E tests must run against submarket_test_db. Use "npm run test:e2e".',
  );
}

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    globals: true,
    // E2E suites share one database, so run files sequentially.
    fileParallelism: false,
    root: './',
    include: ['**/*.e2e-spec.ts'],
  },
});
