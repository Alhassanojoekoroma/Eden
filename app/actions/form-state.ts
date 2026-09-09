/**
 * Shared form-state shape for the Server Actions.
 *
 * This lives outside the `'use server'` module because such a file may only
 * export async functions — a runtime constant there is a build error.
 */
export interface AuthFormState {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string>;
  /** Set by flows that finish on the same page rather than redirecting. */
  done?: boolean;
}

export const EMPTY_FORM_STATE: AuthFormState = { ok: true };
