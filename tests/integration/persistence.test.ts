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
  startSubjectCheck,
} from "../../src/server/attempts";
import { angles } from "../../src/server/content";
import { courses } from "../../src/server/study-library";
import { trackCodeSchema, type Action } from "../../src/lesson/contracts";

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
      data: { status: "APPROVED" },
    }),
  );
});

test("a voluntary subject check is pinned, idempotent and separate from earned learning progress", async () => {
  const user = await db.user.create({ data: {} });
  try {
    await saveProfile(user.id, {
      ...preferences,
      subjectCodes: ["mathematics", "english"],
    });
    const request = {
      intent: "starting-check",
      trackCode: "BECE",
      subjectCode: "english",
    } as const;
    const [first, retry] = await Promise.all([
      startSubjectCheck(user.id, request),
      startSubjectCheck(user.id, request),
    ]);
    assert.equal(first.id, retry.id);
    const view = await readAttempt(user.id, first.id, true);
    assert.match(view.startingLesson!, /^course-bece-/);
    assert.equal(view.topic.subjectCode, "english");

    await assert.rejects(
      startSubjectCheck(user.id, { ...request, trackCode: "NPSE" }),
      { code: "NOT_FOUND" },
    );
    await assert.rejects(
      startSubjectCheck(user.id, { ...request, subjectCode: "science" }),
      { code: "NOT_FOUND" },
    );
    await saveProfile(user.id, preferences);
    assert.ok(
      (await profileFor(user.id))?.subjects.some(
        (s) => s.subjectCode === "english",
      ),
      "legacy preferences must preserve additional subjects",
    );
    const key = view.formative!.expected[0];
    const check = event({ kind: "check", value: key }, 0);
    const final = await applyEvent(user.id, first.id, check);
    assert.equal(final.state.completed, true);
    assert.equal(
      (await applyEvent(user.id, first.id, check)).state.revision,
      1,
    );
    assert.equal((await startSubjectCheck(user.id, request)).completed, true);
    assert.equal(await db.mastery.count({ where: { userId: user.id } }), 0);
    const regular = await startAttempt(
      user.id,
      view.versionId,
      "PRACTICE",
      crypto.randomUUID(),
    );
    assert.notEqual(regular.id, first.id);
    await saveProfile(user.id, {
      ...preferences,
      subjectCodes: ["mathematics"],
    });
    await saveProfile(user.id, {
      ...preferences,
      subjectCodes: ["mathematics", "english"],
    });
    assert.equal((await startSubjectCheck(user.id, request)).id, first.id);
  } finally {
    await db.user.delete({ where: { id: user.id } });
  }
});
test("legacy saved and retried worked events cannot restore an unresolved solution", async () => {
  const user = await db.user.create({ data: {} });
  try {
    await saveProfile(user.id, preferences);
    const own = await startAttempt(
      user.id,
      lesson,
      "LEARN",
      crypto.randomUUID(),
    );
    const wrong = event({ kind: "check", value: "40" }, 0);
    const first = await applyEvent(user.id, own.id, wrong);
    const formerPlan = first.plan!;
    await db.attemptEvent.update({
      where: {
        attemptId_eventId: { attemptId: own.id, eventId: wrong.eventId },
      },
      data: {
        result: {
          state: first.state,
          feedback: "incorrect",
          plan: {
            ...formerPlan,
            actions: [
              { type: "speak", text: "The answer is 50°." },
              ...formerPlan.actions.slice(1),
            ],
          },
        },
      },
    });
    for (const view of [
      await readAttempt(user.id, own.id),
      await applyEvent(user.id, own.id, wrong),
    ]) {
      assert.deepEqual(view.plan?.actions, formerPlan.actions);
      assert.equal(view.plan?.actionBatchId, formerPlan.actionBatchId);
    }
    await applyEvent(user.id, own.id, event({ kind: "check", value: "41" }, 1));
    const request = event({ kind: "worked" }, 2),
      done = await applyEvent(user.id, own.id, request);
    await db.attemptEvent.update({
      where: {
        attemptId_eventId: { attemptId: own.id, eventId: request.eventId },
      },
      data: {
        result: { state: done.state, explanation: angles.rubric.explanation },
      },
    });
    for (const read of [
      await readAttempt(user.id, own.id),
      await applyEvent(user.id, own.id, request),
    ]) {
      assert.match(read.explanation!, /different angle problem/);
      assert.doesNotMatch(read.explanation!, /50°/);
    }
  } finally {
    await db.user.delete({ where: { id: user.id } });
  }
});

test("a bank question shared with a starting check earns regular progress once and a repeat course start resumes its saved step", async () => {
  const user = await db.user.create({ data: {} });
  try {
    await saveProfile(user.id, {
      ...preferences,
      subjectCodes: ["mathematics", "english"],
    });
    const course = courses.find(
      (c) => c.lesson.id === "course-bece-agreement",
    )!;
    const first = course.rubric.course!.steps[0];
    const bank = await startAttempt(
      user.id,
      first.lesson.id + "-v" + first.lesson.version,
      "PRACTICE",
      crypto.randomUUID(),
    );
    const placement = await startSubjectCheck(user.id, {
      intent: "starting-check",
      trackCode: "BECE",
      subjectCode: "english",
    });
    assert.equal(placement.id, bank.id);
    const correct = event(
      { kind: "check", value: first.rubric.expected[0] },
      0,
    );
    await Promise.all([
      applyEvent(user.id, bank.id, correct),
      applyEvent(user.id, placement.id, correct),
    ]);
    const skill = await db.mastery.findFirstOrThrow({
      where: { userId: user.id },
    });
    assert.equal(skill.completions, 1);
    const courseId = course.lesson.id + "-v" + course.lesson.version;
    const key = crypto.randomUUID();
    const active = await startAttempt(user.id, courseId, "LEARN", key);
    await applyEvent(user.id, active.id, correct);
    const next = await applyEvent(
      user.id,
      active.id,
      event({ kind: "advance" }, 1),
    );
    for (const requestKey of [key, crypto.randomUUID()]) {
      assert.deepEqual(
        await startAttempt(user.id, courseId, "LEARN", requestKey),
        next.state,
      );
    }
  } finally {
    await db.user.delete({ where: { id: user.id } });
  }
});

test("each configured exam subject can open an optional check only when requested, including standalone-only paths", async () => {
  const user = await db.user.create({ data: {} });
  try {
    let opened = 0;
    for (const track of await catalogue()) {
      const trackCode = trackCodeSchema.parse(track.code);
      const subjects = [...new Set(track.topics.map((t) => t.subjectCode))];
      await saveProfile(user.id, {
        ...preferences,
        trackCode,
        subjectCode: subjects[0],
        subjectCodes: subjects,
        topicId: track.topics[0].id,
      });
      assert.equal(
        await db.attempt.count({ where: { userId: user.id } }),
        opened,
      );
      for (const subjectCode of subjects) {
        const start = await startSubjectCheck(user.id, {
          intent: "starting-check",
          trackCode,
          subjectCode,
        });
        const view = await readAttempt(user.id, start.id, true);
        assert.equal(view.topic.trackCode, trackCode);
        assert.equal(view.topic.subjectCode, subjectCode);
        const path = track.topics
          .filter((t) => t.subjectCode === subjectCode)
          .flatMap((t) => t.lessons);
        assert.ok(path.some((l) => l.id === view.startingLesson));
        if (!path.some((l) => l.lessonId.startsWith("course-"))) {
          assert.equal(view.versionId, view.startingLesson);
          const result = await applyEvent(
            user.id,
            start.id,
            event({ kind: "check", value: view.formative!.expected[0] }, 0),
          );
          assert.equal(result.state.completed, true);
        }
        opened++;
      }
    }
    assert.equal(
      await db.attempt.count({ where: { userId: user.id } }),
      opened,
    );
    assert.equal(await db.mastery.count({ where: { userId: user.id } }), 0);
  } finally {
    await db.user.delete({ where: { id: user.id } });
  }
});
