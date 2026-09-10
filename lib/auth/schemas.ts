import { z } from 'zod';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from './password-policy';

/**
 * Authentication input schemas. Shared by the API routes (server-side
 * enforcement) and the forms (client-side hints). The server always re-validates
 * — client-side validation is never the gate.
 *
 * Note there is no `role` field anywhere: role is server-assigned
 * (FR-AUTH-05 / Threat Model section 4).
 */

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(5, 'Enter your email address.')
  .max(254, 'That email address is too long.')
  .email('Enter a valid email address.');

/**
 * One field that accepts an email address or a Sierra Leone phone number.
 *
 * Asking a student to know which kind of account they have is a question the form
 * can answer for itself: an entry containing "@" is an email, anything else is
 * treated as a phone number. Phone numbers are normalised to +232XXXXXXXX so that
 * 076 123456, 076123456 and +232 76 123 456 are the same account rather than three.
 */
export type Identifier =
  | { kind: 'email'; email: string }
  | { kind: 'phone'; phone: string };

const SL_PHONE = /^(?:\+?232)?0?(\d{8})$/;

export function parseIdentifier(raw: string): Identifier | null {
  const value = raw.trim();
  if (value.length === 0) return null;

  if (value.includes('@')) {
    const parsed = emailSchema.safeParse(value);
    return parsed.success ? { kind: 'email', email: parsed.data } : null;
  }

  const digits = value.replace(/[\s()-]/g, '');
  const match = SL_PHONE.exec(digits);
  if (!match) return null;

  return { kind: 'phone', phone: `+232${match[1]}` };
}

/**
 * Normalises as well as validates, so everything downstream — the account lookup
 * and the per-account rate-limit bucket — sees one canonical string. Without this,
 * `Aminata@Example.COM` and `aminata@example.com` would be one account but two
 * rate-limit buckets, which quietly doubles the attempts an attacker gets.
 */
export const identifierSchema = z
  .string()
  .trim()
  .min(1, 'Enter your phone number or email address.')
  .max(254)
  .refine((value) => parseIdentifier(value) !== null, {
    message: 'Enter a valid phone number or email address.',
  })
  .transform((value) => {
    const parsed = parseIdentifier(value);
    if (!parsed) return value;
    return parsed.kind === 'email' ? parsed.email : parsed.phone;
  });

/** The examination a student is preparing for. Required at signup (WP1). */
export const examLevelSchema = z.enum(['NPSE', 'BECE', 'WASSCE'], {
  errorMap: () => ({ message: 'Choose the examination you are preparing for.' }),
});

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`)
  .max(PASSWORD_MAX_LENGTH, `Use fewer than ${PASSWORD_MAX_LENGTH} characters.`);

export const displayNameSchema = z
  .string()
  .trim()
  .min(2, 'Enter the name you would like us to use.')
  .max(60, 'Please use a shorter name.')
  // Data minimisation: a first name or nickname is enough.
  .regex(/^[\p{L}\p{M}][\p{L}\p{M}\s'’.-]*$/u, 'Use letters, spaces, hyphens or apostrophes only.');

export const examFocusSchema = z
  .enum(['NPSE', 'BECE', 'WASSCE', 'PRIVATE_WASSCE'])
  .optional()
  .nullable();

export const classLevelSchema = z
  .enum(['JSS1', 'JSS2', 'JSS3', 'SS1', 'SS2', 'SS3'])
  .optional()
  .nullable();

/**
 * Signup, stripped to four inputs (WP1).
 *
 * Name, one contact field, a password, and the examination. The class/year
 * question was removed from this flow — the examination is the only
 * personalisation input signup needs, and every extra field costs completions.
 * `classLevel` remains editable in Settings, where it still pitches AI
 * explanations and the default quiz difficulty.
 */
export const registerSchema = z.object({
  identifier: identifierSchema,
  password: passwordSchema,
  displayName: displayNameSchema,
  examLevel: examLevelSchema,
});

export const loginSchema = z.object({
  identifier: identifierSchema,
  password: z.string().min(1, 'Enter your password.').max(PASSWORD_MAX_LENGTH),
});

export const passwordResetRequestSchema = z.object({
  email: emailSchema,
});

export const passwordResetConfirmSchema = z.object({
  token: z.string().min(20, 'This reset link is not valid.').max(200),
  password: passwordSchema,
});

export const profileUpdateSchema = z.object({
  displayName: displayNameSchema,
  examFocus: examFocusSchema,
  classLevel: classLevelSchema,
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type PasswordResetRequestInput = z.infer<typeof passwordResetRequestSchema>;
export type PasswordResetConfirmInput = z.infer<typeof passwordResetConfirmSchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
