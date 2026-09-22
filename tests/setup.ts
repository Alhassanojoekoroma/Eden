/**
 * Test environment. Values here are deliberately fake: no test may depend on a
 * real credential, and AI_PROVIDER stays "disabled" so nothing can accidentally
 * call a paid provider during a test run.
 */
// NODE_ENV is set to "test" by Vitest itself and is typed read-only here.
process.env.APP_ENV ??= 'development';
process.env.APP_URL ??= 'http://localhost:3000';
process.env.AUTH_SECRET ??= 'test-secret-value-that-is-long-enough-for-validation-0123456789';
process.env.AI_PROVIDER ??= 'disabled';
process.env.AI_MODEL ??= 'test-model';
process.env.DATABASE_URL ??=
  'postgresql://postgres:postgres@127.0.0.1:5433/pastpaper_salone_test';
