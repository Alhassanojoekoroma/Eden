import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { database } from "../../src/server/db";
import {
  catalogue,
  profileFor,
  progressFor,
  saveProfile,
} from "../../src/server/catalogue";
import {
  applyEvent,
  readAttempt,
  startAttempt,
} from "../../src/server/attempts";
import { angles } from "../../src/server/content";
import type { Action } from "../../src/lesson/contracts";

const url = new URL(process.env.DATABASE_URL || "about:blank");
if (url.hostname !== "127.0.0.1" || url.pathname !== "/eden_test")
  throw Error("Run npm run test:db against the isolated QA database.");
const db = database(),
  lesson = angles.lesson.id + "-v1";
let learner: string, other: string;
const preferences = {
  trackCode: "BECE",
  subjectCode: "mathematics",
  topicId: "bece-geometry",
  consent: true,
  experience: "REVISING",
} as const;
const event = (action: Action, expectedRevision: number) => ({
  eventId: crypto.randomUUID(),
  expectedRevision,
  action,
});
before(async () => {
  learner = (await db.user.create({ data: {} })).id;
  other = (await db.user.create({ data: {} })).id;
});
after(async () => {
  await db.user.deleteMany({ where: { id: { in: [learner, other] } } });
  await db.$disconnect();
});
test("enrolment and reviewed-content visibility gates", async () => {
  await assert.rejects(
    startAttempt(learner, lesson, "LEARN", crypto.randomUUID()),
    { code: "CONSENT_REQUIRED" },
  );
  await assert.rejects(
    saveProfile(learner, { ...preferences, subjectCode: "wrong" }),
    { code: "NOT_FOUND" },
  );
  const saved = await saveProfile(learner, preferences);
  await saveProfile(other, preferences);
  assert.equal((await profileFor(learner))?.topicId, saved.topicId);
  assert.ok(
    (await catalogue())
      .find((t) => t.code === "BECE")
      ?.topics.some((t) => t.id === saved.topicId),
  );
  process.env.EDEN_PREVIEW_CONTENT = "false";
  try {
    assert.equal((await catalogue()).flatMap((t) => t.topics).length, 0);
    await assert.rejects(
      startAttempt(learner, lesson, "LEARN", crypto.randomUUID()),
      { code: "NOT_FOUND" },
    );
  } finally {
    process.env.EDEN_PREVIEW_CONTENT = "true";
  }
});
test("attempts are owner-bound, pinned and resumable; concurrent retry grants mastery only once", async () => {
  const key = crypto.randomUUID();
  const a = await startAttempt(learner, lesson, "LEARN", key);
  assert.equal((await startAttempt(learner, lesson, "LEARN", key)).id, a.id);
  const resumeKey = crypto.randomUUID();
  assert.equal(
    (await startAttempt(learner, lesson, "LEARN", resumeKey)).id,
    a.id,
  );
  await assert.rejects(startAttempt(learner, lesson, "EXAM", key), {
    code: "KEY_CONFLICT",
  });
  await assert.rejects(readAttempt(other, a.id), { code: "NOT_FOUND" });
  await assert.rejects(applyEvent(other, a.id, event({ kind: "hint" }, 0)), {
    code: "NOT_FOUND",
  });
  const wrong = event({ kind: "check", value: "40" }, 0);
  const result = await applyEvent(learner, a.id, wrong);
  assert.equal(result.feedback, "incorrect");
  assert.equal(result.plan?.expectedRevision, 1);
  assert.equal(result.source, "static");
  assert.equal(result.explanation, undefined);
  assert.equal((await readAttempt(learner, a.id)).state.answer, "40");
  await assert.rejects(
    applyEvent(learner, a.id, {
      ...wrong,
      action: { kind: "check", value: "50" },
    }),
    { code: "KEY_CONFLICT" },
  );
  await assert.rejects(applyEvent(learner, a.id, event({ kind: "hint" }, 0)), {
    code: "STALE_LESSON_REVISION",
  });
  const right = event({ kind: "check", value: "50" }, 1);
  const pair = await Promise.all([
    applyEvent(learner, a.id, right),
    applyEvent(learner, a.id, right),
  ]);
  assert.deepEqual(pair[0], pair[1]);
  assert.equal(
    (await startAttempt(learner, lesson, "LEARN", resumeKey)).id,
    a.id,
  );
  assert.equal(pair[0].state.score, 1);
  assert.equal(await db.attemptEvent.count({ where: { attemptId: a.id } }), 2);
  assert.equal((await progressFor(learner)).mastery[0].completions, 1);
  assert.equal((await progressFor(learner)).mastery[0].independentWins, 0);
  assert.equal((await progressFor(other)).latest.length, 0);
  assert.equal(
    (await db.tutorSession.findUnique({ where: { attemptId: a.id } }))?.turns,
    1,
  );
});
test("exam edits have no early correctness, final mark is independent; versions are immutable", async () => {
  const a = await startAttempt(learner, lesson, "EXAM", crypto.randomUUID());
  await assert.rejects(applyEvent(learner, a.id, event({ kind: "hint" }, 0)), {
    code: "TUTOR_DISABLED",
  });
  const draft = await applyEvent(
    learner,
    a.id,
    event({ kind: "edit", value: "50" }, 0),
  );
  assert.equal(draft.feedback, undefined);
  assert.equal(draft.state.score, null);
  const view = await readAttempt(learner, a.id);
  assert.doesNotMatch(
    JSON.stringify(view),
    /correctDegrees|expected":\[|explanation":"|misconception|known angles total/i,
  );
  await applyEvent(learner, a.id, event({ kind: "check", value: "50" }, 1));
  assert.equal((await progressFor(learner)).mastery[0].independentWins, 1);
  await assert.rejects(
    db.lessonVersion.update({
      where: { id: lesson },
      data: { title: "Edited in place" },
    }),
  );
  await assert.rejects(
    db.questionVersion.update({ where: { id: lesson }, data: { rubric: {} } }),
  );
  await assert.rejects(
    db.lessonVersion.update({
      where: { id: lesson },
      data: { status: "PUBLISHED" },
    }),
  );
});
