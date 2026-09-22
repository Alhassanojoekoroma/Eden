import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { SessionUser } from '@/lib/auth/session';
import type { TeachingContext } from '@/lib/teaching/authorization';
import {
  addQuestion,
  createClass,
  createMockExam,
  deleteQuestion,
  enrolStudent,
  moveQuestion,
  setAssignment,
  setMockExamStatus,
  getMockExamForBuilder,
} from '@/lib/teaching/exams';
import {
  closeExpiredAttempts,
  getAttemptForRunner,
  getStudentResult,
  listExamsForStudent,
  saveAnswer,
  startAttempt,
  submitAttempt,
} from '@/lib/teaching/attempts';
import { getExamResults } from '@/lib/teaching/results';
import {
  createUser,
  disconnect,
  prisma,
  resetDatabase,
  seedFixtures,
  type Fixtures,
} from './helpers';

/**
 * Phase 2 end to end, against a real database.
 *
 * The properties under test are the ones a mock examination stands or falls on:
 * a student can only reach a paper their class was actually assigned, the
 * answer key never travels with the paper, the deadline is the server's, and a
 * sitting that is abandoned still gets marked.
 */

let fixtures: Fixtures;
let teacherContext: TeachingContext;
let otherSchoolContext: TeachingContext;
let student: SessionUser;
let otherStudent: SessionUser;
let classId: string;

function sessionUser(user: { id: string; email: string | null; displayName: string }): SessionUser {
  return { ...user, role: 'STUDENT', examFocus: null, classLevel: null, phone: null };
}

async function teachingContextFor(params: {
  schoolName: string;
  code: string;
  email: string;
}): Promise<TeachingContext> {
  const teacher = await createUser(params.email, 'Teacher');
  await prisma.user.update({ where: { id: teacher.id }, data: { role: 'TEACHER' } });

  const school = await prisma.school.create({
    data: { name: params.schoolName, code: params.code },
    select: { id: true, name: true },
  });

  const membership = await prisma.schoolMembership.create({
    data: { schoolId: school.id, userId: teacher.id, role: 'SCHOOL_ADMIN' },
    select: { id: true },
  });

  return {
    user: { ...teacher, role: 'SCHOOL_ADMIN', examFocus: null, classLevel: null, phone: null },
    membershipId: membership.id,
    schoolId: school.id,
    schoolName: school.name,
    role: 'SCHOOL_ADMIN',
  };
}

/** A four-question paper: three auto-marked, one for the teacher to mark. */
async function buildPaper(context: TeachingContext) {
  const exam = await createMockExam({
    context,
    input: {
      title: 'Biology mock',
      subjectId: fixtures.subjectId,
      durationMinutes: 45,
      shuffleQuestions: false,
      examId: null,
      instructions: null,
      opensAt: null,
      closesAt: null,
    },
  });

  for (const [index, correct] of ['A', 'B', 'C'].entries()) {
    await addQuestion({
      context,
      mockExamId: exam.id,
      input: {
        type: 'OBJECTIVE',
        prompt: `Objective question ${index + 1}`,
        marks: 2,
        options: [
          { key: 'A', text: 'First' },
          { key: 'B', text: 'Second' },
          { key: 'C', text: 'Third' },
        ],
        correctOption: correct as 'A' | 'B' | 'C',
      },
    });
  }

  await addQuestion({
    context,
    mockExamId: exam.id,
    input: {
      type: 'SHORT_ANSWER',
      prompt: 'Explain your reasoning.',
      marks: 4,
      options: [],
      correctOption: null,
    },
  });

  return exam;
}

beforeEach(async () => {
  await resetDatabase();
  fixtures = await seedFixtures();

  teacherContext = await teachingContextFor({
    schoolName: 'Freetown Secondary',
    code: 'FTS-01',
    email: 'teacher-a@example.com',
  });
  otherSchoolContext = await teachingContextFor({
    schoolName: 'Bo Secondary',
    code: 'BOS-01',
    email: 'teacher-b@example.com',
  });

  student = sessionUser(await createUser('student@example.com', 'A Student'));
  otherStudent = sessionUser(await createUser('outsider@example.com', 'An Outsider'));

  const created = await createClass({ context: teacherContext, input: { name: 'SSS 3', year: 12 } });
  classId = created.id;
  await enrolStudent({ context: teacherContext, classId, email: 'student@example.com' });
});

afterAll(async () => {
  await disconnect();
});

describe('eligibility', () => {
  it('shows an assigned, released examination to an enrolled student', async () => {
    const exam = await buildPaper(teacherContext);
    await setAssignment({ context: teacherContext, mockExamId: exam.id, classId, assigned: true });
    await setMockExamStatus({ context: teacherContext, mockExamId: exam.id, status: 'OPEN' });

    const list = await listExamsForStudent(student.id);
    expect(list).toHaveLength(1);
    expect(list[0]?.title).toBe('Biology mock');
    expect(list[0]?.available.open).toBe(true);
  });

  it('hides an examination from a student who is not in an assigned class', async () => {
    const exam = await buildPaper(teacherContext);
    await setAssignment({ context: teacherContext, mockExamId: exam.id, classId, assigned: true });
    await setMockExamStatus({ context: teacherContext, mockExamId: exam.id, status: 'OPEN' });

    expect(await listExamsForStudent(otherStudent.id)).toHaveLength(0);
  });

  it('never lists a draft, even to an enrolled student', async () => {
    const exam = await buildPaper(teacherContext);
    await setAssignment({ context: teacherContext, mockExamId: exam.id, classId, assigned: true });

    expect(await listExamsForStudent(student.id)).toHaveLength(0);
  });

  it('refuses to start an examination the student was never assigned', async () => {
    const exam = await buildPaper(teacherContext);
    await setMockExamStatus({ context: teacherContext, mockExamId: exam.id, status: 'OPEN' });

    // Assigned to nobody: supplying the id directly must find nothing.
    await expect(startAttempt({ user: student, mockExamId: exam.id })).rejects.toMatchObject({
      status: 404,
    });
  });

  it('refuses to start an examination that has not been released', async () => {
    const exam = await buildPaper(teacherContext);
    await setAssignment({ context: teacherContext, mockExamId: exam.id, classId, assigned: true });

    await expect(startAttempt({ user: student, mockExamId: exam.id })).rejects.toMatchObject({
      status: 403,
    });
  });

  it('stops listing an examination once the class is unassigned', async () => {
    const exam = await buildPaper(teacherContext);
    await setAssignment({ context: teacherContext, mockExamId: exam.id, classId, assigned: true });
    await setMockExamStatus({ context: teacherContext, mockExamId: exam.id, status: 'OPEN' });
    expect(await listExamsForStudent(student.id)).toHaveLength(1);

    await setAssignment({ context: teacherContext, mockExamId: exam.id, classId, assigned: false });
    expect(await listExamsForStudent(student.id)).toHaveLength(0);
  });
});

describe('sitting an examination', () => {
  async function openExam() {
    const exam = await buildPaper(teacherContext);
    await setAssignment({ context: teacherContext, mockExamId: exam.id, classId, assigned: true });
    await setMockExamStatus({ context: teacherContext, mockExamId: exam.id, status: 'OPEN' });
    return exam;
  }

  it('computes the deadline on the server when the attempt starts', async () => {
    const exam = await openExam();
    const { attemptId } = await startAttempt({ user: student, mockExamId: exam.id });

    const attempt = await prisma.examAttempt.findUniqueOrThrow({
      where: { id: attemptId },
      select: { startedAt: true, dueAt: true, status: true, totalMarks: true },
    });

    expect(attempt.status).toBe('IN_PROGRESS');
    expect(attempt.totalMarks).toBe(10);
    const minutes =
      (attempt.dueAt!.getTime() - attempt.startedAt!.getTime()) / 60_000;
    expect(Math.round(minutes)).toBe(45);
  });

  it('resumes the existing attempt rather than starting a second one', async () => {
    const exam = await openExam();
    const first = await startAttempt({ user: student, mockExamId: exam.id });
    const second = await startAttempt({ user: student, mockExamId: exam.id });

    expect(second.attemptId).toBe(first.attemptId);
    expect(second.resumed).toBe(true);
    expect(await prisma.examAttempt.count({ where: { mockExamId: exam.id } })).toBe(1);
  });

  it('never includes the answer key in the runner payload', async () => {
    const exam = await openExam();
    const { attemptId } = await startAttempt({ user: student, mockExamId: exam.id });

    const runner = await getAttemptForRunner({ user: student, attemptId });

    expect(runner.questions).toHaveLength(4);
    // The serialised payload is what actually reaches the browser.
    expect(JSON.stringify(runner)).not.toContain('correctOption');
  });

  it('does not let one student open another student attempt', async () => {
    const exam = await openExam();
    const { attemptId } = await startAttempt({ user: student, mockExamId: exam.id });

    await expect(
      getAttemptForRunner({ user: otherStudent, attemptId }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('saves and overwrites an answer while the attempt is open', async () => {
    const exam = await openExam();
    const { attemptId } = await startAttempt({ user: student, mockExamId: exam.id });
    const runner = await getAttemptForRunner({ user: student, attemptId });
    const questionId = runner.questions[0]!.id;

    await saveAnswer({ user: student, attemptId, questionId, selectedOption: 'A' });
    await saveAnswer({ user: student, attemptId, questionId, selectedOption: 'C' });

    const answers = await prisma.examAnswer.findMany({ where: { attemptId } });
    expect(answers).toHaveLength(1);
    expect(answers[0]?.selectedOption).toBe('C');
  });

  it('refuses a save once the deadline has passed', async () => {
    const exam = await openExam();
    const { attemptId } = await startAttempt({ user: student, mockExamId: exam.id });
    const runner = await getAttemptForRunner({ user: student, attemptId });

    await prisma.examAttempt.update({
      where: { id: attemptId },
      data: { dueAt: new Date(Date.now() - 1000) },
    });

    await expect(
      saveAnswer({
        user: student,
        attemptId,
        questionId: runner.questions[0]!.id,
        selectedOption: 'A',
      }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('refuses an answer for a question from a different paper', async () => {
    const exam = await openExam();
    const other = await buildPaper(teacherContext);
    const { attemptId } = await startAttempt({ user: student, mockExamId: exam.id });

    const foreign = await prisma.mockExamQuestion.findFirstOrThrow({
      where: { mockExamId: other.id },
      select: { id: true },
    });

    await expect(
      saveAnswer({ user: student, attemptId, questionId: foreign.id, selectedOption: 'A' }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('grades the objective questions on submission and leaves the short answer', async () => {
    const exam = await openExam();
    const { attemptId } = await startAttempt({ user: student, mockExamId: exam.id });

    const questions = await prisma.mockExamQuestion.findMany({
      where: { mockExamId: exam.id },
      orderBy: { position: 'asc' },
      select: { id: true, type: true, correctOption: true },
    });

    // Two of the three objective questions right.
    await saveAnswer({ user: student, attemptId, questionId: questions[0]!.id, selectedOption: 'A' });
    await saveAnswer({ user: student, attemptId, questionId: questions[1]!.id, selectedOption: 'B' });
    await saveAnswer({ user: student, attemptId, questionId: questions[2]!.id, selectedOption: 'A' });
    await saveAnswer({
      user: student,
      attemptId,
      questionId: questions[3]!.id,
      answerText: 'My reasoning.',
    });

    const result = await submitAttempt({ user: student, attemptId });

    expect(result.objectiveScore).toBe(4);
    expect(result.objectiveMarksAvailable).toBe(6);
    expect(result.totalMarks).toBe(10);
    expect(result.awaitingManualMarking).toBe(1);
    expect(result.autoSubmitted).toBe(false);

    const stored = await prisma.examAttempt.findUniqueOrThrow({ where: { id: attemptId } });
    expect(stored.status).toBe('SUBMITTED');
    expect(stored.objectiveScore).toBe(4);
  });

  it('rejects a second submission of the same attempt', async () => {
    const exam = await openExam();
    const { attemptId } = await startAttempt({ user: student, mockExamId: exam.id });
    await submitAttempt({ user: student, attemptId });

    await expect(submitAttempt({ user: student, attemptId })).rejects.toMatchObject({
      status: 409,
    });
  });

  it('refuses to start again after handing in', async () => {
    const exam = await openExam();
    const { attemptId } = await startAttempt({ user: student, mockExamId: exam.id });
    await submitAttempt({ user: student, attemptId });

    await expect(startAttempt({ user: student, mockExamId: exam.id })).rejects.toMatchObject({
      status: 409,
    });
  });

  it('marks an abandoned attempt as auto-submitted once its time is up', async () => {
    const exam = await openExam();
    const { attemptId } = await startAttempt({ user: student, mockExamId: exam.id });

    const questions = await prisma.mockExamQuestion.findMany({
      where: { mockExamId: exam.id },
      orderBy: { position: 'asc' },
      select: { id: true },
    });
    await saveAnswer({ user: student, attemptId, questionId: questions[0]!.id, selectedOption: 'A' });

    // The student closes the tab and the deadline passes.
    await prisma.examAttempt.update({
      where: { id: attemptId },
      data: { dueAt: new Date(Date.now() - 1000) },
    });

    expect(await closeExpiredAttempts(exam.id)).toBe(1);

    const stored = await prisma.examAttempt.findUniqueOrThrow({ where: { id: attemptId } });
    expect(stored.status).toBe('AUTO_SUBMITTED');
    // The work they had done still counts.
    expect(stored.objectiveScore).toBe(2);

    // Running it again is a no-op rather than an error.
    expect(await closeExpiredAttempts(exam.id)).toBe(0);
  });
});

describe('releasing results', () => {
  async function sitAndSubmit() {
    const exam = await buildPaper(teacherContext);
    await setAssignment({ context: teacherContext, mockExamId: exam.id, classId, assigned: true });
    await setMockExamStatus({ context: teacherContext, mockExamId: exam.id, status: 'OPEN' });

    const { attemptId } = await startAttempt({ user: student, mockExamId: exam.id });
    const questions = await prisma.mockExamQuestion.findMany({
      where: { mockExamId: exam.id },
      orderBy: { position: 'asc' },
      select: { id: true },
    });
    await saveAnswer({ user: student, attemptId, questionId: questions[0]!.id, selectedOption: 'A' });
    await submitAttempt({ user: student, attemptId });

    return { exam, attemptId };
  }

  it('withholds marks from the student until the examination is closed', async () => {
    const { attemptId } = await sitAndSubmit();

    const before = await getStudentResult({ user: student, attemptId });
    expect(before.resultsReleased).toBe(false);
    expect(before.objectiveScore).toBeNull();
    // Nor may the per-question breakdown leak while others are still sitting.
    expect(before.questions.every((question) => question.answer === null)).toBe(true);
  });

  it('releases marks once the teacher closes the examination', async () => {
    const { exam, attemptId } = await sitAndSubmit();
    await setMockExamStatus({ context: teacherContext, mockExamId: exam.id, status: 'CLOSED' });

    const after = await getStudentResult({ user: student, attemptId });
    expect(after.resultsReleased).toBe(true);
    expect(after.objectiveScore).toBe(2);
  });

  it('reports every enrolled student, including one who never started', async () => {
    const { exam } = await sitAndSubmit();
    await enrolStudent({ context: teacherContext, classId, email: 'outsider@example.com' });

    const results = await getExamResults({ context: teacherContext, mockExamId: exam.id });

    expect(results.summary.enrolled).toBe(2);
    expect(results.summary.submitted).toBe(1);
    expect(results.summary.notStarted).toBe(1);
    expect(results.students.find((row) => row.displayName === 'An Outsider')?.status).toBe(
      'NOT_STARTED',
    );
  });

  it('reports how many students got each question right', async () => {
    const { exam } = await sitAndSubmit();
    const results = await getExamResults({ context: teacherContext, mockExamId: exam.id });

    const first = results.questions.find((question) => question.position === 1);
    expect(first?.correctRate).toBe(100);

    const second = results.questions.find((question) => question.position === 2);
    expect(second?.correctRate).toBe(0);
  });
});

describe('tenancy', () => {
  it('does not let a teacher open another school examination', async () => {
    const exam = await buildPaper(teacherContext);

    await expect(
      getMockExamForBuilder({ context: otherSchoolContext, mockExamId: exam.id }),
    ).rejects.toMatchObject({ status: 404 });

    await expect(
      getExamResults({ context: otherSchoolContext, mockExamId: exam.id }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('does not let a teacher add a question to another school paper', async () => {
    const exam = await buildPaper(teacherContext);

    await expect(
      addQuestion({
        context: otherSchoolContext,
        mockExamId: exam.id,
        input: {
          type: 'SHORT_ANSWER',
          prompt: 'Injected question',
          marks: 1,
          options: [],
          correctOption: null,
        },
      }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('does not let a teacher assign another school class', async () => {
    const exam = await buildPaper(otherSchoolContext);

    await expect(
      setAssignment({ context: otherSchoolContext, mockExamId: exam.id, classId, assigned: true }),
    ).rejects.toMatchObject({ status: 404 });
  });
});

describe('the paper freezes once it is in use', () => {
  it('refuses a question change after a student has started', async () => {
    const exam = await buildPaper(teacherContext);
    await setAssignment({ context: teacherContext, mockExamId: exam.id, classId, assigned: true });
    await setMockExamStatus({ context: teacherContext, mockExamId: exam.id, status: 'OPEN' });
    await startAttempt({ user: student, mockExamId: exam.id });

    const question = await prisma.mockExamQuestion.findFirstOrThrow({
      where: { mockExamId: exam.id },
      select: { id: true },
    });

    await expect(
      deleteQuestion({ context: teacherContext, mockExamId: exam.id, questionId: question.id }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('refuses to release a paper with no questions', async () => {
    const exam = await createMockExam({
      context: teacherContext,
      input: {
        title: 'Empty paper',
        subjectId: fixtures.subjectId,
        durationMinutes: 30,
        shuffleQuestions: false,
        examId: null,
        instructions: null,
        opensAt: null,
        closesAt: null,
      },
    });

    await expect(
      setMockExamStatus({ context: teacherContext, mockExamId: exam.id, status: 'OPEN' }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('refuses an illegal status move', async () => {
    const exam = await buildPaper(teacherContext);
    await setMockExamStatus({ context: teacherContext, mockExamId: exam.id, status: 'OPEN' });

    // Open back to draft would rewrite a paper students are already sitting.
    await expect(
      setMockExamStatus({ context: teacherContext, mockExamId: exam.id, status: 'DRAFT' }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('keeps question positions contiguous after a deletion', async () => {
    const exam = await buildPaper(teacherContext);
    const questions = await prisma.mockExamQuestion.findMany({
      where: { mockExamId: exam.id },
      orderBy: { position: 'asc' },
      select: { id: true },
    });

    await deleteQuestion({
      context: teacherContext,
      mockExamId: exam.id,
      questionId: questions[1]!.id,
    });

    const remaining = await prisma.mockExamQuestion.findMany({
      where: { mockExamId: exam.id },
      orderBy: { position: 'asc' },
      select: { position: true },
    });

    expect(remaining.map((question) => question.position)).toEqual([1, 2, 3]);
  });

  it('swaps two questions when one is moved', async () => {
    const exam = await buildPaper(teacherContext);
    const before = await prisma.mockExamQuestion.findMany({
      where: { mockExamId: exam.id },
      orderBy: { position: 'asc' },
      select: { id: true, prompt: true },
    });

    await moveQuestion({
      context: teacherContext,
      mockExamId: exam.id,
      questionId: before[1]!.id,
      direction: 'up',
    });

    const after = await prisma.mockExamQuestion.findMany({
      where: { mockExamId: exam.id },
      orderBy: { position: 'asc' },
      select: { prompt: true },
    });

    expect(after[0]?.prompt).toBe(before[1]?.prompt);
    expect(after[1]?.prompt).toBe(before[0]?.prompt);
  });
});

describe('classes', () => {
  it('refuses to enrol an address with no account', async () => {
    await expect(
      enrolStudent({ context: teacherContext, classId, email: 'nobody@example.com' }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('reports a student who is already in the class', async () => {
    await expect(
      enrolStudent({ context: teacherContext, classId, email: 'student@example.com' }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('does not let a teacher enrol into another school class', async () => {
    await expect(
      enrolStudent({ context: otherSchoolContext, classId, email: 'outsider@example.com' }),
    ).rejects.toMatchObject({ status: 404 });
  });
});
