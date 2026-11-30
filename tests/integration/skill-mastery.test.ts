import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { privacyVersion, type Action } from "../../src/lesson/contracts";
import { applyEvent, readAttempt } from "../../src/server/attempts";
import { angles } from "../../src/server/content";
import { database } from "../../src/server/db";
import { roadmap } from "../../src/server/roadmap";

test("recorded grades, hint levels, unmatched events and mistake counts survive reload and replay once", async () => {
  const url = new URL(process.env.DATABASE_URL!);
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.pathname, "/eden_test");
  const db = database();
  const version = await db.lessonVersion.findFirstOrThrow({ where: { lessonId: angles.lesson.id },
    include: { lesson: { include: { topic: true } } }, orderBy: { number: "desc" } });
  const topic = version.lesson.topic, now = new Date();
  const user = await db.user.create({ data: { name: "Mastery QA", emailVerified: now,
    profile: { create: { trackCode: topic.trackCode, subjectCode: topic.subjectCode, topicId: topic.id,
      experience: "STARTING", consentVersion: privacyVersion, consentAt: now } },
    consents: { create: { version: privacyVersion, granted: true } } } });
  const attempt = await db.attempt.create({ data: { userId: user.id, lessonVersionId: version.id, mode: "LEARN" } });
  let revision = 0;
  const send = (action: Action) => applyEvent(user.id, attempt.id, { action, expectedRevision: revision++, eventId: randomUUID() });
  const initial = await send({ kind: "hint" });
  assert.equal(initial.state.hintLevel, 0);
  assert.deepEqual(initial.plan?.actions.map((a) => a.type), ["speak", "pause_for_student"]);
  await send({ kind: "check", value: "37" });
  const matchedEvent = { action: { kind: "check" as const, value: "310" }, expectedRevision: revision++, eventId: randomUUID() };
  const matched = await applyEvent(user.id, attempt.id, matchedEvent);
  assert.equal(matched.misconceptionId, "MISSING_ANGLE_SUM_ERROR");
  await applyEvent(user.id, attempt.id, matchedEvent);
  assert.equal((await readAttempt(user.id, attempt.id)).state.hintLevel, 2);
  const worked = await send({ kind: "worked" });
  assert.doesNotMatch(JSON.stringify(worked), /\b50°?\b/);
  await send({ kind: "check", value: "50" });
  const record = await db.skillMastery.findUniqueOrThrow({ where: { userId_skillId: { userId: user.id, skillId: topic.id } } });
  assert.equal(record.attempts, 3);
  assert.equal(record.correct, 1);
  assert.equal(record.avgHintLevel, 1);
  assert.equal(record.confidence, 0.3);
  assert.equal(await db.attemptEvent.count({ where: { attemptId: attempt.id, kind: "unmatched_wrong" } }), 1);
  assert.equal((await db.studentMisconception.findFirstOrThrow({ where: { userId: user.id } })).count, 1);
  assert.equal(await db.misconceptionEvidence.count({ where: { userId: user.id } }), 1);
  assert.ok((await roadmap(user.id, topic.subjectCode, topic.trackCode)).nextStep?.reason);
});
