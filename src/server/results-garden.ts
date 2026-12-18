import { createHmac } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { privacyVersion, type Catalogue } from "@/lesson/contracts";
import { subjectPath } from "@/navigation";
import { database } from "./db";
import { LESSONS } from "@/tutor/lessons";

export function curriculumFlowers<T extends { code: string; name: string }>(subjects: T[], track: Catalogue[number], done: Set<string>) {
  return subjects.map(subject => {
    const topics = track.topics.filter(t => t.subjectCode === subject.code).map(t => ({
      id: t.id, title: t.title, total: t.lessons.length,
      completed: t.lessons.filter(l => done.has(l.lessonId)).length,
      href: subjectPath(subject.code) + "?lesson=" + encodeURIComponent((t.lessons.find(l => !done.has(l.lessonId)) ?? t.lessons[0]).id),
    }));
    return { subject, topics, completed: topics.reduce((sum, t) => sum + t.completed, 0) };
  });
}

export function boardTrack(level: string) {
  return level.startsWith("P") ? "NPSE" : level.startsWith("JSS") ? "BECE" : "WASSCE";
}

// Results keeps the rolling, per-track comparison. Home uses the same eligibility
// rules across all tracks, from Monday midnight in Sierra Leone (UTC).
export function learningLeaders(userId: string, track: string, days: 3 | 7 | 30, end = new Date()) {
  return rankLearners(userId, new Date(+end - days * 86_400_000), end, track);
}

export function weeklyLeaders(userId: string, end = new Date()) {
  const monday = new Date(end);
  monday.setUTCHours(0, 0, 0, 0);
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
  return rankLearners(userId, monday, end);
}

async function rankLearners(userId: string, start: Date, end: Date, track?: string) {
  const classIds = LESSONS.filter(l => !track || boardTrack(l.level) === track).map(l => "class-v5-" + l.id);
  const leaders = await database().$queryRaw<{ userId: string; activities: number; subjects: number; days: number }[]>`
    SELECT a."userId", count(DISTINCT l.id)::int AS activities,
      count(DISTINCT t."subjectCode")::int AS subjects, count(DISTINCT a."completedAt"::date)::int AS days
    FROM "Attempt" a JOIN "LessonVersion" v ON v.id = a."lessonVersionId"
    JOIN "Lesson" l ON l.id = v."lessonId" JOIN "Topic" t ON t.id = l."topicId"
    JOIN "QuestionVersion" q ON q.id = v."questionVersionId"
    JOIN "LearnerProfile" p ON p."userId" = a."userId"
    WHERE p."consentVersion" = ${privacyVersion}
      ${track ? Prisma.sql`AND p."trackCode" = ${track} AND t."trackCode" = ${track}` : Prisma.empty}
      AND a."completedAt" BETWEEN ${start} AND ${end}
      AND a.mode IN ('LEARN', 'PRACTICE') AND v.purpose = 'LEARNING'
      AND ((q.rights = 'EDEN_ORIGINAL' AND (
        (v.status = 'PUBLISHED' AND EXISTS (SELECT 1 FROM "ContentReview" r WHERE r."lessonVersionId" = v.id AND r.approved))
        OR (${process.env.EDEN_PREVIEW_CONTENT === "true"} AND v.status = 'PREVIEW')))
        OR v.id IN (${classIds.length ? Prisma.join(classIds) : Prisma.sql`NULL`}))
    GROUP BY a."userId" ORDER BY activities DESC, min(a."completedAt") ASC, a."userId" ASC
    LIMIT ${track ? 3 : 30}`;
  const scope = track ?? start.toISOString();
  return leaders.map(row => ({
    label: row.userId === userId ? "You" : "Learner " + createHmac("sha256", process.env.AUTH_SECRET!).update(scope + "/" + row.userId).digest("hex").slice(0, 6).toUpperCase(),
    activities: row.activities,
    subjects: row.subjects,
    days: row.days,
  }));
}
