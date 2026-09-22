import 'server-only';
import type { AICallStatus, AIOperation } from '@prisma/client';
import { prisma } from '@/lib/db/prisma';
import { env } from '@/lib/env';
import { WINDOW, enforceRateLimit } from '@/lib/security/rate-limit';
import { AppError, ERROR_CODES } from '@/lib/http/errors';
import { log } from '@/lib/observability/logger';

/**
 * AI usage telemetry and abuse controls (AI/RAG spec section 11).
 *
 * Telemetry rows hold operational metadata only — provider, model, token counts,
 * latency, status. No prompt text and no message content, so the monitoring
 * table never becomes a store of student conversations.
 */

export async function recordAIUsage(params: {
  userId: string | null;
  operation: AIOperation;
  provider: string;
  model: string;
  promptTokens?: number;
  outputTokens?: number;
  latencyMs: number;
  status: AICallStatus;
  errorCode?: string | null;
}): Promise<void> {
  try {
    await prisma.aIUsage.create({
      data: {
        userId: params.userId,
        operation: params.operation,
        provider: params.provider,
        model: params.model,
        promptTokens: params.promptTokens ?? 0,
        outputTokens: params.outputTokens ?? 0,
        latencyMs: params.latencyMs,
        status: params.status,
        errorCode: params.errorCode ?? null,
      },
    });
  } catch (error) {
    log.error('ai.usage.write_failed', error);
  }
}

/**
 * Per-user hourly quota, checked against the database rather than the in-memory
 * limiter so it survives restarts and holds across instances. The in-memory
 * limiter still runs in front of it as a cheap burst guard.
 */
export async function enforceAIQuota(userId: string): Promise<void> {
  const config = env();

  // Burst guard: fast, in-process.
  await enforceRateLimit({
    key: `ai:burst:${userId}`,
    limit: 6,
    windowMs: WINDOW.ONE_MINUTE,
    message: 'You are sending requests very quickly. Please wait a moment.',
  });

  const since = new Date(Date.now() - WINDOW.ONE_HOUR);
  const used = await prisma.aIUsage.count({
    where: {
      userId,
      createdAt: { gte: since },
      // Failed provider calls do not consume a student's quota.
      status: { in: ['SUCCESS', 'VALIDATION_FAILED'] },
    },
  });

  if (used >= config.AI_RATE_LIMIT_PER_HOUR) {
    throw new AppError({
      code: ERROR_CODES.AI_QUOTA_EXCEEDED,
      message: `You have used your ${config.AI_RATE_LIMIT_PER_HOUR} AI requests for this hour. Your quota resets shortly — meanwhile you can keep reading papers and retry saved quizzes.`,
      status: 429,
      retryAfterSeconds: 900,
    });
  }
}

/** Remaining quota, for showing students where they stand before they hit a wall. */
export async function getRemainingQuota(userId: string): Promise<{ used: number; limit: number }> {
  const limit = env().AI_RATE_LIMIT_PER_HOUR;
  const since = new Date(Date.now() - WINDOW.ONE_HOUR);
  const used = await prisma.aIUsage.count({
    where: { userId, createdAt: { gte: since }, status: { in: ['SUCCESS', 'VALIDATION_FAILED'] } },
  });
  return { used, limit };
}
