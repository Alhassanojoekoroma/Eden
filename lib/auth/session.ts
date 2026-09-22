import 'server-only';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { cache } from 'react';
import type { ClassLevel, UserRole } from '@prisma/client';
import { prisma } from '@/lib/db/prisma';
import { env, isProduction } from '@/lib/env';
import { forbidden, notFound, unauthenticated } from '@/lib/http/errors';

/**
 * Opaque-token session management.
 *
 * The cookie holds a 256-bit random token; the database stores only its SHA-256
 * digest, so a database leak cannot be replayed as a login. There is no signed
 * JWT and no role claim on the client — role always comes from the database
 * row, which is what makes "never trust client-supplied roles" true by
 * construction (Threat Model section 4).
 */

export const SESSION_COOKIE = 'pps_session';
const TOKEN_BYTES = 32;

export interface SessionUser {
  id: string;
  email: string | null;
  phone: string | null;
  displayName: string;
  role: UserRole;
  examFocus: string | null;
  classLevel: ClassLevel | null;
}

/**
 * How to address an account in the interface.
 *
 * An account is identified by an email address or a phone number, so anywhere the
 * UI used to print `user.email` needs one rule rather than a scattering of `??`.
 */
export function contactLabel(user: Pick<SessionUser, 'email' | 'phone'>): string {
  return user.email ?? user.phone ?? '';
}

function hashToken(token: string): string {
  return createHash('sha256').update(`${env().AUTH_SECRET}:${token}`).digest('hex');
}

function sessionTtlMs(): number {
  return env().SESSION_TTL_DAYS * 24 * 60 * 60 * 1000;
}

/** Creates a session row and returns the raw token to put in the cookie. */
export async function createSession(userId: string, userAgent?: string | null) {
  const token = randomBytes(TOKEN_BYTES).toString('base64url');
  const expiresAt = new Date(Date.now() + sessionTtlMs());

  await prisma.session.create({
    data: {
      tokenHash: hashToken(token),
      userId,
      expiresAt,
      // Truncated: enough to spot an unexpected device, not a tracking profile.
      userAgent: userAgent ? userAgent.slice(0, 180) : null,
    },
  });

  return { token, expiresAt };
}

export async function setSessionCookie(token: string, expiresAt: Date) {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProduction(),
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.set(SESSION_COOKIE, '', {
    httpOnly: true,
    secure: isProduction(),
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

/** Deletes the session row behind the current cookie, if any. */
export async function destroyCurrentSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return;
  await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
}

export async function destroyAllSessionsForUser(userId: string): Promise<void> {
  await prisma.session.deleteMany({ where: { userId } });
}

async function loadSessionUser(token: string): Promise<SessionUser | null> {
  const tokenHash = hashToken(token);

  const session = await prisma.session.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      expiresAt: true,
      lastSeenAt: true,
      user: {
        select: {
          id: true,
          email: true,
          phone: true,
          displayName: true,
          role: true,
          examFocus: true,
          classLevel: true,
          isActive: true,
        },
      },
    },
  });

  if (!session) return null;

  if (session.expiresAt.getTime() <= Date.now()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }

  if (!session.user.isActive) return null;

  // Throttled last-seen update: at most once an hour, to avoid a write per request.
  if (Date.now() - session.lastSeenAt.getTime() > 60 * 60 * 1000) {
    await prisma.session
      .update({ where: { id: session.id }, data: { lastSeenAt: new Date() } })
      .catch(() => undefined);
  }

  return {
    id: session.user.id,
    email: session.user.email,
    phone: session.user.phone,
    displayName: session.user.displayName,
    role: session.user.role,
    examFocus: session.user.examFocus,
    classLevel: session.user.classLevel,
  };
}

/**
 * Current user, or null for a guest. Memoised per request by React `cache`, so
 * several components can call it without extra database round trips.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return loadSessionUser(token);
});

/** Throws 401 when there is no signed-in student. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw unauthenticated();
  return user;
}

/** Throws 403 unless the signed-in user holds one of `roles`. */
export async function requireRole(roles: UserRole[]): Promise<SessionUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) {
    throw forbidden('Your account does not have access to this area.');
  }
  return user;
}

/**
 * Object-level authorisation guard (Threat Model: IDOR).
 * Every handler that loads a row owned by a user routes through this.
 */
export function assertOwnership(ownerId: string, userId: string): void {
  const a = Buffer.from(ownerId);
  const b = Buffer.from(userId);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    // 404, not 403: a wrong id must not confirm that someone else's row exists.
    throw notFound();
  }
}

export async function purgeExpiredSessions(): Promise<number> {
  const result = await prisma.session.deleteMany({
    where: { expiresAt: { lte: new Date() } },
  });
  return result.count;
}

export { hashToken as hashSessionTokenForTests };
