import 'server-only';
import { randomInt } from 'node:crypto';
import { Prisma, type MockExamStatus } from '@prisma/client';
import { prisma } from '@/lib/db/prisma';
import { badRequest, conflict, notFound } from '@/lib/http/errors';
import type { TeachingContext } from './authorization';
import type { ExamDetailsInput, QuestionInput } from './schemas';

/**
 * Authoring and running mock examinations, from the teacher's side.
 *
 * Every query is scoped by the school id carried on the caller's
 * `TeachingContext`, which was itself resolved from a SchoolMembership row. An
 * examination id from another school therefore matches nothing — the tenant
 * boundary is a `where` clause on every statement, not a check a caller has to
 * remember to make.
 */

/**
 * Join codes avoid characters that are misread when a teacher writes one on a
 * board: no O/0, I/1, S/5, Z/2. The code is a convenience for finding an
 * examination, never an authorisation on its own.
 */
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRTUVWXY346789';
const CODE_LENGTH = 8;

function generateAccessCode(): string {
  let code = '';
  for (let index = 0; index < CODE_LENGTH; index += 1) {
    code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return code;
}

/** Retries on the unique constraint rather than trusting a single draw. */
async function uniqueAccessCode(): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = generateAccessCode();
    const clash = await prisma.mockExam.findUnique({ where: { accessCode: code }, select: { id: true } });
    if (!clash) return code;
  }
  throw conflict('Could not allocate a join code. Please try again.');
}

/**
 * Legal status moves.
 *
 * ARCHIVED is terminal. Reopening a CLOSED examination is allowed because a
 * teacher whose class lost connectivity needs it; going back to DRAFT from OPEN
 * is not, because the paper would change under students who have already sat it.
 */
const TRANSITIONS: Record<MockExamStatus, MockExamStatus[]> = {
  DRAFT: ['SCHEDULED', 'OPEN'],
  SCHEDULED: ['DRAFT', 'OPEN', 'CLOSED'],
  OPEN: ['CLOSED'],
  CLOSED: ['OPEN', 'ARCHIVED'],
  ARCHIVED: [],
};

export function canTransition(from: MockExamStatus, to: MockExamStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

/**
 * Whether the paper itself may still be edited.
 *
 * Once a student has started, the questions are part of a sitting that is
 * already under way, so changing them would rewrite an examination someone is
 * in the middle of.
 */
export function canEditPaper(exam: { status: MockExamStatus; attemptCount: number }): boolean {
  return exam.attemptCount === 0 && (exam.status === 'DRAFT' || exam.status === 'SCHEDULED');
}

async function assertEditable(mockExamId: string): Promise<void> {
  const exam = await prisma.mockExam.findUnique({
    where: { id: mockExamId },
    select: { status: true, _count: { select: { attempts: true } } },
  });
  if (!exam) throw notFound('That mock examination was not found.');

  if (!canEditPaper({ status: exam.status, attemptCount: exam._count.attempts })) {
    throw conflict(
      'This examination can no longer be edited: it is open, closed, or students have already started it.',
    );
  }
}

// --- Examinations ------------------------------------------------------------

export async function createMockExam(params: {
  context: TeachingContext;
  input: ExamDetailsInput;
}) {
  const { context, input } = params;

  // The subject must exist; the taxonomy is shared with Phase 1 rather than
  // duplicated per school.
  const subject = await prisma.subject.findUnique({
    where: { id: input.subjectId },
    select: { id: true },
  });
  if (!subject) throw badRequest('Choose a subject for this examination.');

  return prisma.mockExam.create({
    data: {
      schoolId: context.schoolId,
      createdById: context.user.id,
      subjectId: input.subjectId,
      examId: input.examId ?? null,
      title: input.title,
      instructions: input.instructions ?? null,
      durationMinutes: input.durationMinutes,
      opensAt: input.opensAt ?? null,
      closesAt: input.closesAt ?? null,
      shuffleQuestions: input.shuffleQuestions,
      accessCode: await uniqueAccessCode(),
      status: 'DRAFT',
    },
    select: { id: true, title: true, accessCode: true },
  });
}

export async function updateMockExam(params: {
  context: TeachingContext;
  mockExamId: string;
  input: ExamDetailsInput;
}) {
  const { context, mockExamId, input } = params;

  // Scoped update: an id from another school updates nothing.
  const owned = await prisma.mockExam.findFirst({
    where: { id: mockExamId, schoolId: context.schoolId },
    select: { id: true, status: true, _count: { select: { attempts: true } } },
  });
  if (!owned) throw notFound('That mock examination was not found.');

  // Timing and instructions stay adjustable after questions are frozen — a
  // teacher may legitimately extend a window mid-sitting — but the paper does
  // not, so the question set is untouched here either way.
  if (owned.status === 'ARCHIVED') {
    throw conflict('An archived examination cannot be changed.');
  }

  return prisma.mockExam.update({
    where: { id: owned.id },
    data: {
      subjectId: input.subjectId,
      examId: input.examId ?? null,
      title: input.title,
      instructions: input.instructions ?? null,
      durationMinutes: input.durationMinutes,
      opensAt: input.opensAt ?? null,
      closesAt: input.closesAt ?? null,
      shuffleQuestions: input.shuffleQuestions,
    },
    select: { id: true, title: true },
  });
}

export async function setMockExamStatus(params: {
  context: TeachingContext;
  mockExamId: string;
  status: MockExamStatus;
}) {
  const { context, mockExamId, status } = params;

  const exam = await prisma.mockExam.findFirst({
    where: { id: mockExamId, schoolId: context.schoolId },
    select: { id: true, status: true, _count: { select: { questions: true } } },
  });
  if (!exam) throw notFound('That mock examination was not found.');

  if (exam.status === status) return { id: exam.id, status };

  if (!canTransition(exam.status, status)) {
    throw conflict(
      `An examination cannot go from ${exam.status.toLowerCase()} to ${status.toLowerCase()}.`,
    );
  }

  // Releasing an empty paper would give students a blank examination.
  if ((status === 'OPEN' || status === 'SCHEDULED') && exam._count.questions === 0) {
    throw badRequest('Add at least one question before releasing this examination.');
  }

  return prisma.mockExam.update({
    where: { id: exam.id },
    data: { status },
    select: { id: true, status: true },
  });
}

export async function rotateAccessCode(params: { context: TeachingContext; mockExamId: string }) {
  const owned = await prisma.mockExam.findFirst({
    where: { id: params.mockExamId, schoolId: params.context.schoolId },
    select: { id: true },
  });
  if (!owned) throw notFound('That mock examination was not found.');

  return prisma.mockExam.update({
    where: { id: owned.id },
    data: { accessCode: await uniqueAccessCode() },
    select: { id: true, accessCode: true },
  });
}

export async function deleteMockExam(params: { context: TeachingContext; mockExamId: string }) {
  const exam = await prisma.mockExam.findFirst({
    where: { id: params.mockExamId, schoolId: params.context.schoolId },
    select: { id: true, _count: { select: { attempts: true } } },
  });
  if (!exam) throw notFound('That mock examination was not found.');

  // Deleting would cascade away the attempts, and a student's sitting is a
  // record the school may need. Archiving is the way to retire one.
  if (exam._count.attempts > 0) {
    throw conflict('Students have sat this examination, so it can be archived but not deleted.');
  }

  await prisma.mockExam.delete({ where: { id: exam.id } });
}

/** One examination with everything the builder screen renders. */
export async function getMockExamForBuilder(params: {
  context: TeachingContext;
  mockExamId: string;
}) {
  const exam = await prisma.mockExam.findFirst({
    where: { id: params.mockExamId, schoolId: params.context.schoolId },
    select: {
      id: true,
      title: true,
      instructions: true,
      status: true,
      durationMinutes: true,
      opensAt: true,
      closesAt: true,
      accessCode: true,
      shuffleQuestions: true,
      subjectId: true,
      examId: true,
      subject: { select: { id: true, name: true } },
      exam: { select: { id: true, name: true } },
      questions: {
        orderBy: { position: 'asc' },
        select: {
          id: true,
          position: true,
          type: true,
          prompt: true,
          options: true,
          correctOption: true,
          marks: true,
          topicId: true,
        },
      },
      assignments: {
        select: {
          id: true,
          class: { select: { id: true, name: true, _count: { select: { enrolments: true } } } },
        },
      },
      _count: { select: { attempts: true } },
    },
  });

  if (!exam) throw notFound('That mock examination was not found.');

  // Offered in the question form so a teacher can tag what each question tests.
  const topics = await prisma.topic.findMany({
    where: { subjectId: exam.subjectId },
    orderBy: { sortOrder: 'asc' },
    select: { id: true, name: true },
  });

  return {
    ...exam,
    topics,
    totalMarks: exam.questions.reduce((sum, question) => sum + question.marks, 0),
    editable: canEditPaper({ status: exam.status, attemptCount: exam._count.attempts }),
  };
}

// --- Questions ---------------------------------------------------------------

function questionData(input: QuestionInput, topicId: string | null) {
  const isObjective = input.type === 'OBJECTIVE';
  return {
    type: input.type,
    prompt: input.prompt,
    marks: input.marks,
    options: isObjective ? (input.options as unknown as Prisma.InputJsonValue) : Prisma.JsonNull,
    correctOption: isObjective ? (input.correctOption ?? null) : null,
    topicId,
  };
}

/**
 * Confirms a chosen topic actually belongs to the examination's own subject.
 *
 * A topic id arrives from a form, so it is untrusted: without this a teacher
 * could attach a Mathematics topic to a Biology paper and quietly corrupt every
 * affected student's diagnosis. An unrecognised id resolves to null rather than
 * failing, matching how generated practice questions are attributed.
 */
async function resolveExamTopic(mockExamId: string, topicId: string | null | undefined) {
  if (!topicId) return null;

  const exam = await prisma.mockExam.findUnique({
    where: { id: mockExamId },
    select: { subjectId: true },
  });
  if (!exam) return null;

  const topic = await prisma.topic.findFirst({
    where: { id: topicId, subjectId: exam.subjectId },
    select: { id: true },
  });

  return topic?.id ?? null;
}

export async function addQuestion(params: {
  context: TeachingContext;
  mockExamId: string;
  input: QuestionInput;
}) {
  const owned = await prisma.mockExam.findFirst({
    where: { id: params.mockExamId, schoolId: params.context.schoolId },
    select: { id: true },
  });
  if (!owned) throw notFound('That mock examination was not found.');
  await assertEditable(owned.id);

  const last = await prisma.mockExamQuestion.findFirst({
    where: { mockExamId: owned.id },
    orderBy: { position: 'desc' },
    select: { position: true },
  });

  return prisma.mockExamQuestion.create({
    data: {
      mockExamId: owned.id,
      position: (last?.position ?? 0) + 1,
      ...questionData(params.input, await resolveExamTopic(owned.id, params.input.topicId)),
    },
    select: { id: true, position: true },
  });
}

export async function updateQuestion(params: {
  context: TeachingContext;
  mockExamId: string;
  questionId: string;
  input: QuestionInput;
}) {
  const question = await resolveQuestion(params);
  await assertEditable(question.mockExamId);

  return prisma.mockExamQuestion.update({
    where: { id: question.id },
    data: questionData(
      params.input,
      await resolveExamTopic(question.mockExamId, params.input.topicId),
    ),
    select: { id: true },
  });
}

export async function deleteQuestion(params: {
  context: TeachingContext;
  mockExamId: string;
  questionId: string;
}) {
  const question = await resolveQuestion(params);
  await assertEditable(question.mockExamId);

  // Renumber inside a transaction so positions stay 1..n with no gap, which is
  // what the unique (mockExamId, position) index and the runner both assume.
  await prisma.$transaction(async (tx) => {
    await tx.mockExamQuestion.delete({ where: { id: question.id } });

    const remaining = await tx.mockExamQuestion.findMany({
      where: { mockExamId: question.mockExamId },
      orderBy: { position: 'asc' },
      select: { id: true },
    });

    // Moved out of the way first: shifting each row down one at a time would
    // collide with the row already holding the target position.
    for (const [index, row] of remaining.entries()) {
      await tx.mockExamQuestion.update({
        where: { id: row.id },
        data: { position: -(index + 1) },
      });
    }
    for (const [index, row] of remaining.entries()) {
      await tx.mockExamQuestion.update({
        where: { id: row.id },
        data: { position: index + 1 },
      });
    }
  });
}

/** Moves a question one place up or down, keeping positions contiguous. */
export async function moveQuestion(params: {
  context: TeachingContext;
  mockExamId: string;
  questionId: string;
  direction: 'up' | 'down';
}) {
  const question = await resolveQuestion(params);
  await assertEditable(question.mockExamId);

  const neighbour = await prisma.mockExamQuestion.findFirst({
    where: {
      mockExamId: question.mockExamId,
      position:
        params.direction === 'up' ? { lt: question.position } : { gt: question.position },
    },
    orderBy: { position: params.direction === 'up' ? 'desc' : 'asc' },
    select: { id: true, position: true },
  });

  if (!neighbour) return;

  await prisma.$transaction([
    prisma.mockExamQuestion.update({ where: { id: question.id }, data: { position: -1 } }),
    prisma.mockExamQuestion.update({
      where: { id: neighbour.id },
      data: { position: question.position },
    }),
    prisma.mockExamQuestion.update({
      where: { id: question.id },
      data: { position: neighbour.position },
    }),
  ]);
}

async function resolveQuestion(params: {
  context: TeachingContext;
  mockExamId: string;
  questionId: string;
}) {
  // The school id is part of the lookup, so a question id belonging to another
  // school is not found rather than refused.
  const question = await prisma.mockExamQuestion.findFirst({
    where: {
      id: params.questionId,
      mockExamId: params.mockExamId,
      mockExam: { schoolId: params.context.schoolId },
    },
    select: { id: true, mockExamId: true, position: true },
  });
  if (!question) throw notFound('That question was not found.');
  return question;
}

// --- Classes and assignment --------------------------------------------------

export async function listClasses(schoolId: string) {
  return prisma.class.findMany({
    where: { schoolId },
    orderBy: [{ year: 'asc' }, { name: 'asc' }],
    select: {
      id: true,
      name: true,
      year: true,
      teacher: { select: { user: { select: { displayName: true } } } },
      _count: { select: { enrolments: true, assignments: true } },
    },
  });
}

export async function createClass(params: {
  context: TeachingContext;
  input: { name: string; year?: number | null };
}) {
  return prisma.class.create({
    data: {
      schoolId: params.context.schoolId,
      name: params.input.name,
      year: params.input.year ?? null,
      teacherId: params.context.membershipId,
    },
    select: { id: true, name: true },
  });
}

export async function getClass(params: { context: TeachingContext; classId: string }) {
  const record = await prisma.class.findFirst({
    where: { id: params.classId, schoolId: params.context.schoolId },
    select: {
      id: true,
      name: true,
      year: true,
      enrolments: {
        orderBy: { enrolledAt: 'asc' },
        select: {
          id: true,
          enrolledAt: true,
          user: { select: { id: true, displayName: true, email: true } },
        },
      },
    },
  });
  if (!record) throw notFound('That class was not found.');
  return record;
}

/**
 * Enrols an existing student account by email.
 *
 * A teacher cannot create an account for a student: the student registers
 * themselves, which keeps consent with the person whose data it is and avoids a
 * school holding a password. An unknown address is reported as such.
 */
export async function enrolStudent(params: {
  context: TeachingContext;
  classId: string;
  email: string;
}) {
  const owned = await prisma.class.findFirst({
    where: { id: params.classId, schoolId: params.context.schoolId },
    select: { id: true },
  });
  if (!owned) throw notFound('That class was not found.');

  const student = await prisma.user.findUnique({
    where: { email: params.email },
    select: { id: true, isActive: true, displayName: true },
  });

  if (!student || !student.isActive) {
    throw badRequest(
      'No active account uses that email address. Ask the student to register first, then add them.',
    );
  }

  try {
    await prisma.classEnrolment.create({
      data: { classId: owned.id, userId: student.id },
    });
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002') {
      throw conflict(`${student.displayName} is already in this class.`);
    }
    throw error;
  }

  return { displayName: student.displayName };
}

export async function removeEnrolment(params: {
  context: TeachingContext;
  classId: string;
  enrolmentId: string;
}) {
  const result = await prisma.classEnrolment.deleteMany({
    where: {
      id: params.enrolmentId,
      classId: params.classId,
      class: { schoolId: params.context.schoolId },
    },
  });
  if (result.count === 0) throw notFound('That student was not found in this class.');
}

export async function setAssignment(params: {
  context: TeachingContext;
  mockExamId: string;
  classId: string;
  assigned: boolean;
}) {
  const exam = await prisma.mockExam.findFirst({
    where: { id: params.mockExamId, schoolId: params.context.schoolId },
    select: { id: true },
  });
  if (!exam) throw notFound('That mock examination was not found.');

  const klass = await prisma.class.findFirst({
    where: { id: params.classId, schoolId: params.context.schoolId },
    select: { id: true },
  });
  if (!klass) throw notFound('That class was not found.');

  if (!params.assigned) {
    await prisma.examAssignment.deleteMany({
      where: { mockExamId: exam.id, classId: klass.id },
    });
    return;
  }

  await prisma.examAssignment.upsert({
    where: { mockExamId_classId: { mockExamId: exam.id, classId: klass.id } },
    create: { mockExamId: exam.id, classId: klass.id },
    update: {},
  });
}
