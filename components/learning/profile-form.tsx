'use client';

import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { updateProfileAction } from '@/app/actions/auth';
import { EMPTY_FORM_STATE } from '@/app/actions/form-state';
import { Alert, Field, inputClass, selectClass } from '@/components/ui';
import { CLASS_LEVEL_OPTIONS } from '@/lib/learning/class-levels';

const EXAM_OPTIONS = [
  { value: '', label: 'Not sure yet' },
  { value: 'NPSE', label: 'NPSE' },
  { value: 'BECE', label: 'BECE' },
  { value: 'WASSCE', label: 'WASSCE' },
  { value: 'PRIVATE_WASSCE', label: 'Private WASSCE' },
];

/** Profile editing. Only the fields the server actually accepts are offered. */
export function ProfileForm({
  displayName,
  examFocus,
  classLevel,
  email,
}: {
  displayName: string;
  examFocus: string | null;
  classLevel: string | null;
  email: string;
}) {
  const [state, formAction] = useActionState(updateProfileAction, EMPTY_FORM_STATE);

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.message ? (
        <Alert tone={state.ok ? 'success' : 'error'}>{state.message}</Alert>
      ) : null}

      <Field
        label="Your name"
        htmlFor="profile-name"
        error={state.fieldErrors?.displayName}
        required
      >
        <input
          id="profile-name"
          name="displayName"
          defaultValue={displayName}
          required
          aria-invalid={Boolean(state.fieldErrors?.displayName)}
          className={inputClass}
        />
      </Field>

      <Field
        label="Email address"
        htmlFor="profile-email"
        hint="Contact us if you need to change the email on your account."
      >
        <input id="profile-email" value={email} readOnly disabled className={inputClass} />
      </Field>

      <Field label="Examination you are preparing for" htmlFor="profile-exam">
        <select
          id="profile-exam"
          name="examFocus"
          defaultValue={examFocus ?? ''}
          className={selectClass}
        >
          {EXAM_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </Field>

      <Field
        label="What class are you in?"
        htmlFor="profile-class"
        hint="Used to pitch explanations and set the default quiz difficulty."
      >
        <select
          id="profile-class"
          name="classLevel"
          defaultValue={classLevel ?? ''}
          className={selectClass}
        >
          {CLASS_LEVEL_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </Field>

      <SaveButton />
    </form>
  );
}

function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="min-h-[44px] rounded-sm bg-primary px-5 font-semibold text-white transition hover:bg-primary-hover disabled:opacity-55"
    >
      {pending ? 'Saving…' : 'Save changes'}
    </button>
  );
}
