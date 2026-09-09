import 'server-only';
import type { AIOperation, ExamType } from '@prisma/client';
import { env } from '@/lib/env';
import { AppError, ERROR_CODES } from '@/lib/http/errors';
import { getAIProvider } from './providers';
import { PROMPT_VERSION } from './prompts';
import { recordAIUsage } from './usage';
import { AIProviderError, type AIGenerateRequest } from './types';

/**
 * AI orchestration (AI/RAG spec section 3).
 *
 *   authenticate -> quota -> retrieve -> build prompt -> generate ->
 *   validate -> label provenance -> persist -> respond
 *
 * Routes call the task functions in tasks.ts; this module owns the parts common
 * to every task: timeouts, provider-error translation, validation retries and
 * telemetry.
 */

export interface GenerationMeta {
  provider: string;
  model: string;
  promptVersion: string;
  generatedAt: string;
}

export interface RunResult<T> {
  value: T;
  meta: GenerationMeta;
}

export function assertAIAvailable(): void {
  const provider = getAIProvider();
  if (!provider.isConfigured) {
    throw new AppError({
      code: ERROR_CODES.AI_NOT_CONFIGURED,
      message:
        'AI study is not available on this deployment yet. Papers, search, saved items and your quizzes still work.',
      status: 503,
    });
  }
}

/** Maps a normalised provider failure onto the API error taxonomy. */
function toAppError(error: AIProviderError): AppError {
  switch (error.kind) {
    case 'NOT_CONFIGURED':
      return new AppError({
        code: ERROR_CODES.AI_NOT_CONFIGURED,
        message: 'AI study is not available on this deployment yet.',
        status: 503,
        internal: error.message,
      });
    case 'TIMEOUT':
      return new AppError({
        code: ERROR_CODES.AI_PROVIDER_TIMEOUT,
        message: 'The assistant took too long to reply. Please try again.',
        status: 503,
        internal: error.message,
      });
    case 'RATE_LIMITED':
      return new AppError({
        code: ERROR_CODES.AI_RATE_LIMITED,
        message: 'The assistant is busy right now. Please try again in a moment.',
        status: 429,
        retryAfterSeconds: 30,
        internal: error.message,
      });
    case 'REFUSED':
      return new AppError({
        code: ERROR_CODES.AI_INVALID_OUTPUT,
        message:
          'The assistant could not help with that request. Try rephrasing it as a study question.',
        status: 422,
        internal: error.message,
      });
    case 'INVALID_OUTPUT':
      return new AppError({
        code: ERROR_CODES.AI_INVALID_OUTPUT,
        message: 'The assistant returned an unusable answer. Please try again.',
        status: 422,
        internal: error.message,
      });
    case 'UNAVAILABLE':
    default:
      return new AppError({
        code: ERROR_CODES.AI_PROVIDER_UNAVAILABLE,
        message: 'AI study is temporarily unavailable. Please try again shortly.',
        status: 503,
        internal: error.message,
      });
  }
}

interface RunOptions<T> {
  operation: AIOperation;
  userId: string | null;
  request: Omit<AIGenerateRequest, 'maxOutputTokens'> & { maxOutputTokens?: number };
  /**
   * Validates raw model text. Returning `ok: false` triggers one retry with a
   * corrective nudge before the request fails (AI/RAG spec section 9).
   */
  validate: (raw: string) => { ok: true; value: T } | { ok: false; failure: { message: string } };
}

const MAX_ATTEMPTS = 2;

/** Runs one AI task end to end, with timeout, retry-on-invalid-output and telemetry. */
export async function runGeneration<T>(options: RunOptions<T>): Promise<RunResult<T>> {
  assertAIAvailable();

  const config = env();
  const provider = getAIProvider();
  const startedAt = Date.now();

  let lastFailure: string | null = null;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), config.AI_TIMEOUT_MS);

    try {
      const messages = [...options.request.messages];
      if (attempt > 1 && lastFailure) {
        messages.push({
          role: 'user',
          content: `Your previous response could not be used: ${lastFailure}. Reply again, following the required format exactly.`,
        });
      }

      const result = await provider.generate(
        {
          system: options.request.system,
          messages,
          outputSchema: options.request.outputSchema,
          maxOutputTokens: options.request.maxOutputTokens ?? config.AI_MAX_OUTPUT_TOKENS,
        },
        controller.signal,
      );

      const validated = options.validate(result.text);

      if (!validated.ok) {
        lastFailure = validated.failure.message;
        if (attempt < MAX_ATTEMPTS) continue;

        await recordAIUsage({
          userId: options.userId,
          operation: options.operation,
          provider: result.provider,
          model: result.model,
          promptTokens: result.usage.promptTokens,
          outputTokens: result.usage.outputTokens,
          latencyMs: Date.now() - startedAt,
          status: 'VALIDATION_FAILED',
          errorCode: lastFailure.slice(0, 180),
        });

        throw new AppError({
          code: ERROR_CODES.AI_INVALID_OUTPUT,
          message:
            'The assistant could not produce usable study material this time. Please try again.',
          status: 422,
          internal: lastFailure,
        });
      }

      await recordAIUsage({
        userId: options.userId,
        operation: options.operation,
        provider: result.provider,
        model: result.model,
        promptTokens: result.usage.promptTokens,
        outputTokens: result.usage.outputTokens,
        latencyMs: Date.now() - startedAt,
        status: 'SUCCESS',
      });

      return {
        value: validated.value,
        meta: {
          provider: result.provider,
          model: result.model,
          promptVersion: PROMPT_VERSION,
          generatedAt: new Date().toISOString(),
        },
      };
    } catch (error) {
      if (error instanceof AppError) throw error;

      if (error instanceof AIProviderError) {
        await recordAIUsage({
          userId: options.userId,
          operation: options.operation,
          provider: provider.name,
          model: provider.model,
          latencyMs: Date.now() - startedAt,
          status:
            error.kind === 'TIMEOUT'
              ? 'TIMEOUT'
              : error.kind === 'RATE_LIMITED'
                ? 'RATE_LIMITED'
                : error.kind === 'REFUSED'
                  ? 'BLOCKED'
                  : 'PROVIDER_ERROR',
          errorCode: error.kind,
        });
        throw toAppError(error);
      }

      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // Unreachable: the loop either returns or throws.
  throw new AppError({
    code: ERROR_CODES.AI_INVALID_OUTPUT,
    message: 'The assistant could not produce a usable answer. Please try again.',
    status: 422,
  });
}

export function examTypeOrNull(value: string | undefined | null): ExamType | null {
  if (!value) return null;
  return ['NPSE', 'BECE', 'WASSCE', 'PRIVATE_WASSCE'].includes(value)
    ? (value as ExamType)
    : null;
}
