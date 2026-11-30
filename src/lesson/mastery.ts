export const dayMs = 86_400_000;
export type SkillRecord = {
  mastery: number; confidence: number; attempts: number; correct: number; avgHintLevel: number;
  stability: number; lastSeenAt: Date; nextDueAt: Date;
};
export type Mistake = { skillId: string; misconceptionId: string; seenAt: Date };
export type Skill = { id: string; title: string; prerequisites: string[] };
export type Student = {
  skills: Skill[]; records: Map<string, SkillRecord>; mistakes: Mistake[]; roadmapNext?: string;
};

export function updateMastery(previous: SkillRecord | undefined, correct: boolean, hint: number, now: Date): SkillRecord {
  if (!Number.isInteger(hint) || hint < 0 || hint > 3) throw Error("Hint level must be between zero and three.");
  const evidence = correct ? [1, 0.7, 0.4, 0.2][hint] : 0;
  const alpha = (previous?.confidence ?? 0) >= 0.8 ? 0.15 : 0.3;
  const prior = previous?.mastery ?? 0.3;
  const mastery = prior + alpha * (evidence - prior);
  const oldStability = previous?.stability ?? 1;
  const interval = correct ? oldStability * (1.5 + 0.5 * mastery) : Math.max(1, oldStability * 0.5);
  const stability = Math.min(interval, (8.64e15 - now.getTime()) / dayMs);
  const attempts = (previous?.attempts ?? 0) + 1;
  return {
    mastery, stability, attempts, correct: (previous?.correct ?? 0) + Number(correct),
    confidence: Math.min(1, attempts / 10),
    avgHintLevel: ((previous?.avgHintLevel ?? 0) * (attempts - 1) + hint) / attempts,
    lastSeenAt: now, nextDueAt: new Date(now.getTime() + stability * dayMs),
  };
}

type Choice = { skillId: string; rule: "review" | "remediation" | "lowest" | "roadmap"; reason: string };
const mistakeNames: Record<string, string> = {
  FRACTION_NOT_REDUCED: "reducing fractions", FRACTION_PART_COUNT: "the number of shaded parts",
  MISSING_ANGLE_SUM_ERROR: "the missing-angle calculation", CIRCUIT_OPEN: "the open switch",
  ATOM_COUNT: "the atom count", COEFFICIENT_RATIO: "the coefficient ratio",
};

export function pickNextStep(student: Student, now = new Date()): Choice | null {
  const { skills, records } = student;
  if (!skills.length) return null;
  const mastery = (id: string) => records.get(id)?.mastery ?? 0.3;
  const due = skills.filter((s) => {
    const r = records.get(s.id);
    return r && r.nextDueAt <= now && r.mastery < 0.8;
  }).sort((a, b) => records.get(a.id)!.nextDueAt.getTime() - records.get(b.id)!.nextDueAt.getTime())[0];
  if (due) return { skillId: due.id, rule: "review", reason: `Your review of ${due.title} is due. Your mastery is ${Math.round(mastery(due.id) * 100)}%.` };

  const cutoff = now.getTime() - 7 * dayMs;
  const groups = new Map<string, { count: number; target?: Mistake }>();
  const eligible = new Set(skills.map((s) => s.id));
  for (const mistake of student.mistakes) {
    if (mistake.seenAt.getTime() < cutoff || mistake.seenAt > now) continue;
    const group = groups.get(mistake.misconceptionId) ?? { count: 0 };
    group.count++;
    if (eligible.has(mistake.skillId) && (!group.target || mistake.seenAt > group.target.seenAt)) group.target = mistake;
    groups.set(mistake.misconceptionId, group);
  }
  const repeated = [...groups.values()].filter((g) => g.count >= 3 && g.target)
    .sort((a, b) => b.count - a.count || b.target!.seenAt.getTime() - a.target!.seenAt.getTime() ||
      a.target!.misconceptionId.localeCompare(b.target!.misconceptionId))[0];
  if (repeated?.target) {
    const id = repeated.target.misconceptionId;
    const label = mistakeNames[id] ?? id.toLowerCase().replaceAll("_", " ");
    return { skillId: repeated.target.skillId, rule: "remediation", reason: `Because you missed ${label} ${repeated.count} times this week.` };
  }
  const next = skills.filter((s) => s.prerequisites.every((id) => mastery(id) >= 0.6))
    .sort((a, b) => mastery(a.id) - mastery(b.id))[0];
  if (next) return { skillId: next.id, rule: "lowest", reason: `${next.title} is the ready skill with the lowest mastery (${Math.round(mastery(next.id) * 100)}%).` };
  const fallback = skills.find((s) => s.id === student.roadmapNext) ?? skills[0];
  return { skillId: fallback.id, rule: "roadmap", reason: `${fallback.title} is next on your roadmap.` };
}
