import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth/session';
import { confirmEmailVerification, requestEmailVerification } from '@/lib/auth/service';
import { env } from '@/lib/env';
import { handler, ok, parseJson } from '@/lib/http/response';
import { WINDOW, enforceRateLimit } from '@/lib/security/rate-limit';
import { assertSameOrigin, clientHint, ipRateKey } from '@/lib/security/request';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/auth/verify-email — send (or re-send) a verification link.
 *
 * Signed-in only: the address to confirm comes from the session, never from the
 * request body, so this cannot be used to spray links at arbitrary addresses.
 */
export const POST = handler(async (request: NextRequest) => {
  assertSameOrigin(request);
  const user = await requireUser();

  await enforceRateLimit({
    key: `verify-email:${user.id}`,
    limit: 3,
    windowMs: WINDOW.FIFTEEN_MINUTES,
    message: 'A verification link was sent recently. Please wait a few minutes.',
  });

  const result = await requestEmailVerification(user.id);

  // Same transport gap as password reset (docs/DECISIONS.md D-005): the token is
  // real and stored, but nothing sends it. Logged in development so the flow can
  // be exercised; silent in production until an email provider is wired in.
  if (result && env().APP_ENV === 'development') {
    console.info(`[dev] Email verification link: ${env().APP_URL}/verify-email?token=${result.token}`);
  }

  // Identical response whether or not a token was issued, so an already-verified
  // account is not distinguishable from a fresh one.
  return ok({ message: 'If your address still needs confirming, we have sent a new link.' });
});

const confirmSchema = z.object({
  token: z.string().min(20, 'This verification link is not valid.').max(200),
});

/** PUT /api/auth/verify-email — consume a token from the emailed link. */
export const PUT = handler(async (request: NextRequest) => {
  assertSameOrigin(request);

  await enforceRateLimit({
    key: ipRateKey(request, 'auth:verify'),
    limit: 10,
    windowMs: WINDOW.FIFTEEN_MINUTES,
    message: 'Too many attempts. Please wait a few minutes.',
  });

  const input = await parseJson(request, confirmSchema);
  await confirmEmailVerification(input.token, { actorHint: clientHint(request) });

  return ok({ verified: true });
});
