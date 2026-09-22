import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { getTopicDiagnosis, submitAttempt } from '@/lib/learning/service';
import { createUser, disconnect, prisma, resetDatabase, seedFixtures, type Fixtures } from './helpers';

/**
 * Topic-level diagnosis against a real database.
 *
 * The unit tests cover the rules; these cover the join that feeds them — that a
 * per-question topic actually survives generation, submission and marking, and
 * that a question left unattributed is excluded rather than mis-attributed.
 */

let fixtures: Fixtures;
let student: { id: string };
let secondTopicId: string;

/** A practice set whose questions are individually tagged with a topic. */
async function createTaggedSet(params: {
  userId: string;
  questions: Array<{ topicId: string | null; correctOption: string }>;
}) {
  return prisma.practiceSet.create({
    data: {
      userId: params.userId,
      subjectId: fixtures.subjectId,
      title: 'Mixed set',
      difficulty: 'INTERMEDIATE',
      status: 'READY',
      sourceType: 'AI',
      questions: {
        create: params.questions.map((question, index) => ({
          position: index + 1,
          topicId: question.topicId,
          prompt: `Question ${index + 1}`,
          options: [
            { key: 'A', text: 'First' },
            { key: 'B', text: 'Second' },
          ],
          correctOption: question.correctOption,
          explanation: 'Because.',
          difficulty: 'INTERMEDIATE',
        })),
      },
    },
    select: {
      id: true,
      questions: { orderBy: { position: 'asc' }, select: { id: true, correctOption: true } },
    },
  });
}

beforeEach(async () => {
  await resetDatabase();
  fixtures = await seedFixtures();
  student = await createUser('student@example.com', 'A Student');

  const second = await prisma.topic.create({
    data: { subjectId: fixtures.subjectId, slug: 'second-topic', name: 'Second Topic' },
    select: { id: true },
  });
  secondTopicId = second.id;
});

afterAll(async () => {
  await disconnect();
});

describe('topic attribution through a real attempt', () => {
  it('attributes each answer to its own question topic, not the set', async () => {
    // Four questions on topic A (all wrong) and four on topic B (all right).
    const set = await createTaggedSet({
      userId: student.id,
      questions: [
        ...Array(4).fill({ topicId: fixtures.topicId, correctOption: 'A' }),
        ...Array(4).fill({ topicId: secondTopicId, correctOption: 'A' }),
      ],
    });

    const attempt = await prisma.quizAttempt.create({
      data: { userId: student.id, practiceSetId: set.id, totalQuestions: 8 },
      select: { id: true },
    });

    await submitAttempt({
      userId: student.id,
      attemptId: attempt.id,
      answers: set.questions.map((question, index) => ({
        questionId: question.id,
        selectedOption: index < 4 ? 'B' : 'A',
      })),
    });

    const diagnosis = await getTopicDiagnosis(student.id);
    expect(diagnosis).toHaveLength(2);

    // Weakest first.
    expect(diagnosis[0]?.accuracy).toBe(0);
    expect(diagnosis[0]?.standing).toBe('NEEDS_WORK');
    expect(diagnosis[1]?.accuracy).toBe(100);
    expect(diagnosis[1]?.standing).toBe('SECURE');

    // The two topics are genuinely separated, which a set-level topic could not do.
    expect(new Set(diagnosis.map((topic) => topic.topicId)).size).toBe(2);
  });

  it('excludes questions the generator left unattributed', async () => {
    const set = await createTaggedSet({
      userId: student.id,
      questions: [
        ...Array(4).fill({ topicId: fixtures.topicId, correctOption: 'A' }),
        ...Array(4).fill({ topicId: null, correctOption: 'A' }),
      ],
    });

    const attempt = await prisma.quizAttempt.create({
      data: { userId: student.id, practiceSetId: set.id, totalQuestions: 8 },
      select: { id: true },
    });

    await submitAttempt({
      userId: student.id,
      attemptId: attempt.id,
      answers: set.questions.map((question) => ({
        questionId: question.id,
        selectedOption: 'A',
      })),
    });

    const diagnosis = await getTopicDiagnosis(student.id);

    // Only the attributed half is diagnosable; the rest is absent rather than
    // silently attached to the wrong topic.
    expect(diagnosis).toHaveLength(1);
    expect(diagnosis[0]?.answered).toBe(4);
  });

  it('accumulates across separate attempts rather than overwriting', async () => {
    for (const outcome of ['wrong', 'right'] as const) {
      const set = await createTaggedSet({
        userId: student.id,
        questions: Array(4).fill({ topicId: fixtures.topicId, correctOption: 'A' }),
      });
      const attempt = await prisma.quizAttempt.create({
        data: { userId: student.id, practiceSetId: set.id, totalQuestions: 4 },
        select: { id: true },
      });
      await submitAttempt({
        userId: student.id,
        attemptId: attempt.id,
        answers: set.questions.map((question) => ({
          questionId: question.id,
          selectedOption: outcome === 'right' ? 'A' : 'B',
        })),
      });
    }

    const diagnosis = await getTopicDiagnosis(student.id);
    expect(diagnosis).toHaveLength(1);
    // Both attempts counted: 4 wrong then 4 right.
    expect(diagnosis[0]?.answered).toBe(8);
    expect(diagnosis[0]?.accuracy).toBe(50);
    expect(diagnosis[0]?.trend.direction).toBe('IMPROVING');
  });

  it('reports nothing for a student who has answered nothing', async () => {
    expect(await getTopicDiagnosis(student.id)).toEqual([]);
  });

  it('counts marked mock-examination answers, and ignores unmarked short answers', async () => {
    const exam = await prisma.mockExam.create({
      data: {
        schoolId: (
          await prisma.school.create({ data: { name: 'S', code: 'S-1' }, select: { id: true } })
        ).id,
        createdById: student.id,
        subjectId: fixtures.subjectId,
        title: 'Mock',
        durationMinutes: 30,
        status: 'CLOSED',
        accessCode: 'MOCK-DIAG-1',
      },
      select: { id: true },
    });

    const objective = await Promise.all(
      [0, 1, 2, 3].map((position) =>
        prisma.mockExamQuestion.create({
          data: {
            mockExamId: exam.id,
            position: position + 1,
            type: 'OBJECTIVE',
            prompt: `Q${position}`,
            topicId: fixtures.topicId,
            correctOption: 'A',
            marks: 1,
          },
          select: { id: true },
        }),
      ),
    );

    // A short answer on the same topic, left unmarked by the teacher.
    const shortAnswer = await prisma.mockExamQuestion.create({
      data: {
        mockExamId: exam.id,
        position: 5,
        type: 'SHORT_ANSWER',
        prompt: 'Explain.',
        topicId: fixtures.topicId,
        marks: 4,
      },
      select: { id: true },
    });

    const attempt = await prisma.examAttempt.create({
      data: {
        mockExamId: exam.id,
        userId: student.id,
        status: 'SUBMITTED',
        dueAt: new Date(),
        submittedAt: new Date(),
      },
      select: { id: true },
    });

    await prisma.examAnswer.createMany({
      data: [
        ...objective.map((question, index) => ({
          attemptId: attempt.id,
          questionId: question.id,
          selectedOption: index === 0 ? 'A' : 'B',
          isCorrect: index === 0,
        })),
        // isCorrect null: awaiting a human marker.
        { attemptId: attempt.id, questionId: shortAnswer.id, answerText: 'Something' },
      ],
    });

    const diagnosis = await getTopicDiagnosis(student.id);

    expect(diagnosis).toHaveLength(1);
    // Four marked answers, one correct — the unmarked short answer is excluded.
    expect(diagnosis[0]?.answered).toBe(4);
    expect(diagnosis[0]?.accuracy).toBe(25);
    expect(diagnosis[0]?.standing).toBe('NEEDS_WORK');
  });

  it('does not let a concurrent second submission overwrite a recorded score', async () => {
    const set = await createTaggedSet({
      userId: student.id,
      questions: Array(4).fill({ topicId: fixtures.topicId, correctOption: 'A' }),
    });
    const attempt = await prisma.quizAttempt.create({
      data: { userId: student.id, practiceSetId: set.id, totalQuestions: 4 },
      select: { id: true },
    });

    // Both submissions read an IN_PROGRESS attempt before either writes, which
    // is exactly the interleaving a check-then-act guard lets through.
    const outcomes = await Promise.allSettled([
      submitAttempt({
        userId: student.id,
        attemptId: attempt.id,
        answers: set.questions.map((q) => ({ questionId: q.id, selectedOption: 'A' })),
      }),
      submitAttempt({
        userId: student.id,
        attemptId: attempt.id,
        answers: set.questions.map((q) => ({ questionId: q.id, selectedOption: 'B' })),
      }),
    ]);

    expect(outcomes.filter((o) => o.status === 'fulfilled')).toHaveLength(1);
    expect(outcomes.filter((o) => o.status === 'rejected')).toHaveLength(1);

    // Exactly one set of answers survives — not two, and not a mix.
    const stored = await prisma.quizAnswer.count({ where: { attemptId: attempt.id } });
    expect(stored).toBe(4);

    const finished = await prisma.quizAttempt.findUniqueOrThrow({
      where: { id: attempt.id },
      select: { status: true, score: true },
    });
    expect(finished.status).toBe('SUBMITTED');
    // The winner's score stands; the loser never rewrites it.
    expect([0, 100]).toContain(finished.score);
  });

  it('ignores another student answers', async () => {
    const other = await createUser('other@example.com', 'Other');
    const set = await createTaggedSet({
      userId: other.id,
      questions: Array(4).fill({ topicId: fixtures.topicId, correctOption: 'A' }),
    });
    const attempt = await prisma.quizAttempt.create({
      data: { userId: other.id, practiceSetId: set.id, totalQuestions: 4 },
      select: { id: true },
    });
    await submitAttempt({
      userId: other.id,
      attemptId: attempt.id,
      answers: set.questions.map((question) => ({ questionId: question.id, selectedOption: 'B' })),
    });

    expect(await getTopicDiagnosis(student.id)).toEqual([]);
    expect(await getTopicDiagnosis(other.id)).toHaveLength(1);
  });
});
