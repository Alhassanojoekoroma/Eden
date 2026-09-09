import { z } from 'zod';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from './password';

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

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  displayName: displayNameSchema,
  examFocus: examFocusSchema,
  classLevel: classLevelSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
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
