import { config } from "dotenv";
import { database } from "../src/server/db";
import { library } from "../src/server/library";
import { bank, courses } from "../src/server/study-library";
import { revisionMock } from "../src/server/revision-mock";
import { mockLibrary } from "../src/server/mock-content";
config({ path: [".env.local", ".env"], quiet: true });
await import("../scripts/" + "check-local-db.mjs");
const db = database();
const tracks = [
  ["NPSE", "National Primary School Examination"],
  ["BECE", "Basic Education Certificate Examination"],
  ["WASSCE", "West African Senior School Certificate Examination"],
];
const rows = [
  ...[...library, ...courses, ...bank].map((f) => ({
    ...f,
    purpose: "LEARNING",
  })),
  ...mockLibrary,
  ...revisionMock,
].map((f) => ({
  ...f,
  subjectCode: f.subject.toLowerCase(),
  versionId: f.lesson.id + "-v" + f.lesson.version,
}));
try {
  await db.$transaction(
    async (tx) => {
      await tx.examTrack.createMany({
        data: tracks.map(([code, name]) => ({ code, name })),
        skipDuplicates: true,
      });
      await tx.subject.createMany({
        data: rows.map((f) => ({ code: f.subjectCode, name: f.subject })),
        skipDuplicates: true,
      });
      await tx.trackSubject.createMany({
        data: rows.map((f) => ({
          trackCode: f.track,
          subjectCode: f.subjectCode,
        })),
        skipDuplicates: true,
      });
      await tx.topic.createMany({
        data: rows.map((f) => ({
          id: f.topicId,
          title: f.topic,
          trackCode: f.track,
          subjectCode: f.subjectCode,
        })),
        skipDuplicates: true,
      });
      await tx.lesson.createMany({
        data: rows.map((f) => ({
          id: f.lesson.id,
          topicId: f.topicId,
          position: f.position,
        })),
        skipDuplicates: true,
      });
      await tx.question.createMany({
        data: rows.map((f) => ({ id: f.lesson.id })),
        skipDuplicates: true,
      });
      await tx.questionVersion.createMany({
        data: rows.map((f) => ({
          id: f.versionId,
          questionId: f.lesson.id,
          number: f.lesson.version,
          rubric: f.rubric,
          provenance: f.source,
          rights: "EDEN_ORIGINAL",
        })),
        skipDuplicates: true,
      });
      await tx.lessonVersion.createMany({
        data: rows.map((f) => ({
          id: f.versionId,
          lessonId: f.lesson.id,
          number: f.lesson.version,
          title: f.lesson.title,
          definition: f.lesson,
          questionVersionId: f.versionId,
          purpose: f.purpose,
          status: "IN_REVIEW" as const,
        })),
        skipDuplicates: true,
      });
    },
    { maxWait: 20000, timeout: 90000 },
  );
  console.log(
    "Verified original catalogue seed:",
    new Set(library.map((r) => r.lesson.id)).size,
    "learning exercises and",
    mockLibrary.length + revisionMock.length,
    "mock questions,",
    courses.length,
    "study sequences and",
    bank.length,
    "distinct bank items.",
  );
} finally {
  await db.$disconnect();
}
