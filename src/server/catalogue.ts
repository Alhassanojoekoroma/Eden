import { database } from "./db";
import {
  privacyVersion,
  type Catalogue,
  type ProfileInput,
} from "@/lesson/contracts";
import { AppError, missing } from "./errors";
import type { Prisma } from "@/generated/prisma/client";

export function visibleVersions(): Prisma.LessonVersionWhereInput {
  const published: Prisma.LessonVersionWhereInput = {
    status: "PUBLISHED",
    question: { rights: "EDEN_ORIGINAL" },
    reviews: { some: { approved: true } },
  };
  return process.env.EDEN_PREVIEW_CONTENT === "true"
    ? {
        OR: [
          published,
          { status: "PREVIEW", question: { rights: "EDEN_ORIGINAL" } },
        ],
      }
    : published;
}
export async function catalogue(): Promise<Catalogue> {
  const tracks = await database().examTrack.findMany({
    include: {
      subjects: {
        include: {
          subject: true,
          topics: {
            orderBy: { title: "asc" },
            include: {
              lessons: {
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
                title: v.title,
                preview: v.status === "PREVIEW",
              })),
            ),
          })),
        )
        .filter((t) => t.lessons.length),
    }));
}
export const profileFor = (userId: string) =>
  database().learnerProfile.findUnique({ where: { userId } });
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
  };
  return database().learnerProfile.upsert({
    where: { userId },
    create: { userId, ...data },
    update: data,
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
