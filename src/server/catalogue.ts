import { cache } from "react";
import { database } from "./db";
import {
  privacyVersion,
  type Catalogue,
  type ProfileInput,
} from "@/lesson/contracts";
import { AppError, missing } from "./errors";
import type { Prisma } from "@/generated/prisma/client";

export function visibleVersions(
  purpose: "LEARNING" | "MOCK" = "LEARNING",
): Prisma.LessonVersionWhereInput {
  const published: Prisma.LessonVersionWhereInput = {
    status: "APPROVED",
    question: { rights: "EDEN_ORIGINAL" },
    reviews: { some: { approved: true } },
  };
  return process.env.EDEN_PREVIEW_CONTENT === "true"
    ? {
        purpose,
        OR: [
          published,
          { status: "IN_REVIEW", question: { rights: "EDEN_ORIGINAL" } },
        ],
      }
    : { ...published, purpose };
}
export const roadmapLessons: Prisma.LessonWhereInput = {
  NOT: [
    { id: { startsWith: "eden-original-" } },
    { id: { startsWith: "eden-study-" } },
    { id: { startsWith: "mix-" } },
  ],
};
export const catalogue = cache(async function catalogue(): Promise<Catalogue> {
  const tracks = await database().examTrack.findMany({
    include: {
      subjects: {
        include: {
          subject: true,
          topics: {
            orderBy: { title: "asc" },
            include: {
              lessons: {
                where: roadmapLessons,
                orderBy: [{ position: "asc" }, { id: "asc" }],
                include: {
                  versions: {
                    where: visibleVersions(),
                    orderBy: { number: "desc" },
                    take: 1,
                    select: { id: true, title: true, status: true },
                  },
                },
              },
            },
          },
        },
      },
    },
  });
  return tracks
    .sort(
      (a, b) =>
        ["NPSE", "BECE", "WASSCE"].indexOf(a.code) -
        ["NPSE", "BECE", "WASSCE"].indexOf(b.code),
    )
    .map((track) => ({
      code: track.code,
      name: track.name,
      topics: track.subjects
        .flatMap((mapping) =>
          mapping.topics.map((topic) => ({
            id: topic.id,
            title: topic.title,
            subjectCode: mapping.subject.code,
            subject: mapping.subject.name,
            lessons: topic.lessons.flatMap((l) =>
              l.versions.map((v) => ({
                id: v.id,
                lessonId: l.id,
                title: v.title,
                preview: v.status === "IN_REVIEW",
                position: l.position,
              })),
            ),
          })),
        )
        .filter((t) => t.lessons.length)
        .sort(
          (a, b) =>
            Math.min(...a.lessons.map((l) => l.position)) -
              Math.min(...b.lessons.map((l) => l.position)) ||
            a.title.localeCompare(b.title),
        ),
    }));
});
export const profileFor = cache((userId: string) =>
  database().learnerProfile.findUnique({
    where: { userId },
    include: { subjects: true, user: { select: { name: true } } },
  }),
);
export async function requireConsent(userId: string) {
  const profile = await profileFor(userId);
  if (profile?.consentVersion !== privacyVersion)
    throw new AppError(
      "CONSENT_REQUIRED",
      403,
      "Complete your learning preferences first.",
    );
  return profile;
}
export async function saveProfile(userId: string, input: ProfileInput) {
  const track = (await catalogue()).find((t) => t.code === input.trackCode);
  if (
    !track?.topics.some(
      (t) => t.id === input.topicId && t.subjectCode === input.subjectCode,
    )
  )
    missing();
  const { trackCode, subjectCode, topicId, experience } = input;
  const data = {
    trackCode,
    subjectCode,
    topicId,
    experience,
    consentVersion: privacyVersion,
    consentAt: new Date(),
    ...(input.audioEnabled === undefined ? {} : { audioEnabled: input.audioEnabled }),
  };
  const codes = [...new Set(input.subjectCodes || [subjectCode])];
  if (
    !codes.includes(subjectCode) ||
    codes.some((c) => !track.topics.some((t) => t.subjectCode === c))
  )
    missing();
  return database().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id=${userId} FOR UPDATE`;
    const old = await tx.learnerProfile.findUnique({ where: { userId } });
    const profile = await tx.learnerProfile.upsert({
      where: { userId },
      create: { userId, audioEnabled: true, ...data },
      update: data,
    });
    // Older clients send only a starting subject. Only an explicit selection replaces enrolments.
    if (input.subjectCodes) {
      await tx.learnerSubject.deleteMany({
        where: { userId, trackCode, subjectCode: { notIn: codes } },
      });
    }
    await tx.learnerSubject.createMany({
      data: codes.map((subjectCode) => ({ userId, trackCode, subjectCode })),
      skipDuplicates: true,
    });
    if (input.displayName !== undefined)
      await tx.user.update({
        where: { id: userId },
        data: { name: input.displayName || null },
      });
    if (old?.consentVersion !== privacyVersion)
      await tx.consentRecord.create({
        data: { userId, version: privacyVersion, granted: true },
      });
    return profile;
  });
}
export async function progressFor(userId: string) {
  const [mastery, latest] = await Promise.all([
    database().mastery.findMany({
      where: { userId },
      include: { topic: { select: { title: true } } },
      orderBy: { updatedAt: "desc" },
    }),
    database().attempt.findMany({
      where: { userId, lessonVersion: visibleVersions() },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        mode: true,
        score: true,
        completedAt: true,
        hintCount: true,
        updatedAt: true,
        lessonVersion: {
          select: {
            id: true,
            title: true,
            lesson: { select: { topicId: true } },
          },
        },
      },
      take: 12,
    }),
  ]);
  return { mastery, latest };
}
