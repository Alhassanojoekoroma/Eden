import { test } from "node:test";
import assert from "node:assert/strict";
import { database } from "../../src/server/db";
import { bank, courses } from "../../src/server/study-library";
import {
  applyEvent,
  readAttempt,
  startAttempt,
} from "../../src/server/attempts";
import { privacyVersion, type Action } from "../../src/lesson/contracts";
import { visibleVersions } from "../../src/server/catalogue";

test("every seeded course persists at each checked step and every standalone bank item is markable using its pinned database version", async () => {
  const url = new URL(process.env.DATABASE_URL!);
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.pathname, "/eden_test");
  const db = database(),
    userIds: string[] = [];
  const exercised = new Set<string>();
  const learners = new Map<string, {id:string; completed:number}>();
  async function verify(row: (typeof courses)[number]) {
    let learner = learners.get(row.topicId);
    if (!learner) {
    const user = await db.user.create({
      data: {
        profile: {
          create: {
            trackCode: row.track,
            subjectCode: row.subject.toLowerCase(),
            topicId: row.topicId,
            experience: "REVISING",
            consentVersion: privacyVersion,
            consentAt: new Date(),
          },
        },
      },
    });
    userIds.push(user.id); learner = {id:user.id,completed:0}; learners.set(row.topicId,learner);
    }
    const user = learner;
    let state = await startAttempt(
      user.id,
      row.lesson.id + "-v" + row.lesson.version,
      "LEARN",
      crypto.randomUUID(),
    );
    const steps = row.rubric.course?.steps ?? [row];
    async function act(action: Action) {
      const event = {
        eventId: crypto.randomUUID(),
        expectedRevision: state.revision,
        action,
      };
      const result = await applyEvent(user.id, state.id, event);
      state = result.state;
      return { event, result };
    }
    for (const [i, step] of steps.entries()) {
      const { lesson: l, rubric: r } = step;
      const key =
        l.widgetType === "fraction_shading"
          ? "1".repeat(+r.expected[0]) +
            "0".repeat(l.parts - Number(r.expected[0]))
          : r.expected[0];
      const { event, result } = await act({ kind: "check", value: key });
      assert.equal(result.feedback, "correct", l.id);
      assert.equal(result.explanation, r.explanation);
      exercised.add(l.id);
      if (i === 0)
        assert.deepEqual(
          (await applyEvent(user.id, state.id, event)).state,
          state,
        );
      if (i < steps.length - 1) await act({ kind: "advance" });
    }
    assert.equal((await readAttempt(user.id, state.id)).state.completed, true);
    const mastery = await db.mastery.findUniqueOrThrow({
      where: { userId_topicId: { userId: user.id, topicId: row.topicId } },
    });
    learner.completed++;
    assert.equal(mastery.completions, learner.completed);
    assert.equal(mastery.independentWins, learner.completed);
  }
  try {
    for (const row of courses) await verify(row);
    for (const row of bank)
      if (!exercised.has(row.lesson.id)) await verify(row);
    assert.equal(exercised.size, bank.length);
    const expected = bank.map((r) => r.lesson.id + "-v" + r.lesson.version);
    assert.equal(
      await db.lessonVersion.count({
        where: { ...visibleVersions(), id: { in: expected } },
      }),
      bank.length,
    );
    assert.equal(
      await db.lessonVersion.count({
        where: { id: { startsWith: "npse-review-" } },
      }),
      0,
    );
  } finally {
    await db.user.deleteMany({ where: { id: { in: userIds } } });
    await db.$disconnect();
  }
});
