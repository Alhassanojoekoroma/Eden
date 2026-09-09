'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import {
  confirmEmailAction,
  confirmResetAction,
  loginAction,
  logoutAction,
  registerAction,
  requestResetAction,
} from '@/app/actions/auth';
import { EMPTY_FORM_STATE, type AuthFormState } from '@/app/actions/form-state';
import { Alert, Field, inputClass, selectClass } from '@/components/ui';
import { CLASS_LEVEL_OPTIONS } from '@/lib/learning/class-levels';

/**
 * Authentication forms, built on Server Actions.
 *
 * Each form posts to an action rather than an onSubmit handler, so a submission
 * made before hydration is buffered and replayed by React instead of falling
 * back to a native GET — which would put the password in the URL. Validation
 * errors come back as form state from the same schemas the API routes use.
 */

const EXAM_OPTIONS = [
  { value: '', label: 'Not sure yet' },
  { value: 'NPSE', label: 'NPSE' },
  { value: 'BECE', label: 'BECE' },
  { value: 'WASSCE', label: 'WASSCE' },
  { value: 'PRIVATE_WASSCE', label: 'Private WASSCE' },
];

/** Submit button that reports progress using the form's own pending state. */
function SubmitButton({ idle, busy }: { idle: string; busy: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="min-h-[48px] w-full rounded-sm bg-primary px-5 font-semibold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-55"
    >
      {pending ? busy : idle}
    </button>
  );
}

function FormError({ state }: { state: AuthFormState }) {
  if (state.ok || !state.message) return null;
  return (
    <Alert tone="error" title="We could not continue">
      {state.message}
    </Alert>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const [state, formAction] = useActionState(loginAction, EMPTY_FORM_STATE);

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <FormError state={state} />
      {next ? <input type="hidden" name="next" value={next} /> : null}

      <Field
        label="Email address"
        htmlFor="login-email"
        error={state.fieldErrors?.email}
        required
      >
        <input
          id="login-email"
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          required
          aria-invalid={Boolean(state.fieldErrors?.email)}
          aria-describedby={state.fieldErrors?.email ? 'login-email-error' : undefined}
          className={inputClass}
        />
      </Field>

      <Field
        label="Password"
        htmlFor="login-password"
        error={state.fieldErrors?.password}
        required
      >
        <input
          id="login-password"
          type="password"
          name="password"
          autoComplete="current-password"
          required
          aria-invalid={Boolean(state.fieldErrors?.password)}
          className={inputClass}
        />
      </Field>

      <SubmitButton idle="Sign in" busy="Signing in…" />

      <p className="text-center text-caption text-ink-muted">
        <Link href="/forgot-password" className="font-semibold text-primary hover:underline">
          Forgot your password?
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm({ next }: { next?: string }) {
  const [state, formAction] = useActionState(registerAction, EMPTY_FORM_STATE);

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <FormError state={state} />
      {next ? <input type="hidden" name="next" value={next} /> : null}

      <Field
        label="Your name"
        htmlFor="register-name"
        hint="A first name or nickname is fine."
        error={state.fieldErrors?.displayName}
        required
      >
        <input
          id="register-name"
          name="displayName"
          autoComplete="given-name"
          required
          aria-invalid={Boolean(state.fieldErrors?.displayName)}
          className={inputClass}
        />
      </Field>

      <Field
        label="Email address"
        htmlFor="register-email"
        error={state.fieldErrors?.email}
        required
      >
        <input
          id="register-email"
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          required
          aria-invalid={Boolean(state.fieldErrors?.email)}
          className={inputClass}
        />
      </Field>

      <Field
        label="Password"
        htmlFor="register-password"
        hint="At least 10 characters. A short phrase you will remember works well."
        error={state.fieldErrors?.password}
        required
      >
        <input
          id="register-password"
          type="password"
          name="password"
          autoComplete="new-password"
          minLength={10}
          required
          aria-invalid={Boolean(state.fieldErrors?.password)}
          className={inputClass}
        />
      </Field>

      <Field
        label="Which examination are you preparing for?"
        htmlFor="register-exam"
        hint="Optional. You can change this later."
      >
        <select id="register-exam" name="examFocus" defaultValue="" className={selectClass}>
          {EXAM_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </Field>

      <Field
        label="What class are you in?"
        htmlFor="register-class"
        hint="This helps us explain topics and set quiz difficulty at the right level for you."
        error={state.fieldErrors?.classLevel}
      >
        <select id="register-class" name="classLevel" defaultValue="" className={selectClass}>
          {CLASS_LEVEL_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </Field>

      <SubmitButton idle="Create account" busy="Creating your account…" />

      <p className="text-caption leading-relaxed text-ink-subtle">
        We only store your name, email address and what you study here. We do not ask for your
        school, age, address or phone number.
      </p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, formAction] = useActionState(requestResetAction, EMPTY_FORM_STATE);

  if (state.ok && state.done) {
    return (
      <Alert tone="success" title="Check your email">
        If that address has an account, we have started a password reset for it. The link is valid
        for one hour.
      </Alert>
    );
  }

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <FormError state={state} />

      <Field
        label="Email address"
        htmlFor="forgot-email"
        hint="We will send a reset link if this address has an account."
        error={state.fieldErrors?.email}
        required
      >
        <input
          id="forgot-email"
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          required
          aria-invalid={Boolean(state.fieldErrors?.email)}
          className={inputClass}
        />
      </Field>

      <SubmitButton idle="Send reset link" busy="Sending…" />
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction] = useActionState(confirmResetAction, EMPTY_FORM_STATE);

  if (!token) {
    return (
      <Alert tone="error" title="This reset link is not complete">
        Open the link from your email again, or request a new one.
      </Alert>
    );
  }

  if (state.ok && state.done) {
    return (
      <div className="space-y-4">
        <Alert tone="success" title="Password changed">
          You have been signed out everywhere. Sign in with your new password.
        </Alert>
        <Link
          href="/login"
          className="block min-h-[48px] rounded-sm bg-primary px-5 py-3 text-center font-semibold text-white transition hover:bg-primary-hover"
        >
          Go to sign in
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <FormError state={state} />
      <input type="hidden" name="token" value={token} />

      <Field
        label="New password"
        htmlFor="reset-password"
        hint="At least 10 characters."
        error={state.fieldErrors?.password}
        required
      >
        <input
          id="reset-password"
          type="password"
          name="password"
          autoComplete="new-password"
          minLength={10}
          required
          aria-invalid={Boolean(state.fieldErrors?.password)}
          className={inputClass}
        />
      </Field>

      <SubmitButton idle="Change password" busy="Saving…" />
    </form>
  );
}

/** Sign out. A form so it works before hydration and is never a GET. */
export function SignOutButton() {
  return (
    <form action={logoutAction}>
      <SignOutSubmit />
    </form>
  );
}

function SignOutSubmit() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="min-h-[44px] rounded-sm border border-line-strong bg-surface-raised px-4 font-semibold text-ink transition hover:bg-surface disabled:opacity-55"
    >
      {pending ? 'Signing out…' : 'Sign out'}
    </button>
  );
}

/**
 * Confirms an email address from a link.
 *
 * The token is submitted rather than consumed on page load, so a prefetch or a
 * link scanner cannot burn it before the student arrives.
 */
export function VerifyEmailForm({ token }: { token: string }) {
  const [state, formAction] = useActionState(confirmEmailAction, EMPTY_FORM_STATE);

  if (!token) {
    return (
      <Alert tone="error" title="This link is not complete">
        Open the link from your email again, or ask for a new one from your settings.
      </Alert>
    );
  }

  if (state.ok && state.done) {
    return (
      <div className="space-y-4">
        <Alert tone="success" title="Email confirmed">
          Thank you — your address is confirmed.
        </Alert>
        <Link
          href="/dashboard"
          className="block min-h-[48px] rounded-sm bg-primary px-5 py-3 text-center font-semibold text-white transition hover:bg-primary-hover"
        >
          Go to your dashboard
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <FormError state={state} />
      <input type="hidden" name="token" value={token} />
      <SubmitButton idle="Confirm my email address" busy="Confirming…" />
    </form>
  );
}
