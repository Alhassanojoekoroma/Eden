import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { practiceGenerateRequestSchema } from '@/lib/ai/schemas';
import { runPracticeGeneration } from '@/lib/ai/tasks';
import { assertAIAvailable } from '@/lib/ai/service';
import { enforceAIQuota, getRemainingQuota } from '@/lib/ai/usage';
import { persistPracticeSet } from '@/lib/learning/service';
import { created, handler, parseJson } from '@/lib/http/response';
import { assertSameOrigin } from '@/lib/security/request';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// Generation is the slowest call in the product; give it room on slow providers.
export const maxDuration = 60;

/**
 * POST /api/ai/practice/generate
 *
 * Generates, validates and stores a practice set. The response never includes
 * the answer key — that only comes back after submission.
 */
export const POST = handler(async (request: NextRequest) => {
  assertSameOrigin(request);

  const user = await requireUser();
  assertAIAvailable();
  await enforceAIQuota(user.id);

  const input = await parseJson(request, practiceGenerateRequestSchema);
  const outcome = await runPracticeGeneration({ userId: user.id, input, classLevel: user.classLevel });

  const set = await persistPracticeSet({
    userId: user.id,
    outcome,
    difficulty: input.difficulty,
  });

  const quota = await getRemainingQuota(user.id);

  return created({
    practiceSet: {
      id: set.id,
      title: set.title,
      questionCount: outcome.set.questions.length,
      difficulty: input.difficulty,
      sourceType: 'AI',
      contentLabel: 'AI_GENERATED',
      grounded: outcome.grounding.grounded,
    },
    quota,
  });
});
