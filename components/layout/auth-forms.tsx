'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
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
import { Alert, Field, inputClass } from '@/components/ui';
import { cn } from '@/lib/ui/cn';
import { displayNameSchema, identifierSchema } from '@/lib/auth/schemas';

/**
 * The one choice signup asks for. Three large targets, each saying in plain words
 * who sits the examination, because a ten-year-old and their guardian should not
 * have to decode an acronym to get started.
 */
const EXAM_LEVEL_CARDS = [
  {
    value: 'NPSE',
    label: 'NPSE',
    description: 'National Primary School Examination — taken at the end of primary school.',
  },
  {
    value: 'BECE',
    label: 'BECE',
    description: 'Basic Education Certificate Examination — taken at the end of JSS.',
  },
  {
    value: 'WASSCE',
    label: 'WASSCE',
    description: 'West African Senior School Certificate Examination — taken at the end of SSS.',
  },
];

/**
 * Authentication forms, built on Server Actions.
 *
 * Each form posts to an action rather than an onSubmit handler, so a submission
 * made before hydration is buffered and replayed by React instead of falling
 * back to a native GET — which would put the password in the URL. Validation
 * errors come back as form state from the same schemas the API routes use.
 */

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
        label="Phone number or email"
        htmlFor="login-identifier"
        error={state.fieldErrors?.identifier}
        required
      >
        <input
          id="login-identifier"
          name="identifier"
          autoComplete="username"
          required
          aria-invalid={Boolean(state.fieldErrors?.identifier)}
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

  // Validate as each field is left, not all at once on submit. A wall of red at
  // the end is how a form loses someone who was almost finished.
  const [touched, setTouched] = useState<Record<string, string | null>>({});
  const [examLevel, setExamLevel] = useState('');

  const check = (field: string, value: string): string | null => {
    if (field === 'displayName') {
      return displayNameSchema.safeParse(value).success
        ? null
        : 'Enter the name you would like us to use.';
    }
    if (field === 'identifier') {
      return identifierSchema.safeParse(value).success
        ? null
        : 'Enter a valid phone number or email address.';
    }
    if (field === 'password') {
      return value.length >= 10 ? null : 'Use at least 10 characters.';
    }
    return null;
  };

  const onBlur = (field: string) => (event: React.FocusEvent<HTMLInputElement>) => {
    setTouched((prev) => ({ ...prev, [field]: check(field, event.target.value) }));
  };

  // A server error for a field wins over the local hint: it is the authority.
  const errorFor = (field: string) => state.fieldErrors?.[field] ?? touched[field] ?? undefined;

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <FormError state={state} />
      {next ? <input type="hidden" name="next" value={next} /> : null}

      <Field
        label="Your name"
        htmlFor="register-name"
        hint="A first name or nickname is fine."
        error={errorFor('displayName')}
        required
      >
        <input
          id="register-name"
          name="displayName"
          autoComplete="given-name"
          required
          onBlur={onBlur('displayName')}
          aria-invalid={Boolean(errorFor('displayName'))}
          className={inputClass}
        />
      </Field>

      <Field
        label="Phone number or email"
        htmlFor="register-identifier"
        hint="Either one works. You will use it to sign in."
        error={errorFor('identifier')}
        required
      >
        <input
          id="register-identifier"
          name="identifier"
          autoComplete="username"
          required
          onBlur={onBlur('identifier')}
          aria-invalid={Boolean(errorFor('identifier'))}
          className={inputClass}
        />
      </Field>

      <Field
        label="Password"
        htmlFor="register-password"
        hint="At least 10 characters. A short phrase you will remember works well."
        error={errorFor('password')}
        required
      >
        <input
          id="register-password"
          type="password"
          name="password"
          autoComplete="new-password"
          minLength={10}
          required
          onBlur={onBlur('password')}
          aria-invalid={Boolean(errorFor('password'))}
          className={inputClass}
        />
      </Field>

      <fieldset>
        <legend className="mb-1 block text-caption font-semibold text-ink">
          Which examination are you preparing for?
          <span className="ml-1 font-normal text-danger">*</span>
        </legend>
        <p className="mb-2 text-caption text-ink-subtle">
          This sets up everything else, and you can change it later.
        </p>

        {/* Radios rather than a select: three large targets on a phone, and it
            still works before JavaScript has loaded. */}
        <div className="space-y-2">
          {EXAM_LEVEL_CARDS.map((option) => (
            <label
              key={option.value}
              className={cn(
                'flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors',
                examLevel === option.value
                  ? 'border-primary bg-info-bg'
                  : 'border-line-soft bg-surface-raised hover:border-primary/40',
              )}
            >
              <input
                type="radio"
                name="examLevel"
                value={option.value}
                checked={examLevel === option.value}
                onChange={(event) => setExamLevel(event.target.value)}
                required
                className="mt-1 h-5 w-5 shrink-0 accent-[color:var(--colour-primary,#3d2fd6)]"
              />
              <span className="min-w-0">
                <span className="block font-semibold text-ink">{option.label}</span>
                <span className="mt-0.5 block text-caption leading-relaxed text-ink-muted">
                  {option.description}
                </span>
              </span>
            </label>
          ))}
        </div>

        {state.fieldErrors?.examLevel ? (
          <p className="mt-2 text-caption font-medium text-danger">
            {state.fieldErrors.examLevel}
          </p>
        ) : null}
      </fieldset>

      <SubmitButton idle="Create account" busy="Creating your account…" />

      <p className="text-caption leading-relaxed text-ink-subtle">
        We only store your name, how to reach you, and which examination you are taking. We do not
        ask for your school, age, address or location.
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
