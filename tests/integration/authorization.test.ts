import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppError } from '@/lib/http/errors';
import {
  addBookmark,
  getAttemptResults,
  getPracticeSetForAttempt,
  getPracticeSetWithAnswers,
  getProgress,
  getStudyGuide,
  listBookmarks,
  listPracticeSets,
  removeBookmark,
  startAttempt,
  submitAttempt,
} from '@/lib/learning/service';
import {
  createPracticeSet,
  createUser,
  disconnect,
  prisma,
  resetDatabase,
  seedFixtures,
  type Fixtures,
} from './helpers';

/**
 * Object-level authorisation (Threat Model section 4, Test Plan section 7).
 *
 * The threat is IDOR: one student changing an id in a URL and seeing another
 * student's work. Every owned resource is tested from the wrong account.
 */

let fixtures: Fixtures;
let alice: { id: string };
let mallory: { id: string };

beforeAll(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await disconnect();
});

beforeEach(async () => {
  await resetDatabase();
  fixtures = await seedFixtures();
  alice = await createUser('alice@example.com', 'Alice');
  mallory = await createUser('mallory@example.com', 'Mallory');
});

async function expectNotFound(promise: Promise<unknown>) {
  await expect(promise).rejects.toThrowError(AppError);
  await promise.catch((error: unknown) => {
    expect(error).toBeInstanceOf(AppError);
    // 404, not 403: a wrong id must not confirm the row exists.
    expect((error as AppError).status).toBe(404);
  });
}

describe('practice sets', () => {
  it('lets the owner read their own set', async () => {
    const set = await createPracticeSet({ userId: alice.id, subjectId: fixtures.subjectId });
    const loaded = await getPracticeSetForAttempt({ userId: alice.id, setId: set.id });
    expect(loaded.id).toBe(set.id);
  });

  it('does not leak another student’s practice set', async () => {
    const set = await createPracticeSet({ userId: alice.id, subjectId: fixtures.subjectId });
    await expectNotFound(getPracticeSetForAttempt({ userId: mallory.id, setId: set.id }));
  });

  it('does not leak another student’s answer key', async () => {
    const set = await createPracticeSet({ userId: alice.id, subjectId: fixtures.subjectId });
    await expectNotFound(getPracticeSetWithAnswers({ userId: mallory.id, setId: set.id }));
  });

  it('never returns the answer key in the attempt view', async () => {
    const set = await createPracticeSet({ userId: alice.id, subjectId: fixtures.subjectId });
    const loaded = await getPracticeSetForAttempt({ userId: alice.id, setId: set.id });

    const serialised = JSON.stringify(loaded);
    expect(serialised).not.toContain('correctOption');
    expect(serialised).not.toContain('explanation');
  });

  it('only lists sets belonging to the caller', async () => {
    await createPracticeSet({ userId: alice.id, subjectId: fixtures.subjectId, title: 'Alice set' });
    await createPracticeSet({
      userId: mallory.id,
      subjectId: fixtures.subjectId,
      title: 'Mallory set',
    });

    const aliceSets = await listPracticeSets(alice.id);
    expect(aliceSets).toHaveLength(1);
    expect(aliceSets[0]?.title).toBe('Alice set');
  });
});

describe('attempts', () => {
  it('refuses to start an attempt on another student’s set', async () => {
    const set = await createPracticeSet({ userId: alice.id, subjectId: fixtures.subjectId });
    await expectNotFound(startAttempt({ userId: mallory.id, setId: set.id }));
  });

  it('refuses to submit another student’s attempt', async () => {
    const set = await createPracticeSet({ userId: alice.id, subjectId: fixtures.subjectId });
    const attempt = await startAttempt({ userId: alice.id, setId: set.id });

    await expectNotFound(
      submitAttempt({ userId: mallory.id, attemptId: attempt.id, answers: [] }),
    );
  });

  it('refuses to read another student’s results', async () => {
    const set = await createPracticeSet({ userId: alice.id, subjectId: fixtures.subjectId });
    const attempt = await startAttempt({ userId: alice.id, setId: set.id });
    await submitAttempt({
      userId: alice.id,
      attemptId: attempt.id,
      answers: set.questions.map((q) => ({ questionId: q.id, selectedOption: 'A' })),
    });

    await expectNotFound(getAttemptResults({ userId: mallory.id, attemptId: attempt.id }));
  });

  it('resumes an unfinished attempt instead of creating a second one', async () => {
    const set = await createPracticeSet({ userId: alice.id, subjectId: fixtures.subjectId });
    const first = await startAttempt({ userId: alice.id, setId: set.id });
    const second = await startAttempt({ userId: alice.id, setId: set.id });

    expect(second.id).toBe(first.id);
    expect(second.resumed).toBe(true);

    const count = await prisma.quizAttempt.count({ where: { practiceSetId: set.id } });
    expect(count).toBe(1);
  });

  it('rejects a second submission of the same attempt', async () => {
    const set = await createPracticeSet({ userId: alice.id, subjectId: fixtures.subjectId });
    const attempt = await startAttempt({ userId: alice.id, setId: set.id });
    const answers = set.questions.map((q) => ({ questionId: q.id, selectedOption: 'A' }));

    await submitAttempt({ userId: alice.id, attemptId: attempt.id, answers });

    await expect(
      submitAttempt({ userId: alice.id, attemptId: attempt.id, answers }),
    ).rejects.toThrowError(/already been submitted/i);
  });
});

describe('study guides', () => {
  it('does not leak another student’s study guide', async () => {
    const guide = await prisma.studyGuide.create({
      data: {
        userId: alice.id,
        subjectId: fixtures.subjectId,
        title: 'Alice guide',
        content: { summary: 'x', sections: [] },
        sourceType: 'AI',
      },
    });

    await expectNotFound(getStudyGuide({ userId: mallory.id, guideId: guide.id }));
  });
});

describe('bookmarks', () => {
  it('does not let a student bookmark another student’s guide', async () => {
    const guide = await prisma.studyGuide.create({
      data: {
        userId: alice.id,
        subjectId: fixtures.subjectId,
        title: 'Alice guide',
        content: {},
        sourceType: 'AI',
      },
    });

    await expectNotFound(
      addBookmark({ userId: mallory.id, resourceType: 'STUDY_GUIDE', resourceId: guide.id }),
    );
  });

  it('refuses to bookmark a paper that is not publicly listable', async () => {
    await expectNotFound(
      addBookmark({
        userId: alice.id,
        resourceType: 'PAPER',
        resourceId: fixtures.unverifiedPaperId,
      }),
    );
  });

  it('allows bookmarking a published, verified paper', async () => {
    const bookmark = await addBookmark({
      userId: alice.id,
      resourceType: 'PAPER',
      resourceId: fixtures.openPaperId,
    });
    expect(bookmark.resourceId).toBe(fixtures.openPaperId);
  });

  it('rejects a duplicate bookmark with a conflict', async () => {
    await addBookmark({
      userId: alice.id,
      resourceType: 'PAPER',
      resourceId: fixtures.openPaperId,
    });

    await expect(
      addBookmark({ userId: alice.id, resourceType: 'PAPER', resourceId: fixtures.openPaperId }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('only lists the caller’s own bookmarks', async () => {
    await addBookmark({
      userId: alice.id,
      resourceType: 'PAPER',
      resourceId: fixtures.openPaperId,
    });
    await addBookmark({
      userId: mallory.id,
      resourceType: 'PAPER',
      resourceId: fixtures.viewOnlyPaperId,
    });

    const aliceBookmarks = await listBookmarks(alice.id);
    expect(aliceBookmarks).toHaveLength(1);
    expect(aliceBookmarks[0]?.resourceId).toBe(fixtures.openPaperId);
  });

  it('cannot remove another student’s bookmark', async () => {
    await addBookmark({
      userId: alice.id,
      resourceType: 'PAPER',
      resourceId: fixtures.openPaperId,
    });

    await expect(
      removeBookmark({
        userId: mallory.id,
        resourceType: 'PAPER',
        resourceId: fixtures.openPaperId,
      }),
    ).rejects.toMatchObject({ status: 404 });

    // Alice's bookmark survives.
    expect(await listBookmarks(alice.id)).toHaveLength(1);
  });
});

describe('progress', () => {
  it('reports only the caller’s own attempts', async () => {
    const aliceSet = await createPracticeSet({
      userId: alice.id,
      subjectId: fixtures.subjectId,
    });
    const mallorySet = await createPracticeSet({
      userId: mallory.id,
      subjectId: fixtures.subjectId,
    });

    const aliceAttempt = await startAttempt({ userId: alice.id, setId: aliceSet.id });
    await submitAttempt({
      userId: alice.id,
      attemptId: aliceAttempt.id,
      answers: aliceSet.questions.map((q) => ({
        questionId: q.id,
        selectedOption: q.correctOption,
      })),
    });

    const malloryAttempt = await startAttempt({ userId: mallory.id, setId: mallorySet.id });
    await submitAttempt({
      userId: mallory.id,
      attemptId: malloryAttempt.id,
      answers: mallorySet.questions.map((q) => ({ questionId: q.id, selectedOption: 'D' })),
    });

    const aliceProgress = await getProgress(alice.id);
    expect(aliceProgress.totalAttempts).toBe(1);
    expect(aliceProgress.averageScore).toBe(100);

    const malloryProgress = await getProgress(mallory.id);
    expect(malloryProgress.totalAttempts).toBe(1);
    expect(malloryProgress.averageScore).toBe(0);
  });
});
