import type { NextRequest } from 'next/server';
import { requireUser } from '@/lib/auth/session';
import { handler, ok, parseJson } from '@/lib/http/response';
import { syncBatchSchema } from '@/lib/offline/schemas';
import { getSyncStatus, processSyncEvents } from '@/lib/offline/sync';
import { WINDOW, enforceRateLimit } from '@/lib/security/rate-limit';
import { assertSameOrigin } from '@/lib/security/request';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/sync/events — uploads the offline queue.
 * Safe to call repeatedly: every event is keyed by a client-generated id.
 */
export const POST = handler(async (request: NextRequest) => {
  assertSameOrigin(request);
  const user = await requireUser();

  await enforceRateLimit({
    key: `sync:${user.id}`,
    limit: 60,
    windowMs: WINDOW.ONE_HOUR,
    message: 'Too many sync requests. Your work is saved locally; try again shortly.',
  });

  const body = await parseJson(request, syncBatchSchema);
  const results = await processSyncEvents({ userId: user.id, events: body.events });
  const status = await getSyncStatus(user.id);

  return ok({
    results,
    status,
    syncedCount: results.filter((result) => result.status === 'SYNCED').length,
  });
});
