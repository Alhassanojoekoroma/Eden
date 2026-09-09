import { defineConfig } from 'vitest/config';
import path from 'node:path';

/**
 * Unit and integration tests.
 *
 * Integration tests talk to a real PostgreSQL database (tests/integration), so
 * the suite exercises the actual queries, constraints and cascade behaviour
 * rather than a mock. `npm run db:local` must be running first.
 */
export default defineConfig({
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname) },
  },
  // Tests run in Node, which Vite treats as the SSR environment. Adding the
  // `react-server` condition there resolves the `server-only` guard to its
  // no-op build, exactly as the Next.js server bundler does — so the guard
  // stays enforced in the app while remaining testable here.
  ssr: {
    resolve: {
      conditions: ['react-server', 'node', 'import', 'default'],
      externalConditions: ['react-server', 'node', 'import', 'default'],
    },
  },
  test: {
    environment: 'node',
    globals: false,
    include: ['tests/**/*.test.ts'],
    exclude: ['tests/e2e/**'],
    setupFiles: ['tests/setup.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // Integration tests share one database, so they must not run concurrently.
    fileParallelism: false,
    sequence: { concurrent: false },
  },
});
