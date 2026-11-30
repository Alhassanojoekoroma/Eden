import assert from "node:assert/strict";
import { test } from "node:test";
import { dayMs, pickNextStep, updateMastery, type Student } from "../../src/lesson/mastery";

test("forty scripted attempts increase practised skills and exercise all four next-step rules in order", () => {
  const start = Date.UTC(2026, 10, 1);
  const student: Student = {
    skills: [
      { id: "fractions", title: "Fractions", prerequisites: ["basics"] },
      { id: "algebra", title: "Algebra", prerequisites: ["signs"] },
    ],
    records: new Map(), mistakes: [], roadmapNext: "fractions",
  };
  const rules = new Set<string>();
  const pick = (now: Date) => {
    const choice = pickNextStep(student, now)!;
    rules.add(choice.rule);
    return choice;
  };
  assert.equal(pick(new Date(start)).rule, "roadmap");
  for (let i = 0; i < 40; i++) {
    const now = new Date(start + i * 60000 + (i >= 7 ? 2 * dayMs : 0));
    const skill = i < 4 ? "basics" : i < 20 ? "algebra" : "fractions";
    const correct = i < 4 || i >= 7, hint = i >= 9 && i % 3 === 0 ? (i / 3) % 4 : 0;
    const before = student.records.get(skill);
    if (i === 7) assert.equal(pick(now).rule, "review");
    const after = updateMastery(before, correct, hint, now);
    const evidence = correct ? [1, 0.7, 0.4, 0.2][hint] : 0;
    const prior = before?.mastery ?? 0.3;
    assert.equal(after.mastery, prior + ((before?.attempts ?? 0) >= 8 ? 0.15 : 0.3) * (evidence - prior));
    assert.equal(after.stability, correct ? (before?.stability ?? 1) * (1.5 + 0.5 * after.mastery) : Math.max(1, (before?.stability ?? 1) * 0.5));
    assert.equal(after.nextDueAt.getTime(), Math.trunc(now.getTime() + after.stability * dayMs));
    student.records.set(skill, after);
    if (!correct) student.mistakes.push({ skillId: skill, misconceptionId: "NEGATIVE_SIGNS", seenAt: now });
    if (i === 3) assert.equal(pick(now).rule, "lowest");
    if (i === 6) {
      const choice = pick(now);
      assert.equal(choice.rule, "remediation");
      assert.equal(choice.reason, "Because you missed negative signs 3 times this week.");
    }
  }
  assert.equal([...student.records.values()].reduce((n, r) => n + r.attempts, 0), 40);
  for (const row of student.records.values()) assert.ok(row.mastery > 0.3);
  assert.deepEqual([...rules].sort(), ["lowest", "remediation", "review", "roadmap"]);
  const later = new Date(start + 10 * dayMs);
  const expired = pickNextStep({ ...student, records: new Map() }, later)!;
  assert.equal(expired.rule, "roadmap");
});
