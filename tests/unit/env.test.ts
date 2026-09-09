import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Environment validation (Deployment runbook section 2).
 *
 * Misconfiguration should fail loudly at boot rather than producing a
 * half-working deployment — especially the cases where a missing value would
 * silently disable a security control.
 */

const ORIGINAL = { ...process.env };

async function loadEnv(overrides: Record<string, string | undefined>) {
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  // The parsed config is cached per module instance, so reset the registry to
  // re-evaluate it against the new environment.
  vi.resetModules();
  return import('@/lib/env');
}

const BASE = {
  APP_URL: 'https://example.org',
  APP_ENV: 'production',
  DATABASE_URL: 'postgresql://user:pass@host/db',
  AUTH_SECRET: 'a'.repeat(48),
  AI_PROVIDER: 'disabled',
};

beforeEach(() => {
  for (const key of Object.keys(process.env)) {
    if (key in ORIGINAL) continue;
    delete process.env[key];
  }
  Object.assign(process.env, ORIGINAL);
});

afterEach(() => {
  process.env = { ...ORIGINAL };
});

describe('server environment validation', () => {
  it('accepts a complete configuration', async () => {
    const { env } = await loadEnv(BASE);
    expect(() => env()).not.toThrow();
    expect(env().APP_ENV).toBe('production');
  });

  it('rejects a missing database URL', async () => {
    const { env } = await loadEnv({ ...BASE, DATABASE_URL: '' });
    expect(() => env()).toThrow(/DATABASE_URL/);
  });

  it('rejects a short AUTH_SECRET', async () => {
    const { env } = await loadEnv({ ...BASE, AUTH_SECRET: 'too-short' });
    expect(() => env()).toThrow(/AUTH_SECRET/);
  });

  it('rejects a placeholder AUTH_SECRET in production', async () => {
    // The .env.example value must never reach a production deployment.
    const { env } = await loadEnv({
      ...BASE,
      AUTH_SECRET: 'change-me-generate-a-long-random-value-at-least-32-chars',
    });
    expect(() => env()).toThrow(/placeholder/i);
  });

  it('allows the development placeholder outside production', async () => {
    const { env } = await loadEnv({
      ...BASE,
      APP_ENV: 'development',
      AUTH_SECRET: 'dev-only-secret-do-not-use-in-production-0123456789abcdef',
    });
    expect(() => env()).not.toThrow();
  });

  it('rejects selecting Anthropic without a key', async () => {
    const { env } = await loadEnv({
      ...BASE,
      AI_PROVIDER: 'anthropic',
      ANTHROPIC_API_KEY: '',
    });
    expect(() => env()).toThrow(/ANTHROPIC_API_KEY/);
  });

  it('rejects selecting OpenAI without a key', async () => {
    const { env } = await loadEnv({ ...BASE, AI_PROVIDER: 'openai', OPENAI_API_KEY: '' });
    expect(() => env()).toThrow(/OPENAI_API_KEY/);
  });

  it('rejects an unknown AI provider', async () => {
    const { env } = await loadEnv({ ...BASE, AI_PROVIDER: 'some-other-llm' });
    expect(() => env()).toThrow();
  });

  it('rejects a non-URL APP_URL', async () => {
    const { env } = await loadEnv({ ...BASE, APP_URL: 'not a url' });
    expect(() => env()).toThrow();
  });

  it('reports AI as unconfigured when the provider is disabled', async () => {
    const { isAIConfigured } = await loadEnv({ ...BASE, AI_PROVIDER: 'disabled' });
    expect(isAIConfigured()).toBe(false);
  });

  it('reports storage as unconfigured unless all three values are present', async () => {
    const partial = await loadEnv({
      ...BASE,
      CLOUDINARY_CLOUD_NAME: 'demo',
      CLOUDINARY_API_KEY: 'key',
      CLOUDINARY_API_SECRET: '',
    });
    expect(partial.isStorageConfigured()).toBe(false);

    const complete = await loadEnv({
      ...BASE,
      CLOUDINARY_CLOUD_NAME: 'demo',
      CLOUDINARY_API_KEY: 'key',
      CLOUDINARY_API_SECRET: 'secret',
    });
    expect(complete.isStorageConfigured()).toBe(true);
  });

  it('clamps numeric settings to sane ranges', async () => {
    const { env } = await loadEnv({ ...BASE, AI_RATE_LIMIT_PER_HOUR: '0' });
    expect(() => env()).toThrow();
  });

  it('applies documented defaults when optional values are absent', async () => {
    const { env } = await loadEnv({
      ...BASE,
      SESSION_TTL_DAYS: undefined,
      AI_MAX_OUTPUT_TOKENS: undefined,
      AI_TIMEOUT_MS: undefined,
    });
    const config = env();
    expect(config.SESSION_TTL_DAYS).toBe(30);
    expect(config.AI_MAX_OUTPUT_TOKENS).toBe(2000);
    expect(config.AI_TIMEOUT_MS).toBe(45_000);
  });
});
