import type { NextRequest } from 'next/server';
import { passwordResetConfirmSchema } from '@/lib/auth/schemas';
import { confirmPasswordReset } from '@/lib/auth/service';
import { handler, ok, parseJson } from '@/lib/http/response';
import { WINDOW, enforceRateLimit } from '@/lib/security/rate-limit';
import { assertSameOrigin, clientHint, ipRateKey } from '@/lib/security/request';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = handler(async (request: NextRequest) => {
  assertSameOrigin(request);

  await enforceRateLimit({
    key: ipRateKey(request, 'auth:reset-confirm'),
    limit: 10,
    windowMs: WINDOW.FIFTEEN_MINUTES,
    message: 'Too many attempts. Please wait a few minutes.',
  });

  const input = await parseJson(request, passwordResetConfirmSchema);
  await confirmPasswordReset(input, { actorHint: clientHint(request) });

  return ok({ message: 'Your password has been changed. You can now sign in.' });
});
