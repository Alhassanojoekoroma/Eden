import { mockReviewLink } from "./revision-mock";
import { z } from "zod";
import { createHash } from "node:crypto";
import { database } from "./db";
import { visibleVersions, requireConsent } from "./catalogue";
import { lessonSchema, validInput, type Lesson } from "@/lesson/contracts";
import { rubricSchema } from "./content";
import { grade } from "./engine";
import { saveSkillGrade } from "./skill-progress";
import { examHintMessage } from "@/lesson/hint-ladder";
import { AppError, missing } from "./errors";
import { budget, lockedProfile } from "./attempts";
import type { Prisma } from "@/generated/prisma/client";
const include = {
  items: {
    orderBy: { position: "asc" as const },
    include: { lessonVersion: { include: { question: true, lesson: { select: { topicId: true } } } } },
  },
} as const;
type Exam = Prisma.MockExamGetPayload<{ include: typeof include }>;
type Tx = Prisma.TransactionClient;
export const mockInput = z.strictObject({
  key: z.uuid(),
  expectedRevision: z.int().nonnegative(),
  kind: z.enum(["save", "submit"]),
  currentIndex: z.int().min(0).max(31),
  answers: z.array(z.string().max(80)).max(32),
}).or(z.object({ kind: z.enum(["hint", "ask", "worked", "substep"]) }));
type Mutation = z.infer<typeof mockInput>;
export type MockView = {
  id: string;
  track: string;
  currentIndex: number;
  revision: number;
  deadline: string;
  serverNow: string;
  submittedAt: string | null;
  score: number | null;
  items: {
    position: number;
    section: string;
    lesson: Lesson;
    answer: string;
    correct?: boolean;
    explanation?: string;
    reviewHref?: string;
  }[];
};
function asView(row: Exam): MockView {
  const done = Boolean(row.submittedAt);
  return {
    id: row.id,
    track: row.trackCode,
    currentIndex: row.currentIndex,
    revision: row.revision,
    deadline: row.deadline.toISOString(),
    serverNow: new Date().toISOString(),
    submittedAt: row.submittedAt?.toISOString() || null,
    score: done ? row.score : null,
    items: row.items.map((it) => ({
      position: it.position,
      section: it.section,
      lesson: lessonSchema.parse(it.lessonVersion.definition),
      answer: it.answer,
      ...(done
        ? {
            correct: !!it.correct,
            reviewHref: mockReviewLink(it.lessonVersion.lessonId),
            explanation: rubricSchema.parse(it.lessonVersion.question.rubric)
              .explanation,
          }
        : {}),
    })),
  };
}
export const visibleMockItems = () => ({
  items: { every: { lessonVersion: visibleVersions("MOCK") } },
});
async function owned(tx: Tx, who: string, id: string, checkVisibility = true) {
  await lockedProfile(tx, who);
  await tx.$queryRaw`SELECT id FROM "MockExam" WHERE id=${id} AND "userId"=${who} FOR UPDATE`;
  const row = await tx.mockExam.findFirst({
    where: { id, userId: who, ...(checkVisibility ? visibleMockItems() : {}) },
    include,
  });
  if (!row) missing();
  return row;
}
async function finish(tx: Tx, row: Exam, when: Date) {
  let score = 0;
  for (const it of row.items) {
    const lesson = lessonSchema.parse(it.lessonVersion.definition);
    const mark = validInput(lesson, it.answer) ? grade(lesson, rubricSchema.parse(it.lessonVersion.question.rubric), it.answer) : undefined;
    const correct = mark?.correct ?? false;
    if (mark) await saveSkillGrade(tx, row.userId, it.lessonVersion.lesson.topicId,
      "mock/" + row.id + "/" + it.position, mark, 0, new Date());
    if (correct) score++;
    await tx.mockItem.update({
      where: { examId_position: { examId: row.id, position: it.position } },
      data: { correct },
    });
  }
  return tx.mockExam.update({
    where: { id: row.id },
    data: { score, submittedAt: when, revision: { increment: 1 } },
    include,
  });
}
async function settle(tx: Tx, row: Exam) {
  return !row.submittedAt && row.deadline.getTime() <= Date.now()
    ? finish(tx, row, row.deadline)
    : row;
}
export async function availableMock(
  track: string,
  form: "core" | "revision" = "core",
) {
  const versions = await database().lessonVersion.findMany({
    where: {
      ...visibleVersions("MOCK"),
      lessonId: {
        startsWith: form === "core" ? "mock-item-" : "mock-revision-",
      },
      lesson: { topic: { trackCode: track } },
    },
    include: {
      lesson: {
        include: {
          topic: { include: { mapping: { include: { subject: true } } } },
        },
      },
    },
    orderBy: [{ lesson: { position: "asc" } }, { number: "desc" }],
  });
  const seen = new Set<string>();
  return versions.flatMap((v) => {
    if (seen.has(v.lessonId)) return [];
    seen.add(v.lessonId);
    return [{ id: v.id, section: v.lesson.topic.mapping.subject.name }];
  });
}
export const mockMinutes = 12;
export async function startMock(
  who: string,
  key: string,
  form: "core" | "revision" = "core",
) {
  const profile = await requireConsent(who);
  const versions = await availableMock(profile.trackCode, form);
  if (!versions.length)
    throw new AppError(
      "NO_ITEMS",
      409,
      "This track has no available mock items.",
    );
  return database().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id=${who} FOR UPDATE`;
    const consent = await tx.learnerProfile.findUnique({
      where: { userId: who },
    });
    if (
      !consent ||
      consent.trackCode !== profile.trackCode ||
      consent.consentVersion !== profile.consentVersion
    )
      throw new AppError("PREFERENCES_CHANGED", 409, "Reload your exam track.");
    const duplicate = await tx.mockStart.findUnique({
      where: { userId_key: { userId: who, key } },
    });
    if (duplicate) return { id: duplicate.examId };
    if (!(await budget(tx, "mock-start/" + who, 24, 3600000)))
      throw new AppError("RATE_LIMIT", 429, "Please try again later.");
    const active = await tx.mockExam.findFirst({
      where: { userId: who, trackCode: profile.trackCode, submittedAt: null },
    });
    if (active) {
      const existing = await owned(tx, who, active.id, false);
      const visible = await tx.mockExam.count({
        where: { id: existing.id, ...visibleMockItems() },
      });
      const current = visible
        ? await settle(tx, existing)
        : await finish(tx, existing, new Date());
      if (!current.submittedAt) {
        await tx.mockStart.create({
          data: { userId: who, key, examId: current.id },
        });
        return { id: current.id };
      }
    }
    if (!(await budget(tx, "mock/" + who, 12, 3600000)))
      throw new AppError("RATE_LIMIT", 429, "Please try again later.");
    const exam = await tx.mockExam.create({
      data: {
        userId: who,
        trackCode: profile.trackCode,
        startKey: key,
        deadline: new Date(Date.now() + mockMinutes * 60000),
        items: {
          create: versions.map((v, position) => ({
            position,
            lessonVersionId: v.id,
            section: v.section,
          })),
        },
      },
      select: { id: true },
    });
    await tx.mockStart.create({ data: { userId: who, key, examId: exam.id } });
    return exam;
  });
}
export async function readMock(who: string, id: string) {
  return database().$transaction(async (tx) =>
    asView(await settle(tx, await owned(tx, who, id))),
  );
}
export async function changeMock(who: string, id: string, data: Mutation) {
  if (!("answers" in data)) throw new AppError("TUTOR_DISABLED", 403, examHintMessage);
  const fingerprint = createHash("sha256")
    .update(
      JSON.stringify([
        data.kind,
        data.expectedRevision,
        data.currentIndex,
        data.answers,
      ]),
    )
    .digest("hex");
  return database().$transaction(
    async (tx) => {
      let row = await settle(tx, await owned(tx, who, id));
      const previous = await tx.mockEvent.findUnique({
        where: { examId_key: { examId: id, key: data.key } },
      });
      if (previous && previous.fingerprint !== fingerprint)
        throw new AppError("KEY_CONFLICT", 409, "Use a new request.");
      if (previous || row.submittedAt) return asView(row);
      if (row.revision !== data.expectedRevision)
        throw new AppError(
          "STALE_REVISION",
          409,
          "Saved answers changed in another tab. Reload them before continuing.",
        );
      if (!(await budget(tx, "mock-edit/" + who, 180, 60000)))
        throw new AppError("RATE_LIMIT", 429, "Please wait and retry.");
      if (
        data.answers.length !== row.items.length ||
        data.currentIndex >= row.items.length ||
        data.answers.some(
          (answer, i) =>
            !validInput(
              lessonSchema.parse(row.items[i].lessonVersion.definition),
              answer,
              true,
            ),
        )
      )
        throw new AppError(
          "INVALID_ANSWER",
          422,
          "Choose an available answer.",
        );
      for (const it of row.items) {
        const answer = data.answers[it.position];
        if (answer !== it.answer) {
          await tx.mockItem.update({
            where: { examId_position: { examId: id, position: it.position } },
            data: { answer },
          });
          it.answer = answer;
        }
      }
      await tx.mockEvent.create({
        data: { examId: id, key: data.key, fingerprint },
      });
      if (data.kind === "submit") {
        row = await finish(tx, row, new Date());
      } else {
        row = await tx.mockExam.update({
          where: { id },
          data: { currentIndex: data.currentIndex, revision: { increment: 1 } },
          include,
        });
      }
      return asView(row);
    },
    { timeout: 18000 },
  );
}
