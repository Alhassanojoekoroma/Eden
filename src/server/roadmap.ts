import { lessonSchema } from "@/lesson/contracts";
import { database } from "./db";
import {
  catalogue,
  roadmapLessons,
  requireConsent,
  visibleVersions,
} from "./catalogue";
import { missing } from "./errors";
export type RoadNode = {
  id: string;
  title: string;
  prompt: string;
  preview: boolean;
  module?: string;
  state: "completed" | "current" | "upcoming";
  topicId: string;
  locked: boolean;
  activeId: string | null;
  completedId: string | null;
};
export async function subjectsFor(userId: string, trackCode?: string) {
  const profile = await requireConsent(userId);
  const track = (await catalogue()).find(
    (t) => t.code === (trackCode ?? profile.trackCode),
  )!;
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
    selected:
      chosen.has(code) ||
      (track.code === profile.trackCode && code === profile.subjectCode),
    activities: track.topics
      .filter((t) => t.subjectCode === code)
      .flatMap((t) => t.lessons)
      .filter((l) => !l.lessonId.startsWith("course-")).length,
    count: track.topics
      .filter((t) => t.subjectCode === code)
      .flatMap((t) => t.lessons)
      .filter((l) => l.lessonId.startsWith("course-")).length,
  }));
  return { profile, track, subjects };
}
export async function roadmap(
  userId: string,
  code: string,
  trackCode?: string,
) {
  const { profile, track, subjects } = await subjectsFor(userId, trackCode);
  const subject = subjects.find(
    (s) =>
      s.code.replaceAll(" ", "-") ===
      code.replaceAll("%20", " ").replaceAll(" ", "-"),
  );
  if (!subject) missing();
  const versions = await database().lessonVersion.findMany({
    where: {
      ...visibleVersions(),
      lesson: {
        ...roadmapLessons,
        topic: { trackCode: track.code, subjectCode: subject.code },
      },
    },
    include: { lesson: { include: { topic: true } } },
    orderBy: [
      { lesson: { position: "asc" } },
      { lessonId: "asc" },
      { number: "desc" },
    ],
  });
  const seen = new Set<string>();
  const latest = versions.filter((v) => {
    if (seen.has(v.lessonId)) return false;
    seen.add(v.lessonId);
    return true;
  });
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
  const unfinishedTopics = new Set<string>();
  const nodes: RoadNode[] = latest.map((v) => {
    const own = attempts.filter((a) => a.lessonVersion.lessonId === v.lessonId);
    const done = own.find((a) => a.completedAt),
      active = own.find((a) => !a.completedAt);
    const definition = lessonSchema.parse(v.definition);
    const guided = v.lessonId.startsWith("course-");
    const locked =
      !done &&
      !active &&
      (track.code !== profile.trackCode ||
        (guided && unfinishedTopics.has(v.lesson.topicId)));
    if (guided && !done) unfinishedTopics.add(v.lesson.topicId);
    const state = done
      ? "completed"
      : !locked && !current
        ? "current"
        : "upcoming";
    if (state === "current") current = true;
    return {
      id: v.id,
      topicId: v.lesson.topicId,
      locked,
      title: v.title,
      prompt: definition.prompt,
      module: definition.module,
      preview: v.status === "IN_REVIEW",
      state,
      activeId: active?.id || null,
      completedId: done?.id || null,
    };
  });
  return { track: track.code, subject, nodes };
}
