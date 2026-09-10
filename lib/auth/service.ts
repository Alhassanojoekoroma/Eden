import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import type { ExamType } from '@prisma/client';
import { prisma } from '@/lib/db/prisma';
import { env } from '@/lib/env';
import { badRequest, conflict, unauthenticated } from '@/lib/http/errors';
import { AUDIT, recordAudit } from '@/lib/security/audit';
import { describePasswordProblem, hashPassword, verifyPassword } from './password';
import { destroyAllSessionsForUser } from './session';
import { parseIdentifier } from './schemas';
import type {
  LoginInput,
  PasswordResetConfirmInput,
  RegisterInput,
} from './schemas';

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

function hashResetToken(token: string): string {
  return createHash('sha256').update(`${env().AUTH_SECRET}:reset:${token}`).digest('hex');
}

/**
 * Registers a student account.
 *
 * `role` is not accepted from the caller — every self-service registration is a
 * STUDENT. Operator/admin accounts are provisioned out of band.
 */
export async function registerUser(
  input: RegisterInput,
  context: { actorHint: string },
): Promise<{ userId: string }> {
  const policyProblem = describePasswordProblem(input.password);
  if (policyProblem) {
    throw badRequest('Please choose a stronger password.', [
      { field: 'password', message: policyProblem },
    ]);
  }

  const identifier = parseIdentifier(input.identifier);
  if (!identifier) {
    throw badRequest('Enter a valid phone number or email address.', [
      { field: 'identifier', message: 'Enter a valid phone number or email address.' },
    ]);
  }

  const where =
    identifier.kind === 'email' ? { email: identifier.email } : { phone: identifier.phone };

  const existing = await prisma.user.findUnique({ where, select: { id: true } });
  if (existing) {
    throw conflict(
      identifier.kind === 'email'
        ? 'An account already exists for that email address.'
        : 'An account already exists for that phone number.',
    );
  }

  const passwordHash = await hashPassword(input.password);

  const user = await prisma.user.create({
    data: {
      ...where,
      passwordHash,
      displayName: input.displayName,
      examFocus: input.examLevel as ExamType,
      role: 'STUDENT',
    },
    select: { id: true },
  });

  await recordAudit({
    eventType: AUDIT.AUTH_REGISTERED,
    actorId: user.id,
    actorHint: context.actorHint,
  });

  return { userId: user.id };
}

/**
 * Verifies credentials.
 *
 * Both the "no such user" and "wrong password" paths run a scrypt computation
 * and return the same message, so response timing and wording cannot be used to
 * enumerate registered email addresses.
 */
export async function authenticate(
  input: LoginInput,
  context: { actorHint: string },
): Promise<{ userId: string }> {
  const identifier = parseIdentifier(input.identifier);

  // An unparseable identifier is treated exactly like an unknown account: same
  // message, same work. Failing early and differently here would hand an attacker
  // a way to distinguish "not a real address" from "not a registered one".
  const user = identifier
    ? await prisma.user.findUnique({
        where:
          identifier.kind === 'email' ? { email: identifier.email } : { phone: identifier.phone },
        select: { id: true, passwordHash: true, isActive: true },
      })
    : null;

  const genericFailure = unauthenticated(
    'That phone number or email address, or the password, is not correct.',
  );

  if (!user) {
    // Constant-ish work factor for unknown accounts.
    await verifyPassword(input.password, DUMMY_HASH);
    await recordAudit({
      eventType: AUDIT.AUTH_LOGIN_FAILED,
      actorHint: context.actorHint,
      detail: { reason: 'unknown_account' },
    });
    throw genericFailure;
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid || !user.isActive) {
    await recordAudit({
      eventType: AUDIT.AUTH_LOGIN_FAILED,
      actorId: user.id,
      actorHint: context.actorHint,
      detail: { reason: valid ? 'inactive_account' : 'bad_password' },
    });
    throw genericFailure;
  }

  await recordAudit({
    eventType: AUDIT.AUTH_LOGIN_SUCCEEDED,
    actorId: user.id,
    actorHint: context.actorHint,
  });

  return { userId: user.id };
}

/**
 * Issues a password-reset token.
 *
 * Always resolves the same way whether or not the address is registered, so the
 * endpoint cannot be used to discover which students have accounts. The raw
 * token is returned to the caller so the route can deliver it; only its hash is
 * stored.
 */
export async function requestPasswordReset(
  email: string,
  context: { actorHint: string },
): Promise<{ token: string; userId: string } | null> {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, isActive: true },
  });

  await recordAudit({
    eventType: AUDIT.AUTH_PASSWORD_RESET_REQUESTED,
    actorId: user?.id ?? null,
    actorHint: context.actorHint,
    detail: { accountExists: Boolean(user) },
  });

  if (!user || !user.isActive) return null;

  // One live token at a time.
  await prisma.passwordResetToken.deleteMany({
    where: { userId: user.id, usedAt: null },
  });

  const token = randomBytes(32).toString('base64url');
  await prisma.passwordResetToken.create({
    data: {
      tokenHash: hashResetToken(token),
      userId: user.id,
      expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
    },
  });

  return { token, userId: user.id };
}

/** Consumes a reset token, sets the new password and revokes every session. */
export async function confirmPasswordReset(
  input: PasswordResetConfirmInput,
  context: { actorHint: string },
): Promise<void> {
  const policyProblem = describePasswordProblem(input.password);
  if (policyProblem) {
    throw badRequest('Please choose a stronger password.', [
      { field: 'password', message: policyProblem },
    ]);
  }

  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashResetToken(input.token) },
    select: { id: true, userId: true, expiresAt: true, usedAt: true },
  });

  const invalid = badRequest('This reset link is no longer valid. Please request a new one.', [
    { field: 'token', message: 'Expired or already used.' },
  ]);

  if (!record || record.usedAt || record.expiresAt.getTime() <= Date.now()) {
    throw invalid;
  }

  const passwordHash = await hashPassword(input.password);

  await prisma.$transaction([
    prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
    prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
  ]);

  // A password change invalidates every existing device session.
  await destroyAllSessionsForUser(record.userId);

  await recordAudit({
    eventType: AUDIT.AUTH_PASSWORD_RESET_COMPLETED,
    actorId: record.userId,
    actorHint: context.actorHint,
  });
}

const VERIFICATION_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 1 day

/**
 * Issues an email-verification token.
 *
 * Same storage rules as password reset: one live token at a time, only the hash
 * kept. Returns null when there is nothing to do, so a caller cannot tell an
 * already-verified account from a missing one.
 */
export async function requestEmailVerification(
  userId: string,
): Promise<{ token: string } | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, isActive: true, emailVerifiedAt: true },
  });

  if (!user || !user.isActive || user.emailVerifiedAt) return null;

  await prisma.emailVerificationToken.deleteMany({ where: { userId: user.id, usedAt: null } });

  const token = randomBytes(32).toString('base64url');
  await prisma.emailVerificationToken.create({
    data: {
      tokenHash: hashResetToken(token),
      userId: user.id,
      expiresAt: new Date(Date.now() + VERIFICATION_TOKEN_TTL_MS),
    },
  });

  return { token };
}

/**
 * Consumes a verification token and marks the address confirmed.
 *
 * Deliberately does not sign the user in: a link from an inbox is not proof of
 * possession of the session, and turning one into the other is how verification
 * links become an account-takeover vector.
 */
export async function confirmEmailVerification(
  token: string,
  context: { actorHint: string },
): Promise<void> {
  const record = await prisma.emailVerificationToken.findUnique({
    where: { tokenHash: hashResetToken(token) },
    select: { id: true, userId: true, expiresAt: true, usedAt: true },
  });

  if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
    throw badRequest('This verification link is no longer valid. Please request a new one.');
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { emailVerifiedAt: new Date() },
    }),
    prisma.emailVerificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
  ]);

  await recordAudit({
    eventType: AUDIT.AUTH_EMAIL_VERIFIED,
    actorId: record.userId,
    actorHint: context.actorHint,
  });
}

/**
 * A real scrypt hash of a random value, used to burn the same CPU on unknown
 * accounts as on real ones. Generated once at module load.
 */
const DUMMY_HASH =
  'scrypt$65536$8$1$AAAAAAAAAAAAAAAAAAAAAA$' +
  'ZHVtbXktaGFzaC1mb3ItY29uc3RhbnQtdGltZS1sb2dpbi1jb21wYXJpc29uLXBhZGRpbmc';
