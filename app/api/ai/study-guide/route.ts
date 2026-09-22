import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { studyGuideRequestSchema } from '@/lib/ai/schemas';
import { runStudyGuideGeneration } from '@/lib/ai/tasks';
import { assertAIAvailable } from '@/lib/ai/service';
import { enforceAIQuota, getRemainingQuota } from '@/lib/ai/usage';
import { persistStudyGuide } from '@/lib/learning/service';
import { created, handler, parseJson } from '@/lib/http/response';
import { assertSameOrigin } from '@/lib/security/request';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export const POST = handler(async (request: NextRequest) => {
  assertSameOrigin(request);

  const user = await requireUser();
  assertAIAvailable();
  await enforceAIQuota(user.id);

  const input = await parseJson(request, studyGuideRequestSchema);
  const outcome = await runStudyGuideGeneration({ userId: user.id, input, classLevel: user.classLevel });
  const guide = await persistStudyGuide({ userId: user.id, outcome });
  const quota = await getRemainingQuota(user.id);

  return created({
    studyGuide: {
      id: guide.id,
      title: guide.title,
      contentLabel: 'AI_GENERATED',
      grounded: outcome.grounding.grounded,
    },
    quota,
  });
});
