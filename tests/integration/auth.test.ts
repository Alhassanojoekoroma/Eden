import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  authenticate,
  confirmPasswordReset,
  registerUser,
  requestPasswordReset,
} from '@/lib/auth/service';
import { hashPassword, describePasswordProblem, verifyPassword } from '@/lib/auth/password';
import { registerSchema } from '@/lib/auth/schemas';
import { disconnect, prisma, resetDatabase } from './helpers';

/**
 * Authentication (Test Plan section 4, E2E-06 / E2E-07).
 *
 * Covers the account lifecycle and the properties that make enumeration and
 * credential-stuffing harder.
 */

const context = { actorHint: 'test-hint' };

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await disconnect();
});

describe('password hashing', () => {
  it('verifies a correct password', async () => {
    const hash = await hashPassword('CorrectHorseBattery1');
    expect(await verifyPassword('CorrectHorseBattery1', hash)).toBe(true);
  });

  it('rejects an incorrect password', async () => {
    const hash = await hashPassword('CorrectHorseBattery1');
    expect(await verifyPassword('WrongHorseBattery1', hash)).toBe(false);
  });

  it('produces a different hash each time (unique salt)', async () => {
    const a = await hashPassword('CorrectHorseBattery1');
    const b = await hashPassword('CorrectHorseBattery1');
    expect(a).not.toBe(b);
  });

  it('never stores the password in the hash string', async () => {
    const hash = await hashPassword('CorrectHorseBattery1');
    expect(hash).not.toContain('CorrectHorseBattery1');
    expect(hash.startsWith('scrypt$')).toBe(true);
  });

  it('returns false for a malformed stored hash instead of throwing', async () => {
    expect(await verifyPassword('anything', 'not-a-hash')).toBe(false);
    expect(await verifyPassword('anything', '')).toBe(false);
    expect(await verifyPassword('anything', 'scrypt$a$b$c$d$e')).toBe(false);
  });
});

describe('password policy', () => {
  it('rejects short passwords', () => {
    expect(describePasswordProblem('short')).not.toBeNull();
  });

  it('rejects a well-known weak password', () => {
    expect(describePasswordProblem('password123')).not.toBeNull();
  });

  it('rejects a single repeated character', () => {
    expect(describePasswordProblem('aaaaaaaaaaaaaa')).not.toBeNull();
  });

  it('accepts a reasonable passphrase', () => {
    expect(describePasswordProblem('bright orange kite')).toBeNull();
  });
});

describe('registration', () => {
  it('creates a student account', async () => {
    const { userId } = await registerUser(
      {
        identifier: 'new@example.com',
        password: 'bright orange kite',
        displayName: 'Aminata',
        examLevel: 'WASSCE',
      },
      context,
    );

    const user = await prisma.user.findUnique({ where: { id: userId } });
    expect(user?.email).toBe('new@example.com');
    expect(user?.role).toBe('STUDENT');
    expect(user?.examFocus).toBe('WASSCE');
  });

  it('always assigns the STUDENT role, whatever the client sends', async () => {
    // FR-AUTH-05: the schema has no role field, so a crafted body cannot set one.
    const parsed = registerSchema.safeParse({
      identifier: 'sneaky@example.com',
      password: 'bright orange kite',
      displayName: 'Sneaky',
      examLevel: 'WASSCE',
      role: 'ADMIN',
    });
    expect(parsed.success).toBe(true);
    expect(parsed.success && 'role' in parsed.data).toBe(false);

    const { userId } = await registerUser(
      { identifier: 'sneaky@example.com', password: 'bright orange kite', displayName: 'Sneaky', examLevel: 'WASSCE' },
      context,
    );
    const user = await prisma.user.findUnique({ where: { id: userId } });
    expect(user?.role).toBe('STUDENT');
  });

  it('rejects a duplicate email with a conflict', async () => {
    await registerUser(
      { identifier: 'dup@example.com', password: 'bright orange kite', displayName: 'First', examLevel: 'WASSCE' },
      context,
    );

    await expect(
      registerUser(
        { identifier: 'dup@example.com', password: 'bright orange kite', displayName: 'Second', examLevel: 'WASSCE' },
        context,
      ),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('rejects a weak password before creating anything', async () => {
    await expect(
      registerUser(
        { identifier: 'weak@example.com', password: 'password123', displayName: 'Weak', examLevel: 'WASSCE' },
        context,
      ),
    ).rejects.toMatchObject({ status: 400 });

    expect(await prisma.user.count()).toBe(0);
  });

  it('normalises email case', () => {
    const parsed = registerSchema.parse({
      identifier: 'MiXeD@Example.COM',
      password: 'bright orange kite',
      displayName: 'Case',
      examLevel: 'BECE',
    });
    expect(parsed.identifier).toBe('mixed@example.com');
  });

  it('normalises a Sierra Leone phone number to one canonical form', () => {
    // 076 123456, 076123456 and +232 76 123 456 are one account, not three.
    for (const written of ['076 123456', '076123456', '+232 76 123 456', '23276123456']) {
      const parsed = registerSchema.parse({
        identifier: written,
        password: 'bright orange kite',
        displayName: 'Phone',
        examLevel: 'NPSE',
      });
      expect(parsed.identifier).toBe('+23276123456');
    }
  });

  it('registers an account with a phone number and no email', async () => {
    const { userId } = await registerUser(
      {
        identifier: '077 998877',
        password: 'bright orange kite',
        displayName: 'Musa',
        examLevel: 'NPSE',
      },
      context,
    );

    const user = await prisma.user.findUnique({ where: { id: userId } });
    expect(user?.phone).toBe('+23277998877');
    expect(user?.email).toBeNull();
    expect(user?.examFocus).toBe('NPSE');
  });

  it('signs in with a phone number written differently from how it was registered', async () => {
    await registerUser(
      {
        identifier: '+23278111222',
        password: 'bright orange kite',
        displayName: 'Sia',
        examLevel: 'BECE',
      },
      context,
    );

    await expect(
      authenticate({ identifier: '078 111 222', password: 'bright orange kite' }, context),
    ).resolves.toMatchObject({ userId: expect.any(String) });
  });

  it('writes an audit event without storing the raw address', async () => {
    await registerUser(
      { identifier: 'audit@example.com', password: 'bright orange kite', displayName: 'Audit', examLevel: 'WASSCE' },
      { actorHint: 'abc123hash' },
    );

    const event = await prisma.auditEvent.findFirst({ where: { eventType: 'AUTH_REGISTERED' } });
    expect(event?.actorHint).toBe('abc123hash');
  });
});

describe('authentication', () => {
  beforeEach(async () => {
    await registerUser(
      { identifier: 'student@example.com', password: 'bright orange kite', displayName: 'Student', examLevel: 'WASSCE' },
      context,
    );
  });

  it('accepts correct credentials', async () => {
    const result = await authenticate(
      { identifier: 'student@example.com', password: 'bright orange kite' },
      context,
    );
    expect(result.userId).toBeTruthy();
  });

  it('rejects a wrong password', async () => {
    await expect(
      authenticate({ identifier: 'student@example.com', password: 'wrong passphrase' }, context),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('gives the same message for an unknown account as for a wrong password', async () => {
    // Enumeration defence: the two failures must be indistinguishable.
    const unknown = await authenticate(
      { identifier: 'nobody@example.com', password: 'bright orange kite' },
      context,
    ).catch((error: Error) => error.message);

    const wrongPassword = await authenticate(
      { identifier: 'student@example.com', password: 'definitely wrong' },
      context,
    ).catch((error: Error) => error.message);

    expect(unknown).toBe(wrongPassword);
  });

  it('refuses a deactivated account', async () => {
    await prisma.user.update({
      where: { email: 'student@example.com' },
      data: { isActive: false },
    });

    await expect(
      authenticate({ identifier: 'student@example.com', password: 'bright orange kite' }, context),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('records failed attempts for monitoring', async () => {
    await authenticate({ identifier: 'student@example.com', password: 'wrong' }, context).catch(
      () => undefined,
    );

    const failures = await prisma.auditEvent.count({
      where: { eventType: 'AUTH_LOGIN_FAILED' },
    });
    expect(failures).toBe(1);
  });
});

describe('password reset', () => {
  beforeEach(async () => {
    await registerUser(
      {
        identifier: 'reset@example.com',
        password: 'bright orange kite',
        displayName: 'Reset',
        examLevel: 'WASSCE',
      },
      context,
    );
  });

  it('issues a token for a known address', async () => {
    const result = await requestPasswordReset('reset@example.com', context);
    expect(result?.token).toBeTruthy();
  });

  it('returns null for an unknown address without revealing it', async () => {
    const result = await requestPasswordReset('nobody@example.com', context);
    expect(result).toBeNull();

    // The audit trail still records the attempt.
    const event = await prisma.auditEvent.findFirst({
      where: { eventType: 'AUTH_PASSWORD_RESET_REQUESTED' },
    });
    expect(event).not.toBeNull();
  });

  it('stores only a hash of the token', async () => {
    const result = await requestPasswordReset('reset@example.com', context);
    const stored = await prisma.passwordResetToken.findFirst();
    expect(stored?.tokenHash).not.toBe(result?.token);
    expect(stored?.tokenHash).toHaveLength(64); // sha256 hex
  });

  it('changes the password and invalidates the token', async () => {
    const result = await requestPasswordReset('reset@example.com', context);
    await confirmPasswordReset({ token: result!.token, password: 'new bright kite' }, context);

    await expect(
      authenticate({ identifier: 'reset@example.com', password: 'new bright kite' }, context),
    ).resolves.toMatchObject({ userId: result!.userId });

    await expect(
      authenticate({ identifier: 'reset@example.com', password: 'bright orange kite' }, context),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('refuses to reuse a token', async () => {
    const result = await requestPasswordReset('reset@example.com', context);
    await confirmPasswordReset({ token: result!.token, password: 'new bright kite' }, context);

    await expect(
      confirmPasswordReset({ token: result!.token, password: 'another new kite' }, context),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('refuses an expired token', async () => {
    const result = await requestPasswordReset('reset@example.com', context);
    await prisma.passwordResetToken.updateMany({
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    await expect(
      confirmPasswordReset({ token: result!.token, password: 'new bright kite' }, context),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('refuses a forged token', async () => {
    await expect(
      confirmPasswordReset(
        { token: 'a'.repeat(43), password: 'new bright kite' },
        context,
      ),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('revokes every session when the password changes', async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'reset@example.com' } });
    await prisma.session.create({
      data: {
        tokenHash: 'session-hash-1',
        userId: user.id,
        expiresAt: new Date(Date.now() + 86_400_000),
      },
    });

    const result = await requestPasswordReset('reset@example.com', context);
    await confirmPasswordReset({ token: result!.token, password: 'new bright kite' }, context);

    expect(await prisma.session.count({ where: { userId: user.id } })).toBe(0);
  });

  it('replaces an outstanding token when a new reset is requested', async () => {
    await requestPasswordReset('reset@example.com', context);
    await requestPasswordReset('reset@example.com', context);

    expect(await prisma.passwordResetToken.count({ where: { usedAt: null } })).toBe(1);
  });
});
