import { subjectsFor } from "./roadmap";
import { database } from "./db";
import { visibleVersions } from "./catalogue";
import { subjectPath } from "@/navigation";
import { questionIntent } from "./dialogue";
import type { ScreenState, TutorContext } from "@/tutor/context";

export async function getTutorContext(
  owner: string,
  screen: ScreenState,
  question?: TutorContext["currentQuestion"],
): Promise<TutorContext> {
  const { subjects, track, profile } = await subjectsFor(owner);
  const now = new Date(),
    date = now.toISOString().slice(0, 10);
  const available = subjects.filter((s) => s.selected);
  const db = database();
  const preferred = profile.subjectCode;
  const [work, skills] = await Promise.all([
    db.attempt.findMany({
      where: {
        userId: owner,
        mode: "LEARN",
        lessonVersion: {
          ...visibleVersions(),
          lesson: { topic: { trackCode: track.code } },
        },
      },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        completedAt: true,
        lessonVersion: { select: { lessonId: true, lesson: { select: { topic: { select: { title: true } } } } } },
      },
    }),
    db.skillMastery.findMany({
      where: { userId: owner, skill: { trackCode: track.code } },
      orderBy: { mastery: "asc" },
      select: {
        mastery: true,
        nextDueAt: true,
        skill: { select: { title: true, subjectCode: true } },
      },
    }),
  ]);
  const recentTopics = [...new Set(work.map(row => row.lessonVersion.lesson.topic.title))].slice(0, 5);
  const byDay = new Set(
    work.flatMap((a) =>
      a.completedAt ? [a.completedAt.toISOString().slice(0, 10)] : [],
    ),
  );
  let cursor = Date.parse(date),
    streak = 0;
  if (!byDay.has(date)) cursor -= 86400000;
  while (byDay.has(new Date(cursor).toISOString().slice(0, 10))) {
    streak++;
    cursor -= 86400000;
  }
  const prior = new Set(
    work
      .filter(
        (a) => a.completedAt && a.completedAt.toISOString().slice(0, 10) < date,
      )
      .map((a) => a.lessonVersion.lessonId),
  );
  const plan = available
    .sort((a, b) => Number(b.code === preferred) - Number(a.code === preferred))
    .flatMap((s) => {
      const weak = skills.find(
        (k) => k.skill.subjectCode === s.code && k.mastery < 0.7,
      )?.skill.title;
      const activeId = work.find(
        (a) =>
          !a.completedAt &&
          track.topics.some(
            (t) =>
              t.subjectCode === s.code &&
              t.lessons.some((l) => l.lessonId === a.lessonVersion.lessonId),
          ),
      )?.lessonVersion.lessonId;
      const lessons = track.topics
        .filter((t) => t.subjectCode === s.code)
        .sort(
          (a, b) =>
            Number(b.title === weak) - Number(a.title === weak) ||
            Number(b.title === recentTopics[0]) -
              Number(a.title === recentTopics[0]),
        )
        .flatMap((t) => t.lessons);
      if (activeId)
        lessons.sort(
          (a, b) =>
            Number(b.lessonId === activeId) - Number(a.lessonId === activeId),
        );
      const lesson = lessons.find((l) => !prior.has(l.lessonId));
      if (!lesson) return [];
      const attempt = work.find(
        (a) => a.lessonVersion.lessonId === lesson.lessonId,
      );
      return [
        {
          subject: s.name,
          topic: track.topics.find(t=>t.lessons.some(l=>l.id===lesson.id))?.title??lesson.title,
          done: work.some(
            (a) =>
              a.lessonVersion.lessonId === lesson.lessonId && a.completedAt,
          ),
          href:
            attempt && !attempt.completedAt
              ? "/lesson/" + attempt.id
              : subjectPath(s.code) +
                "?lesson=" +
                encodeURIComponent(lesson.id),
        },
      ];
    })
    .slice(0, 3);
  return {
    ...screen,
    recentMessages: screen.recentMessages.filter(
      (m) => questionIntent(m.text) !== "redirect",
    ),
    currentQuestion: question,
    student: {
      name: "learner",
      level: track.code as TutorContext["student"]["level"],
    },
    studyPreferences: {
      preferredSubject: preferred,
      recentTopics,
    },
    today: {
      date,
      streak,
      plan,
      dueReviews: skills.filter((s) => s.nextDueAt <= now).length,
    },
    weakTopics: skills
      .filter((s) => s.mastery < 0.7)
      .slice(0, 5)
      .map((s) => ({
        subject: s.skill.subjectCode,
        topic: s.skill.title,
        mastery: s.mastery,
      })),
  };
}
