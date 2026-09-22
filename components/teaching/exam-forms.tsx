'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import {
  addQuestionAction,
  createClassAction,
  createExamAction,
  enrolStudentAction,
  updateExamAction,
  updateQuestionAction,
} from '@/app/actions/teaching';
import { EMPTY_FORM_STATE, type AuthFormState } from '@/app/actions/form-state';
import { Alert, Field, inputClass, selectClass } from '@/components/ui';

/**
 * Teacher-facing forms.
 *
 * All of them post to Server Actions, so they submit before hydration and the
 * same zod schemas validate whichever path the request arrives by. Field errors
 * come back keyed by field name, which is why the inputs are named to match the
 * schema rather than to read nicely in the markup.
 */

const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E'] as const;

function SubmitButton({ idle, busy }: { idle: string; busy: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="min-h-[44px] rounded-sm bg-primary px-5 font-semibold text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-55"
    >
      {pending ? busy : idle}
    </button>
  );
}

function FormMessage({ state }: { state: AuthFormState }) {
  if (!state.message) return null;
  return (
    <Alert tone={state.ok ? 'success' : 'error'} title={state.ok ? undefined : 'Could not save'}>
      {state.message}
    </Alert>
  );
}

/** `datetime-local` wants "YYYY-MM-DDTHH:mm" in local time. */
function toLocalInput(value: Date | string | null | undefined): string {
  if (!value) return '';
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export interface ExamFormDefaults {
  id?: string;
  title?: string;
  subjectId?: string;
  examId?: string | null;
  instructions?: string | null;
  durationMinutes?: number;
  opensAt?: Date | string | null;
  closesAt?: Date | string | null;
  shuffleQuestions?: boolean;
}

export function ExamDetailsForm({
  schoolId,
  subjects,
  exams,
  defaults,
  mode,
}: {
  schoolId: string;
  subjects: Array<{ id: string; name: string }>;
  exams: Array<{ id: string; name: string }>;
  defaults?: ExamFormDefaults;
  mode: 'create' | 'edit';
}) {
  const [state, formAction] = useActionState(
    mode === 'create' ? createExamAction : updateExamAction,
    EMPTY_FORM_STATE,
  );

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="schoolId" value={schoolId} />
      {defaults?.id ? <input type="hidden" name="mockExamId" value={defaults.id} /> : null}

      <Field label="Title" htmlFor="exam-title" error={state.fieldErrors?.title} required>
        <input
          id="exam-title"
          name="title"
          required
          maxLength={160}
          defaultValue={defaults?.title ?? ''}
          placeholder="End of term biology mock"
          className={inputClass}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Subject" htmlFor="exam-subject" error={state.fieldErrors?.subjectId} required>
          <select
            id="exam-subject"
            name="subjectId"
            required
            defaultValue={defaults?.subjectId ?? ''}
            className={selectClass}
          >
            <option value="">Choose a subject</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>
        </Field>

        <Field
          label="Examination it prepares for"
          htmlFor="exam-exam"
          hint="Optional — links this mock to a national examination."
          error={state.fieldErrors?.examId}
        >
          <select
            id="exam-exam"
            name="examId"
            defaultValue={defaults?.examId ?? ''}
            className={selectClass}
          >
            <option value="">Not linked</option>
            {exams.map((exam) => (
              <option key={exam.id} value={exam.id}>
                {exam.name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field
        label="Instructions for students"
        htmlFor="exam-instructions"
        hint="Shown on the cover page before the countdown starts."
        error={state.fieldErrors?.instructions}
      >
        <textarea
          id="exam-instructions"
          name="instructions"
          rows={3}
          maxLength={4000}
          defaultValue={defaults?.instructions ?? ''}
          className={inputClass}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field
          label="Duration (minutes)"
          htmlFor="exam-duration"
          error={state.fieldErrors?.durationMinutes}
          required
        >
          <input
            id="exam-duration"
            name="durationMinutes"
            type="number"
            min={5}
            max={360}
            required
            defaultValue={defaults?.durationMinutes ?? 60}
            className={inputClass}
          />
        </Field>

        <Field label="Opens at" htmlFor="exam-opens" error={state.fieldErrors?.opensAt}>
          <input
            id="exam-opens"
            name="opensAt"
            type="datetime-local"
            defaultValue={toLocalInput(defaults?.opensAt)}
            className={inputClass}
          />
        </Field>

        <Field label="Closes at" htmlFor="exam-closes" error={state.fieldErrors?.closesAt}>
          <input
            id="exam-closes"
            name="closesAt"
            type="datetime-local"
            defaultValue={toLocalInput(defaults?.closesAt)}
            className={inputClass}
          />
        </Field>
      </div>

      <label className="flex items-start gap-2.5 text-caption text-ink">
        <input
          type="checkbox"
          name="shuffleQuestions"
          defaultChecked={defaults?.shuffleQuestions ?? false}
          className="mt-0.5 h-4 w-4"
        />
        <span>
          Shuffle the question order for each student.
          <span className="block text-ink-subtle">
            Each student keeps their own order if they reload.
          </span>
        </span>
      </label>

      <SubmitButton
        idle={mode === 'create' ? 'Create examination' : 'Save details'}
        busy="Saving…"
      />
    </form>
  );
}

export interface QuestionDefaults {
  id: string;
  type: 'OBJECTIVE' | 'SHORT_ANSWER';
  prompt: string;
  marks: number;
  options: Array<{ key: string; text: string }>;
  correctOption: string | null;
  topicId: string | null;
}

export function QuestionForm({
  schoolId,
  mockExamId,
  defaults,
  topics = [],
}: {
  schoolId: string;
  mockExamId: string;
  defaults?: QuestionDefaults;
  /** Topics belonging to this paper's subject. */
  topics?: Array<{ id: string; name: string }>;
}) {
  const [state, formAction] = useActionState(
    defaults ? updateQuestionAction : addQuestionAction,
    EMPTY_FORM_STATE,
  );
  const [type, setType] = useState<'OBJECTIVE' | 'SHORT_ANSWER'>(defaults?.type ?? 'OBJECTIVE');
  const formRef = useRef<HTMLFormElement>(null);

  const optionText = (key: string) =>
    defaults?.options.find((option) => option.key === key)?.text ?? '';

  // Clear the "add" form once the question is in, so the next one starts blank
  // rather than with the previous question's text still in the box. The edit
  // form keeps its values, because those are the question's current content.
  useEffect(() => {
    if (!defaults && state.ok && state.done) formRef.current?.reset();
  }, [state, defaults]);

  return (
    <form ref={formRef} action={formAction} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="schoolId" value={schoolId} />
      <input type="hidden" name="mockExamId" value={mockExamId} />
      {defaults ? <input type="hidden" name="questionId" value={defaults.id} /> : null}

      <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
        <Field label="Question type" htmlFor="q-type" error={state.fieldErrors?.type}>
          <select
            id="q-type"
            name="type"
            value={type}
            onChange={(event) => setType(event.target.value as 'OBJECTIVE' | 'SHORT_ANSWER')}
            className={selectClass}
          >
            <option value="OBJECTIVE">Objective — marked automatically</option>
            <option value="SHORT_ANSWER">Short answer — you mark it</option>
          </select>
        </Field>

        <Field label="Marks" htmlFor="q-marks" error={state.fieldErrors?.marks}>
          <input
            id="q-marks"
            name="marks"
            type="number"
            min={1}
            max={50}
            defaultValue={defaults?.marks ?? 1}
            className={`${inputClass} sm:w-24`}
          />
        </Field>
      </div>

      {topics.length > 0 ? (
        <Field
          label="Topic"
          htmlFor="q-topic"
          hint="Optional. Tagging the topic lets this question count towards what a student is told to revise."
          error={state.fieldErrors?.topicId}
        >
          <select
            id="q-topic"
            name="topicId"
            defaultValue={defaults?.topicId ?? ''}
            className={selectClass}
          >
            <option value="">Not tagged</option>
            {topics.map((topic) => (
              <option key={topic.id} value={topic.id}>
                {topic.name}
              </option>
            ))}
          </select>
        </Field>
      ) : null}

      <Field label="Question" htmlFor="q-prompt" error={state.fieldErrors?.prompt} required>
        <textarea
          id="q-prompt"
          name="prompt"
          rows={3}
          required
          maxLength={2000}
          defaultValue={defaults?.prompt ?? ''}
          className={inputClass}
        />
      </Field>

      {type === 'OBJECTIVE' ? (
        <fieldset className="rounded-md border border-line-soft p-4">
          <legend className="px-1 text-caption font-semibold text-ink">Options</legend>

          {state.fieldErrors?.options ? (
            <p className="mb-2 text-caption font-medium text-danger">{state.fieldErrors.options}</p>
          ) : null}

          <div className="space-y-2">
            {OPTION_KEYS.map((key) => (
              <div key={key} className="flex items-center gap-2">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line-strong text-caption font-bold text-ink-muted">
                  {key}
                </span>
                <label htmlFor={`q-option-${key}`} className="sr-only">
                  Option {key}
                </label>
                <input
                  id={`q-option-${key}`}
                  name={`option${key}`}
                  maxLength={400}
                  defaultValue={optionText(key)}
                  placeholder={key <= 'B' ? 'Required' : 'Leave blank if unused'}
                  className={inputClass}
                />
              </div>
            ))}
          </div>

          <div className="mt-4 max-w-[12rem]">
            <Field
              label="Correct option"
              htmlFor="q-correct"
              error={state.fieldErrors?.correctOption}
              required
            >
              <select
                id="q-correct"
                name="correctOption"
                defaultValue={defaults?.correctOption ?? ''}
                className={selectClass}
              >
                <option value="">Choose</option>
                {OPTION_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {key}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </fieldset>
      ) : (
        <Alert tone="info" title="You will mark this one">
          Short answers are not marked automatically. They appear on each student&rsquo;s script for
          you to award marks after the examination.
        </Alert>
      )}

      <SubmitButton idle={defaults ? 'Save question' : 'Add question'} busy="Saving…" />
    </form>
  );
}

export function CreateClassForm({ schoolId }: { schoolId: string }) {
  const [state, formAction] = useActionState(createClassAction, EMPTY_FORM_STATE);

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="schoolId" value={schoolId} />

      <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
        <Field label="Class name" htmlFor="class-name" error={state.fieldErrors?.name} required>
          <input
            id="class-name"
            name="name"
            required
            maxLength={120}
            placeholder="JSS 3 Blue"
            className={inputClass}
          />
        </Field>

        <Field label="Year group" htmlFor="class-year" error={state.fieldErrors?.year}>
          <input id="class-year" name="year" type="number" min={1} max={13} className={inputClass} />
        </Field>
      </div>

      <SubmitButton idle="Create class" busy="Creating…" />
    </form>
  );
}

export function EnrolStudentForm({
  schoolId,
  classId,
}: {
  schoolId: string;
  classId: string;
}) {
  const [state, formAction] = useActionState(enrolStudentAction, EMPTY_FORM_STATE);

  return (
    <form action={formAction} className="space-y-3" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="schoolId" value={schoolId} />
      <input type="hidden" name="classId" value={classId} />

      <Field
        label="Student email address"
        htmlFor="enrol-email"
        hint="The student registers their own account first; you add them by the address they used."
        error={state.fieldErrors?.email}
        required
      >
        <input
          id="enrol-email"
          name="email"
          type="email"
          required
          inputMode="email"
          className={inputClass}
        />
      </Field>

      <SubmitButton idle="Add to class" busy="Adding…" />
    </form>
  );
}
