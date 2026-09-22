import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { aiExplainRequestSchema } from '@/lib/ai/schemas';
import { runExplain } from '@/lib/ai/tasks';
import { assertAIAvailable } from '@/lib/ai/service';
import { enforceAIQuota, getRemainingQuota } from '@/lib/ai/usage';
import { handler, ok, parseJson } from '@/lib/http/response';
import { assertSameOrigin } from '@/lib/security/request';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = handler(async (request: NextRequest) => {
  assertSameOrigin(request);

  const user = await requireUser();
  assertAIAvailable();
  await enforceAIQuota(user.id);

  const input = await parseJson(request, aiExplainRequestSchema);
  const answer = await runExplain({ userId: user.id, input, classLevel: user.classLevel });
  const quota = await getRemainingQuota(user.id);

  return ok({
    answer: answer.answer,
    citations: answer.citations,
    grounded: answer.grounded,
    contentLabel: 'AI_GENERATED',
    quota,
  });
});
