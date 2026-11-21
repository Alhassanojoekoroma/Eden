import { config } from "dotenv";
import { database } from "../src/server/db";
import { fixtures } from "../src/server/content";

config({ path: [".env.local", ".env"], quiet: true });
const db = database();
try {
  await db.$transaction(
    async (tx) => {
      for (const [code, name] of [
        ["NPSE", "National Primary School Examination"],
        ["BECE", "Basic Education Certificate Examination"],
        ["WASSCE", "West African Senior School Certificate Examination"],
      ]) {
        await tx.examTrack.upsert({
          where: { code },
          create: { code, name },
          update: {},
        });
      }
      for (const {
        lesson,
        rubric,
        track,
        subject,
        topicId,
        topic,
        source,
      } of fixtures) {
        const subjectCode = subject.toLowerCase(),
          id = lesson.id,
          versionId = id + "-v" + lesson.version;
        await tx.subject.upsert({
          where: { code: subjectCode },
          create: { code: subjectCode, name: subject },
          update: {},
        });
        await tx.trackSubject.upsert({
          where: { trackCode_subjectCode: { trackCode: track, subjectCode } },
          create: { trackCode: track, subjectCode },
          update: {},
        });
        await tx.topic.upsert({
          where: { id: topicId },
          create: { id: topicId, title: topic, trackCode: track, subjectCode },
          update: {},
        });
        await tx.lesson.upsert({
          where: { id },
          create: { id, topicId },
          update: {},
        });
        await tx.question.upsert({ where: { id }, create: { id }, update: {} });
        await tx.questionVersion.upsert({
          where: { id: versionId },
          create: {
            id: versionId,
            questionId: id,
            number: lesson.version,
            rubric,
            provenance: source,
            rights: "EDEN_ORIGINAL",
          },
          update: {},
        });
        await tx.lessonVersion.upsert({
          where: { id: versionId },
          create: {
            id: versionId,
            lessonId: id,
            number: lesson.version,
            title: lesson.title,
            definition: lesson,
            questionVersionId: versionId,
            status: "PREVIEW",
          },
          update: {},
        });
      }
    },
    { maxWait: 20000, timeout: 90000 },
  );
  console.log("Seeded original preview versions:", fixtures.length);
} finally {
  await db.$disconnect();
}
