'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ExamType } from '@prisma/client';
import { prisma } from '@/lib/db/prisma';
import { env } from '@/lib/env';
import { AppError } from '@/lib/http/errors';
import {
  loginSchema,
  passwordResetConfirmSchema,
  passwordResetRequestSchema,
  profileUpdateSchema,
  registerSchema,
} from '@/lib/auth/schemas';
import {
  authenticate,
  confirmEmailVerification,
  confirmPasswordReset,
  registerUser,
  requestPasswordReset,
} from '@/lib/auth/service';
import {
  clearSessionCookie,
  createSession,
  destroyCurrentSession,
  getCurrentUser,
  setSessionCookie,
} from '@/lib/auth/session';
import { AUDIT, recordAudit } from '@/lib/security/audit';
import { WINDOW, enforceRateLimit } from '@/lib/security/rate-limit';
import { clientHint } from '@/lib/security/request';
import type { AuthFormState } from './form-state';

/**
 * Server Actions for the authentication forms.
 *
 * Why actions rather than a client-side fetch: React buffers a submission made
 * before hydration finishes and replays it against the action. A plain
 * `onSubmit` handler cannot do that — the browser falls back to a native GET,
 * which would put the password in the URL (and therefore in history and access
 * logs). On a low-end phone the pre-hydration window is real, so this is a
 * security property, not a nicety.
 *
 * The JSON API routes in app/api/auth/* remain the documented interface for
 * programmatic clients (API spec section 3); both paths call the same service
 * functions, so there is one implementation of the rules.
 */

/** Turns a thrown AppError/ZodError into form state the UI can render. */
function toFormState(error: unknown): AuthFormState {
  if (error instanceof AppError) {
    return {
      ok: false,
      message: error.message,
      fieldErrors: Object.fromEntries(
        error.details.map((detail) => [detail.field, detail.message]),
      ),
    };
  }

  console.error('Unexpected error in auth action', error);
  return { ok: false, message: 'Something went wrong. Please try again.' };
}

async function requestContext() {
  const headerList = await headers();
  // A Request-like shim so the security helpers can read the same headers.
  const request = new Request(env().APP_URL, { headers: headerList });
  return {
    actorHint: clientHint(request),
    userAgent: headerList.get('user-agent'),
    request,
  };
}

/** A safe post-login destination: same-site paths only, never an open redirect. */
function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === 'string' ? value : '';
  if (next.startsWith('/') && !next.startsWith('//')) return next;
  return '/dashboard';
}

export async function registerAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const destination = safeNext(formData.get('next'));

  try {
    const context = await requestContext();

    await enforceRateLimit({
      key: `auth:register:${context.actorHint}`,
      limit: env().AUTH_RATE_LIMIT_PER_15MIN,
      windowMs: WINDOW.FIFTEEN_MINUTES,
      message: 'Too many attempts from this connection. Please wait a few minutes.',
    });

    const parsed = registerSchema.safeParse({
      email: formData.get('email'),
      password: formData.get('password'),
      displayName: formData.get('displayName'),
      examFocus: formData.get('examFocus') || undefined,
      classLevel: formData.get('classLevel') || undefined,
    });

    if (!parsed.success) {
      return {
        ok: false,
        message: 'Please correct the highlighted fields.',
        fieldErrors: Object.fromEntries(
          parsed.error.issues.map((issue) => [issue.path.join('.'), issue.message]),
        ),
      };
    }

    const { userId } = await registerUser(parsed.data, { actorHint: context.actorHint });
    const { token, expiresAt } = await createSession(userId, context.userAgent);
    await setSessionCookie(token, expiresAt);
  } catch (error) {
    return toFormState(error);
  }

  // redirect() throws, so it must sit outside the try/catch.
  redirect(destination);
}

export async function loginAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const destination = safeNext(formData.get('next'));

  try {
    const context = await requestContext();

    await enforceRateLimit({
      key: `auth:login:${context.actorHint}`,
      limit: env().AUTH_RATE_LIMIT_PER_15MIN,
      windowMs: WINDOW.FIFTEEN_MINUTES,
      message: 'Too many sign-in attempts. Please wait a few minutes and try again.',
    });

    const parsed = loginSchema.safeParse({
      email: formData.get('email'),
      password: formData.get('password'),
    });

    if (!parsed.success) {
      return {
        ok: false,
        message: 'Please correct the highlighted fields.',
        fieldErrors: Object.fromEntries(
          parsed.error.issues.map((issue) => [issue.path.join('.'), issue.message]),
        ),
      };
    }

    // A second bucket keyed on the account, so rotating IPs cannot grind one
    // account down.
    await enforceRateLimit({
      key: `auth:login:account:${parsed.data.email}`,
      limit: env().AUTH_RATE_LIMIT_PER_15MIN,
      windowMs: WINDOW.FIFTEEN_MINUTES,
      message: 'Too many sign-in attempts for this account. Please wait a few minutes.',
    });

    const { userId } = await authenticate(parsed.data, { actorHint: context.actorHint });
    const { token, expiresAt } = await createSession(userId, context.userAgent);
    await setSessionCookie(token, expiresAt);
  } catch (error) {
    return toFormState(error);
  }

  redirect(destination);
}

export async function logoutAction(): Promise<void> {
  const user = await getCurrentUser();
  const context = await requestContext();

  await destroyCurrentSession();
  await clearSessionCookie();

  if (user) {
    await recordAudit({
      eventType: AUDIT.AUTH_LOGGED_OUT,
      actorId: user.id,
      actorHint: context.actorHint,
    });
  }

  redirect('/');
}

export async function requestResetAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  try {
    const context = await requestContext();

    await enforceRateLimit({
      key: `auth:reset:${context.actorHint}`,
      limit: 5,
      windowMs: WINDOW.FIFTEEN_MINUTES,
      message: 'Too many reset requests. Please wait a few minutes.',
    });

    const parsed = passwordResetRequestSchema.safeParse({ email: formData.get('email') });
    if (!parsed.success) {
      return {
        ok: false,
        message: 'Enter a valid email address.',
        fieldErrors: { email: 'Enter a valid email address.' },
      };
    }

    const result = await requestPasswordReset(parsed.data.email, {
      actorHint: context.actorHint,
    });

    // No email transport is configured for Phase 1 (docs/DECISIONS.md D-005).
    // In development the link is logged so the flow is testable end to end.
    if (result && env().APP_ENV === 'development') {
      console.info(
        `[dev] Password reset link: ${env().APP_URL}/reset-password?token=${result.token}`,
      );
    }

    // The same response either way, so the endpoint cannot enumerate accounts.
    return { ok: true, done: true };
  } catch (error) {
    return toFormState(error);
  }
}

export async function confirmResetAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  try {
    const context = await requestContext();

    await enforceRateLimit({
      key: `auth:reset-confirm:${context.actorHint}`,
      limit: 10,
      windowMs: WINDOW.FIFTEEN_MINUTES,
      message: 'Too many attempts. Please wait a few minutes.',
    });

    const parsed = passwordResetConfirmSchema.safeParse({
      token: formData.get('token'),
      password: formData.get('password'),
    });

    if (!parsed.success) {
      return {
        ok: false,
        message: 'Please correct the highlighted fields.',
        fieldErrors: Object.fromEntries(
          parsed.error.issues.map((issue) => [issue.path.join('.'), issue.message]),
        ),
      };
    }

    await confirmPasswordReset(parsed.data, { actorHint: context.actorHint });
    return { ok: true, done: true };
  } catch (error) {
    return toFormState(error);
  }
}

/**
 * Confirms an email address from a link.
 *
 * A Server Action rather than a GET handler on the page: consuming a token is a
 * mutation, and doing it on navigation would let a link prefetch or a crawler
 * burn the token before the student ever clicked it.
 */
export async function confirmEmailAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  try {
    const context = await requestContext();

    await enforceRateLimit({
      key: `auth:verify-email:${context.actorHint}`,
      limit: 10,
      windowMs: WINDOW.FIFTEEN_MINUTES,
      message: 'Too many attempts. Please wait a few minutes.',
    });

    const token = String(formData.get('token') ?? '');
    if (token.length < 20) {
      return { ok: false, message: 'This verification link is not valid.' };
    }

    await confirmEmailVerification(token, { actorHint: context.actorHint });
    return { ok: true, done: true, message: 'Your email address is confirmed. Thank you.' };
  } catch (error) {
    return toFormState(error);
  }
}

export async function updateProfileAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  try {
    const user = await getCurrentUser();
    if (!user) return { ok: false, message: 'Please sign in again.' };

    const parsed = profileUpdateSchema.safeParse({
      displayName: formData.get('displayName'),
      examFocus: formData.get('examFocus') || undefined,
      classLevel: formData.get('classLevel') || undefined,
    });

    if (!parsed.success) {
      return {
        ok: false,
        message: 'Please correct the highlighted fields.',
        fieldErrors: Object.fromEntries(
          parsed.error.issues.map((issue) => [issue.path.join('.'), issue.message]),
        ),
      };
    }

    // Only these two fields are writable; role, email and status are not.
    await prisma.user.update({
      where: { id: user.id },
      data: {
        displayName: parsed.data.displayName,
        examFocus: (parsed.data.examFocus ?? null) as ExamType | null,
        classLevel: parsed.data.classLevel ?? null,
      },
    });

    return { ok: true, done: true, message: 'Your details have been saved.' };
  } catch (error) {
    return toFormState(error);
  }
}
