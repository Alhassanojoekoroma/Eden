'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { AppError } from '@/lib/http/errors';
import { getCurrentUser } from '@/lib/auth/session';
import { requireTeachingContext } from '@/lib/teaching/authorization';
import {
  addQuestion,
  createClass,
  createMockExam,
  deleteQuestion,
  enrolStudent,
  moveQuestion,
  removeEnrolment,
  rotateAccessCode,
  setAssignment,
  setMockExamStatus,
  updateMockExam,
  updateQuestion,
} from '@/lib/teaching/exams';
import { markAnswer } from '@/lib/teaching/results';
import {
  saveAnswer as saveAttemptAnswer,
  startAttempt,
  submitAttempt,
} from '@/lib/teaching/attempts';
import {
  classSchema,
  enrolmentSchema,
  examDetailsSchema,
  examStatusSchema,
  questionSchema,
  OPTION_KEYS,
} from '@/lib/teaching/schemas';
import type { AuthFormState } from './form-state';

/**
 * Server Actions for Phase 2.
 *
 * Every one of these re-resolves the caller's teaching context from the
 * database before doing anything. The school id arrives in the form body, which
 * is untrusted, so it is only ever used as a lookup key —
 * `requireTeachingContext` turns it into a membership or throws, and the
 * services then scope their queries by the membership's school rather than by
 * the submitted value.
 */

function toFormState(error: unknown): AuthFormState {
  if (error instanceof AppError) {
    return {
      ok: false,
      message: error.message,
      fieldErrors: Object.fromEntries(error.details.map((detail) => [detail.field, detail.message])),
    };
  }
  console.error('Unexpected error in a teaching action', error);
  return { ok: false, message: 'Something went wrong. Please try again.' };
}

function fieldErrors(issues: { path: (string | number)[]; message: string }[]) {
  return Object.fromEntries(issues.map((issue) => [issue.path.join('.'), issue.message]));
}

/**
 * Runs a plain form action and returns a message instead of throwing.
 *
 * The status, assignment and marking forms carry no client state — they are
 * ordinary forms so they work before hydration. An AppError thrown from one
 * would replace the whole page with an error screen, which is a poor way to
 * tell a teacher "add a question first", so the caller redirects back with the
 * message as a notice instead.
 */
async function runOrNotice(run: () => Promise<unknown>): Promise<string | null> {
  try {
    await run();
    return null;
  } catch (error) {
    if (error instanceof AppError) return error.message;
    throw error;
  }
}

function noticeUrl(path: string, notice: string | null): string {
  return notice ? `${path}?notice=${encodeURIComponent(notice)}` : path;
}

function text(formData: FormData, key: string): string | null {
  const value = formData.get(key);
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

/** A datetime-local input gives "2026-05-01T09:00" or nothing. */
function dateOrNull(formData: FormData, key: string): Date | null {
  const raw = text(formData, key);
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function examDetailsFrom(formData: FormData) {
  return examDetailsSchema.safeParse({
    title: formData.get('title'),
    subjectId: formData.get('subjectId'),
    examId: text(formData, 'examId'),
    instructions: text(formData, 'instructions'),
    durationMinutes: formData.get('durationMinutes'),
    opensAt: dateOrNull(formData, 'opensAt'),
    closesAt: dateOrNull(formData, 'closesAt'),
    shuffleQuestions: formData.get('shuffleQuestions') === 'on',
  });
}

// --- Examinations ------------------------------------------------------------

export async function createExamAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  let destination: string;

  try {
    const schoolId = String(formData.get('schoolId') ?? '');
    const context = await requireTeachingContext(schoolId);

    const parsed = examDetailsFrom(formData);
    if (!parsed.success) {
      return {
        ok: false,
        message: 'Please correct the highlighted fields.',
        fieldErrors: fieldErrors(parsed.error.issues),
      };
    }

    const exam = await createMockExam({ context, input: parsed.data });
    destination = `/teach/${context.schoolId}/exams/${exam.id}`;
  } catch (error) {
    return toFormState(error);
  }

  redirect(destination);
}

export async function updateExamAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  try {
    const context = await requireTeachingContext(String(formData.get('schoolId') ?? ''));
    const mockExamId = String(formData.get('mockExamId') ?? '');

    const parsed = examDetailsFrom(formData);
    if (!parsed.success) {
      return {
        ok: false,
        message: 'Please correct the highlighted fields.',
        fieldErrors: fieldErrors(parsed.error.issues),
      };
    }

    await updateMockExam({ context, mockExamId, input: parsed.data });
    revalidatePath(`/teach/${context.schoolId}/exams/${mockExamId}`);
    return { ok: true, done: true, message: 'Saved.' };
  } catch (error) {
    return toFormState(error);
  }
}

export async function setExamStatusAction(formData: FormData): Promise<void> {
  const context = await requireTeachingContext(String(formData.get('schoolId') ?? ''));
  const mockExamId = String(formData.get('mockExamId') ?? '');
  const status = examStatusSchema.parse(formData.get('status'));

  const notice = await runOrNotice(() => setMockExamStatus({ context, mockExamId, status }));

  revalidatePath(`/teach/${context.schoolId}/exams/${mockExamId}`);
  revalidatePath(`/teach/${context.schoolId}`);

  if (notice) redirect(noticeUrl(`/teach/${context.schoolId}/exams/${mockExamId}`, notice));
}

export async function rotateAccessCodeAction(formData: FormData): Promise<void> {
  const context = await requireTeachingContext(String(formData.get('schoolId') ?? ''));
  const mockExamId = String(formData.get('mockExamId') ?? '');

  const notice = await runOrNotice(() => rotateAccessCode({ context, mockExamId }));

  revalidatePath(`/teach/${context.schoolId}/exams/${mockExamId}`);
  if (notice) redirect(noticeUrl(`/teach/${context.schoolId}/exams/${mockExamId}`, notice));
}

// --- Questions ---------------------------------------------------------------

function questionFrom(formData: FormData) {
  const type = formData.get('type') === 'SHORT_ANSWER' ? 'SHORT_ANSWER' : 'OBJECTIVE';

  // Option rows are posted as optionA..optionE; a blank row is simply not an
  // option rather than an empty one.
  const options = OPTION_KEYS.map((key) => ({ key, text: text(formData, `option${key}`) }))
    .filter((option): option is { key: (typeof OPTION_KEYS)[number]; text: string } =>
      option.text !== null,
    );

  return questionSchema.safeParse({
    type,
    prompt: formData.get('prompt'),
    marks: formData.get('marks') || 1,
    options,
    correctOption: text(formData, 'correctOption'),
    topicId: text(formData, 'topicId'),
  });
}

export async function addQuestionAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  try {
    const context = await requireTeachingContext(String(formData.get('schoolId') ?? ''));
    const mockExamId = String(formData.get('mockExamId') ?? '');

    const parsed = questionFrom(formData);
    if (!parsed.success) {
      return {
        ok: false,
        message: 'Please correct the highlighted fields.',
        fieldErrors: fieldErrors(parsed.error.issues),
      };
    }

    await addQuestion({ context, mockExamId, input: parsed.data });
    revalidatePath(`/teach/${context.schoolId}/exams/${mockExamId}`);
    return { ok: true, done: true, message: 'Question added.' };
  } catch (error) {
    return toFormState(error);
  }
}

export async function updateQuestionAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  try {
    const context = await requireTeachingContext(String(formData.get('schoolId') ?? ''));
    const mockExamId = String(formData.get('mockExamId') ?? '');
    const questionId = String(formData.get('questionId') ?? '');

    const parsed = questionFrom(formData);
    if (!parsed.success) {
      return {
        ok: false,
        message: 'Please correct the highlighted fields.',
        fieldErrors: fieldErrors(parsed.error.issues),
      };
    }

    await updateQuestion({ context, mockExamId, questionId, input: parsed.data });
    revalidatePath(`/teach/${context.schoolId}/exams/${mockExamId}`);
    return { ok: true, done: true, message: 'Question saved.' };
  } catch (error) {
    return toFormState(error);
  }
}

export async function deleteQuestionAction(formData: FormData): Promise<void> {
  const context = await requireTeachingContext(String(formData.get('schoolId') ?? ''));
  const mockExamId = String(formData.get('mockExamId') ?? '');

  const notice = await runOrNotice(() =>
    deleteQuestion({
      context,
      mockExamId,
      questionId: String(formData.get('questionId') ?? ''),
    }),
  );

  revalidatePath(`/teach/${context.schoolId}/exams/${mockExamId}`);
  if (notice) redirect(noticeUrl(`/teach/${context.schoolId}/exams/${mockExamId}`, notice));
}

export async function moveQuestionAction(formData: FormData): Promise<void> {
  const context = await requireTeachingContext(String(formData.get('schoolId') ?? ''));
  const mockExamId = String(formData.get('mockExamId') ?? '');

  const notice = await runOrNotice(() =>
    moveQuestion({
      context,
      mockExamId,
      questionId: String(formData.get('questionId') ?? ''),
      direction: formData.get('direction') === 'up' ? 'up' : 'down',
    }),
  );

  revalidatePath(`/teach/${context.schoolId}/exams/${mockExamId}`);
  if (notice) redirect(noticeUrl(`/teach/${context.schoolId}/exams/${mockExamId}`, notice));
}

// --- Classes -----------------------------------------------------------------

export async function createClassAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  try {
    const context = await requireTeachingContext(String(formData.get('schoolId') ?? ''));

    const parsed = classSchema.safeParse({
      name: formData.get('name'),
      year: text(formData, 'year'),
    });
    if (!parsed.success) {
      return {
        ok: false,
        message: 'Please correct the highlighted fields.',
        fieldErrors: fieldErrors(parsed.error.issues),
      };
    }

    await createClass({ context, input: parsed.data });
    revalidatePath(`/teach/${context.schoolId}/classes`);
    return { ok: true, done: true, message: 'Class created.' };
  } catch (error) {
    return toFormState(error);
  }
}

export async function enrolStudentAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  try {
    const context = await requireTeachingContext(String(formData.get('schoolId') ?? ''));
    const classId = String(formData.get('classId') ?? '');

    const parsed = enrolmentSchema.safeParse({ email: formData.get('email') });
    if (!parsed.success) {
      return { ok: false, message: 'Enter a valid email address.', fieldErrors: { email: 'Enter a valid email address.' } };
    }

    const { displayName } = await enrolStudent({ context, classId, email: parsed.data.email });
    revalidatePath(`/teach/${context.schoolId}/classes/${classId}`);
    return { ok: true, done: true, message: `${displayName} was added to the class.` };
  } catch (error) {
    return toFormState(error);
  }
}

export async function removeEnrolmentAction(formData: FormData): Promise<void> {
  const context = await requireTeachingContext(String(formData.get('schoolId') ?? ''));
  const classId = String(formData.get('classId') ?? '');

  const notice = await runOrNotice(() =>
    removeEnrolment({
      context,
      classId,
      enrolmentId: String(formData.get('enrolmentId') ?? ''),
    }),
  );

  revalidatePath(`/teach/${context.schoolId}/classes/${classId}`);
  if (notice) redirect(noticeUrl(`/teach/${context.schoolId}/classes/${classId}`, notice));
}

export async function setAssignmentAction(formData: FormData): Promise<void> {
  const context = await requireTeachingContext(String(formData.get('schoolId') ?? ''));
  const mockExamId = String(formData.get('mockExamId') ?? '');

  const notice = await runOrNotice(() =>
    setAssignment({
      context,
      mockExamId,
      classId: String(formData.get('classId') ?? ''),
      assigned: formData.get('assigned') === 'true',
    }),
  );

  revalidatePath(`/teach/${context.schoolId}/exams/${mockExamId}`);
  if (notice) redirect(noticeUrl(`/teach/${context.schoolId}/exams/${mockExamId}`, notice));
}

// --- Marking -----------------------------------------------------------------

export async function markAnswerAction(formData: FormData): Promise<void> {
  const context = await requireTeachingContext(String(formData.get('schoolId') ?? ''));
  const attemptId = String(formData.get('attemptId') ?? '');

  const notice = await runOrNotice(() =>
    markAnswer({
      context,
      attemptId,
      questionId: String(formData.get('questionId') ?? ''),
      awardedMarks: Number(formData.get('awardedMarks') ?? 0),
    }),
  );

  revalidatePath(`/teach/${context.schoolId}/attempts/${attemptId}`);
  if (notice) redirect(noticeUrl(`/teach/${context.schoolId}/attempts/${attemptId}`, notice));
}

// --- Student side ------------------------------------------------------------

export async function startExamAction(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/exams');

  const mockExamId = String(formData.get('mockExamId') ?? '');
  const { attemptId } = await startAttempt({ user, mockExamId });

  redirect(`/exams/${attemptId}`);
}

/** Progressive-enhancement fallback: save one answer without JavaScript. */
export async function saveAnswerAction(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/exams');

  const attemptId = String(formData.get('attemptId') ?? '');
  const selected = text(formData, 'selectedOption');

  await saveAttemptAnswer({
    user,
    attemptId,
    questionId: String(formData.get('questionId') ?? ''),
    selectedOption: selected,
    answerText: text(formData, 'answerText'),
  });

  revalidatePath(`/exams/${attemptId}`);
}

export async function submitExamAction(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/exams');

  const attemptId = String(formData.get('attemptId') ?? '');
  await submitAttempt({ user, attemptId });

  redirect(`/exams/${attemptId}/result`);
}
