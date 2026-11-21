import { lessonSchema } from "@/lesson/contracts";
import { database } from "./db";
import { catalogue, requireConsent, visibleVersions } from "./catalogue";
import { missing } from "./errors";
export type RoadNode = {
  id: string;
  title: string;
  prompt: string;
  preview: boolean;
  state: "completed" | "current" | "upcoming";
  activeId: string | null;
  completedId: string | null;
};
export async function subjectsFor(userId: string) {
  const profile = await requireConsent(userId);
  const track = (await catalogue()).find((t) => t.code === profile.trackCode)!;
  const chosen = new Set(
    profile.subjects
      .filter((s) => s.trackCode === track.code)
      .map((s) => s.subjectCode),
  );
  const subjects = [
    ...new Map(track.topics.map((t) => [t.subjectCode, t.subject])).entries(),
  ].map(([code, name]) => ({
    code,
    name,
    selected: chosen.has(code) || code === profile.subjectCode,
    count: track.topics
      .filter((t) => t.subjectCode === code)
      .flatMap((t) => t.lessons).length,
  }));
  return { profile, track, subjects };
}
export async function roadmap(userId: string, code: string) {
  const { track, subjects } = await subjectsFor(userId);
  const subject = subjects.find((s) => s.code === code);
  if (!subject) missing();
  const versions = await database().lessonVersion.findMany({
    where: {
      ...visibleVersions(),
      lesson: { topic: { trackCode: track.code, subjectCode: code } },
    },
    include: { lesson: { include: { topic: true } } },
    orderBy: [
      { lesson: { position: "asc" } },
      { lessonId: "asc" },
      { number: "desc" },
    ],
  });
  const latest = versions.filter(
    (v, i) =>
      !versions.slice(0, i).some((other) => other.lessonId === v.lessonId),
  );
  const attempts = await database().attempt.findMany({
    where: {
      userId,
      mode: "LEARN",
      lessonVersion: { lessonId: { in: latest.map((v) => v.lessonId) } },
    },
    select: {
      id: true,
      completedAt: true,
      lessonVersion: { select: { lessonId: true } },
    },
    orderBy: { updatedAt: "desc" },
  });
  let current = false;
  const nodes: RoadNode[] = latest.map((v) => {
    const own = attempts.filter((a) => a.lessonVersion.lessonId === v.lessonId);
    const done = own.find((a) => a.completedAt),
      active = own.find((a) => !a.completedAt);
    const state = done ? "completed" : !current ? "current" : "upcoming";
    if (state === "current") current = true;
    return {
      id: v.id,
      title: v.title,
      prompt: lessonSchema.parse(v.definition).prompt,
      preview: v.status === "IN_REVIEW",
      state,
      activeId: active?.id || null,
      completedId: done?.id || null,
    };
  });
  return { track: track.code, subject, nodes };
}
