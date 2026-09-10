/**
 * Password length policy.
 *
 * Split out of `password.ts` deliberately: that module imports `server-only`,
 * because it holds the hashing routine, and anything importing it is barred from a
 * client bundle. The signup form needs these two numbers to give a hint as the
 * field is left, and the right answer is to move the constants rather than to
 * relax the boundary that keeps scrypt off the client.
 *
 * The server remains the authority — these values only shape the hint.
 */
export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 200;
