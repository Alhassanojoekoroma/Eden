import type { NextRequest } from 'next/server';
import { clearSessionCookie, destroyCurrentSession, getCurrentUser } from '@/lib/auth/session';
import { handler, ok } from '@/lib/http/response';
import { AUDIT, recordAudit } from '@/lib/security/audit';
import { assertSameOrigin, clientHint } from '@/lib/security/request';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = handler(async (request: NextRequest) => {
  assertSameOrigin(request);

  const user = await getCurrentUser();
  await destroyCurrentSession();
  await clearSessionCookie();

  if (user) {
    await recordAudit({
      eventType: AUDIT.AUTH_LOGGED_OUT,
      actorId: user.id,
      actorHint: clientHint(request),
    });
  }

  return ok({ signedOut: true });
});
