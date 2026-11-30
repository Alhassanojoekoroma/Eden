import { lessonSchema, trackCodeSchema } from "@/lesson/contracts";
import { database } from "./db";
import {
  catalogue,
  roadmapLessons,
  requireConsent,
  visibleVersions,
} from "./catalogue";
import { missing } from "./errors";
import { dayMs, pickNextStep } from "@/lesson/mastery";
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
  const enrolled = profile.trackCode === track.code && subject.selected;
  const available = nodes.filter((n) => !n.locked);
  const now = new Date();
  let nextStep = null;
  if (enrolled && available.length) {
    const db = database();
    const [records, mistakes, prerequisites] = await Promise.all([
      db.skillMastery.findMany({ where: { userId } }),
      db.misconceptionEvidence.findMany({ where: { userId, seenAt: { gte: new Date(now.getTime() - 7 * dayMs), lte: now } } }),
      db.skillPrerequisite.findMany({ where: { skillId: { in: available.map((n) => n.topicId) } } }),
    ]);
    const topics = new Map(latest.map((v) => [v.lesson.topicId, v.lesson.topic.title]));
    const skills = [...new Set(available.map((n) => n.topicId))].map((id) => ({
      id, title: topics.get(id)!, prerequisites: prerequisites.filter((p) => p.skillId === id).map((p) => p.requiredId),
    }));
    const choice = pickNextStep({ skills, records: new Map(records.map((r) => [r.skillId, r])), mistakes,
      roadmapNext: nodes.find((n) => n.state === "current")?.topicId }, now);
    if (choice) {
      const matching = available.filter((n) => n.topicId === choice.skillId);
      const next = matching.find((n) => n.activeId) ?? matching.find((n) => !n.completedId) ?? matching[0];
      nextStep = { ...choice, lessonVersionId: next.id };
    }
  }
  const check =
    enrolled &&
    (await database().attemptStart.findFirst({
      where: {
        userId,
        key: {
          startsWith: "starting-check/" + track.code + "/" + subject.code + "/",
        },
      },
      select: { attemptId: true },
    }));
  return {
    track: trackCodeSchema.parse(track.code),
    subject,
    nodes,
    nextStep,
    startingCheck:
      enrolled && nodes.length > 0
        ? { attemptId: check ? check.attemptId : null }
        : null,
    resume: attempts.find((a) => !a.completedAt)?.lessonVersion.lessonId,
  };
}
