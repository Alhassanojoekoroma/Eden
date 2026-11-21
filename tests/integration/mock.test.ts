import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { database } from "../../src/server/db";
import { saveProfile } from "../../src/server/catalogue";
import {
  startMock,
  readMock,
  changeMock,
  availableMock,
} from "../../src/server/mocks";
import { startAttempt, applyEvent } from "../../src/server/attempts";
const url = new URL(process.env.DATABASE_URL!);
if (url.pathname !== "/eden_test" || url.hostname !== "127.0.0.1")
  throw Error("Isolated QA required");
const db = database(),
  key = () => crypto.randomUUID();
let learner: string, other: string;
before(async () => {
  [learner, other] = await Promise.all(
    [0, 1].map(async () => (await db.user.create({ data: {} })).id),
  );
  for (const id of [learner, other])
    await saveProfile(id, {
      trackCode: "NPSE",
      subjectCode: "science",
      topicId: "npse-plant",
      experience: "REVISING",
      consent: true,
    });
});
after(async () => {
  await db.user.deleteMany({
    where: { id: { in: [learner, other].filter(Boolean) } },
  });
  await db.$disconnect();
});
test("a timed mock autosaves, pins versions, prevents cross-account reads, and scores once under concurrent submission", async () => {
  const parts = await availableMock("NPSE");
  assert.equal(parts.length, 4);
  const starts = [key(), key()];
  const [a, b] = await Promise.all(starts.map((k) => startMock(learner, k)));
  assert.equal(a.id, b.id);
  const first = await readMock(learner, a.id);
  assert.equal(first.items.length, 4);
  process.env.EDEN_PREVIEW_CONTENT = "false";
  try {
    await assert.rejects(readMock(learner, a.id), { code: "NOT_FOUND" });
  } finally {
    process.env.EDEN_PREVIEW_CONTENT = "true";
  }
  assert.equal(first.score, null);
  assert.ok(
    first.items.every(
      (i) => i.correct === undefined && i.explanation === undefined,
    ),
  );
  assert.doesNotMatch(JSON.stringify(first), /"expected"|misconception|rubric/);
  await assert.rejects(readMock(other, a.id), { code: "NOT_FOUND" });
  await assert.rejects(startAttempt(learner, parts[0].id, "LEARN", key()), {
    code: "NOT_FOUND",
  });
  const edit = {
    kind: "save" as const,
    key: key(),
    expectedRevision: 0,
    currentIndex: 2,
    answers: ["Loud", "12", "", "Children"],
  };
  const saved = await changeMock(learner, a.id, edit);
  assert.equal(saved.revision, 1);
  assert.equal((await changeMock(learner, a.id, edit)).revision, 1);
  assert.equal((await readMock(learner, a.id)).currentIndex, 2);
  await assert.rejects(changeMock(learner, a.id, { ...edit, key: key() }), {
    code: "STALE_REVISION",
  });
  await assert.rejects(
    changeMock(learner, a.id, { ...edit, currentIndex: 1 }),
    { code: "KEY_CONFLICT" },
  );
  const submit = {
    ...edit,
    key: key(),
    kind: "submit" as const,
    expectedRevision: 1,
  };
  const both = await Promise.all([
    changeMock(learner, a.id, submit),
    changeMock(learner, a.id, submit),
  ]);
  for (const done of both) {
    assert.equal(done.score, 3);
    assert.equal(done.revision, 2);
    assert.ok(done.items.every((i) => i.explanation));
  }
  for (const k of starts) assert.equal((await startMock(learner, k)).id, a.id);
  assert.equal(await db.mockEvent.count({ where: { examId: a.id } }), 2);
});
test("the server deadline grades saved answers and refuses late edits and withdrawn-consent access", async () => {
  const { id } = await startMock(other, key());
  await db.mockExam.update({
    where: { id },
    data: {
      startedAt: new Date(Date.now() - 60000),
      deadline: new Date(Date.now() - 1000),
    },
  });
  const done = await changeMock(other, id, {
    kind: "save",
    key: key(),
    expectedRevision: 0,
    currentIndex: 0,
    answers: ["Loud", "12", "Thermometer", "Children"],
  });
  assert.equal(done.score, 0);
  assert.equal(done.items[0].answer, "");
  await db.learnerProfile.delete({ where: { userId: other } });
  await assert.rejects(readMock(other, id), { code: "CONSENT_REQUIRED" });
});
test("private tutor events store intent and a digest, pin the scene, and reject exam guidance", async () => {
  const begin = await startAttempt(
    learner,
    "lesson-npse-plant-v1",
    "LEARN",
    key(),
  );
  const ev = {
    eventId: key(),
    expectedRevision: 0,
    action: {
      kind: "ask" as const,
      text: "Help me with the plant",
      via: "text" as const,
    },
  };
  const result = await applyEvent(learner, begin.id, ev);
  assert.equal(result.source, "static");
  assert.equal(result.plan?.actions.at(-1)?.type, "pause_for_student");
  assert.equal((await applyEvent(learner, begin.id, ev)).state.hintCount, 1);
  const stored = await db.attemptEvent.findFirstOrThrow({
    where: { attemptId: begin.id },
  });
  assert.doesNotMatch(JSON.stringify(stored.request), /Help me with the plant/);
  assert.match(JSON.stringify(stored.request), /digest/);
  const exam = await startAttempt(
    learner,
    "lesson-npse-plant-v1",
    "EXAM",
    key(),
  );
  await assert.rejects(
    applyEvent(learner, exam.id, { ...ev, eventId: key() }),
    { code: "TUTOR_DISABLED" },
  );
});
