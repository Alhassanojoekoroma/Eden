import 'server-only';
import { z } from 'zod';

/**
 * Server-side environment configuration.
 *
 * Importing this module from client code is a build error thanks to `server-only`,
 * which is the mechanical guarantee behind NFR-SEC-01 ("secrets must never be
 * exposed to browser bundles"). Nothing here is ever prefixed NEXT_PUBLIC_.
 */

const booleanish = z
  .string()
  .transform((v) => v.trim().toLowerCase())
  .pipe(z.enum(['true', 'false', '1', '0']))
  .transform((v) => v === 'true' || v === '1');

const intFromString = (fallback: number, min: number, max: number) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v.trim() === '' ? fallback : Number(v)))
    .pipe(z.number().int().min(min).max(max));

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    APP_URL: z.string().url().default('http://localhost:3000'),
    APP_ENV: z.enum(['development', 'staging', 'production']).default('development'),

    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),

    AUTH_SECRET: z
      .string()
      .min(32, 'AUTH_SECRET must be at least 32 characters of high-entropy randomness'),
    SESSION_TTL_DAYS: intFromString(30, 1, 365),

    AI_PROVIDER: z.enum(['anthropic', 'openai', 'disabled']).default('disabled'),
    AI_MODEL: z.string().default('claude-sonnet-5'),
    ANTHROPIC_API_KEY: z.string().optional().default(''),
    OPENAI_API_KEY: z.string().optional().default(''),
    OPENAI_BASE_URL: z.string().url().default('https://api.openai.com/v1'),
    AI_MAX_OUTPUT_TOKENS: intFromString(2000, 256, 16000),
    AI_TIMEOUT_MS: intFromString(45_000, 1000, 120_000),

    AI_RATE_LIMIT_PER_HOUR: intFromString(40, 1, 10_000),
    AI_RATE_LIMIT_PER_IP_PER_HOUR: intFromString(60, 1, 10_000),
    AUTH_RATE_LIMIT_PER_15MIN: intFromString(10, 1, 1000),

    CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
    CLOUDINARY_API_KEY: z.string().optional().default(''),
    CLOUDINARY_API_SECRET: z.string().optional().default(''),
    STORAGE_SIGNED_URL_TTL_SECONDS: intFromString(300, 30, 86_400),
    UPLOAD_MAX_BYTES: intFromString(26_214_400, 1024, 209_715_200),
  })
  .superRefine((value, ctx) => {
    if (value.AI_PROVIDER === 'anthropic' && !value.ANTHROPIC_API_KEY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['ANTHROPIC_API_KEY'],
        message: 'ANTHROPIC_API_KEY is required when AI_PROVIDER=anthropic',
      });
    }
    if (value.AI_PROVIDER === 'openai' && !value.OPENAI_API_KEY) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['OPENAI_API_KEY'],
        message: 'OPENAI_API_KEY is required when AI_PROVIDER=openai',
      });
    }
    if (
      value.APP_ENV === 'production' &&
      /change-me|dev-only|localhost/i.test(value.AUTH_SECRET)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['AUTH_SECRET'],
        message: 'AUTH_SECRET still holds a placeholder value; generate a real secret',
      });
    }
  });

export type ServerEnv = z.infer<typeof schema>;

function load(): ServerEnv {
  const parsed = schema.safeParse(process.env);

  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    // Fail fast and loudly at boot rather than half-working at runtime.
    throw new Error(
      `Invalid server environment configuration:\n${problems}\n\nSee .env.example for the full list.`,
    );
  }

  return parsed.data;
}

let cached: ServerEnv | null = null;

export function env(): ServerEnv {
  cached ??= load();
  return cached;
}

/** True when an AI provider is actually configured. Drives honest "unavailable" states. */
export function isAIConfigured(): boolean {
  return env().AI_PROVIDER !== 'disabled';
}

/** True when document storage is configured. Drives the paper-viewer availability state. */
export function isStorageConfigured(): boolean {
  const e = env();
  return Boolean(e.CLOUDINARY_CLOUD_NAME && e.CLOUDINARY_API_KEY && e.CLOUDINARY_API_SECRET);
}

export function isProduction(): boolean {
  return env().APP_ENV === 'production';
}

export { booleanish };
