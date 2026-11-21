import type { Attempt, Prisma } from "@/generated/prisma/client";
import {
  lessonSchema,
  type Mode,
  type Snapshot,
  type StudentEvent,
} from "@/lesson/contracts";
import { database } from "./db";
import { privateQuestion, tutorReply, modelReply } from "./dialogue";
import { privacyVersion } from "@/lesson/contracts";
import { requireConsent, visibleVersions } from "./catalogue";
import { AppError, missing } from "./errors";
import { rubricSchema } from "./content";
import { independentWin, transition, type Outcome } from "./engine";
import { choosePlan, structuredProvider } from "./tutor";

function snapshot(row: Attempt): Snapshot {
  const {
    id,
    mode,
    revision,
    answer,
    submissions,
    hintCount,
    worked,
    score,
    completedAt,
  } = row;
  return {
    id,
    mode,
    revision,
    answer,
    submissions,
    hintCount,
    worked,
    score,
    completed: completedAt !== null,
  };
}
async function owned(tx: Prisma.TransactionClient, userId: string, id: string) {
  const attempt = await tx.attempt.findFirst({
    where: { id, userId, lessonVersion: visibleVersions() },
    include: { lessonVersion: { include: { question: true, lesson: true } } },
  });
  if (!attempt) missing();
  return attempt;
}
export async function readAttempt(userId: string, id: string) {
  await requireConsent(userId);
  const row = await owned(database(), userId, id);
  const state = snapshot(row);
  const lesson = lessonSchema.parse(row.lessonVersion.definition);
  const last = await database().attemptEvent.findFirst({
    where: { attemptId: id, attempt: { userId } },
    orderBy: { revision: "desc" },
  });
  const result = last?.result as unknown as Outcome | undefined;
  return {
    state,
    lesson,
    versionId: row.lessonVersionId,
    feedback: result?.feedback,
    plan: result?.plan,
    source: result?.source,
    explanation:
      state.completed || state.worked
        ? rubricSchema.parse(row.lessonVersion.question.rubric).explanation
        : undefined,
  };
}
export async function budget(
  tx: Prisma.TransactionClient,
  key: string,
  maximum: number,
  windowMs: number,
) {
  const now = Date.now(),
    interval = Math.floor(now / windowMs);
  const expires = new Date((interval + 1) * windowMs);
  const rows = await tx.$queryRaw<{ count: number }[]>`
    INSERT INTO "UsageBucket" ("key", "count", "expiresAt") VALUES (${key + "/" + interval}, 1, ${expires})
    ON CONFLICT ("key") DO UPDATE SET "count" = "UsageBucket"."count" + 1
    WHERE "UsageBucket"."count" < ${maximum} RETURNING "count"`;
  return rows.length === 1;
}
export async function lockedProfile(
  tx: Prisma.TransactionClient,
  userId: string,
) {
  const rows = await tx.$queryRaw<
    { trackCode: string }[]
  >`SELECT "trackCode" FROM "LearnerProfile"
    WHERE "userId" = ${userId} AND "consentVersion" = ${privacyVersion} FOR SHARE`;
  if (!rows.length)
    throw new AppError(
      "CONSENT_REQUIRED",
      403,
      "Complete your learning preferences first.",
    );
  return rows[0];
}
export async function startAttempt(
  userId: string,
  versionId: string,
  mode: Mode,
  key: string,
) {
  return database().$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
      const profile = await lockedProfile(tx, userId);
      const request = await tx.attemptStart.findUnique({
        where: { userId_key: { userId, key } },
        include: { attempt: true },
      });
      const requested = request?.attempt;
      if (
        requested &&
        (requested.lessonVersionId !== versionId || requested.mode !== mode)
      )
        throw new AppError("KEY_CONFLICT", 409, "Start a new request.");
      const version = await tx.lessonVersion.findFirst({
        where: {
          id: versionId,
          ...visibleVersions(),
          lesson: { topic: { trackCode: profile.trackCode } },
        },
      });
      if (!version) missing();
      if (requested) return snapshot(requested);
      const active = await tx.attempt.findFirst({
        where: { userId, lessonVersionId: versionId, mode, completedAt: null },
      });
      if (!(await budget(tx, "start/" + userId, 40, 3600000)))
        throw new AppError(
          "RATE_LIMIT",
          429,
          "Take a break and try again later.",
        );
      const attempt =
        active ??
        (await tx.attempt.create({
          data: { userId, lessonVersionId: versionId, mode },
        }));
      await tx.attemptStart.create({
        data: { userId, key, attemptId: attempt.id },
      });
      return snapshot(attempt);
    },
    { timeout: 12000, maxWait: 10000 },
  );
}
export async function applyEvent(
  userId: string,
  id: string,
  event: StudentEvent,
): Promise<Outcome> {
  return database().$transaction(
    async (tx) => {
      await lockedProfile(tx, userId);
      // Serialize the read/evaluate/write, including mastery and retries, across tabs and instances.
      await tx.$queryRaw`SELECT id FROM "Attempt" WHERE id = ${id} AND "userId" = ${userId} FOR UPDATE`;
      const row = await owned(tx, userId, id);
      const duplicate = await tx.attemptEvent.findUnique({
        where: { attemptId_eventId: { attemptId: id, eventId: event.eventId } },
      });
      const savedRequest =
        event.action.kind === "ask"
          ? { ...event, action: privateQuestion(event.action) }
          : event;
      if (duplicate) {
        const original = duplicate.request as unknown as StudentEvent;
        if (
          original.expectedRevision !== event.expectedRevision ||
          original.action.kind !== event.action.kind ||
          (event.action.kind === "ask" &&
            (original.action as unknown as { digest?: string }).digest !==
              privateQuestion(event.action).digest) ||
          ("value" in original.action ? original.action.value : undefined) !==
            ("value" in event.action ? event.action.value : undefined)
        )
          throw new AppError(
            "KEY_CONFLICT",
            409,
            "This request identifier has already been used.",
          );
        return duplicate.result as unknown as Outcome;
      }
      if (row.revision !== event.expectedRevision)
        throw new AppError(
          "STALE_LESSON_REVISION",
          409,
          "This lesson changed in another tab. Reload to continue.",
        );
      if (!(await budget(tx, "events/" + userId, 180, 60000)))
        throw new AppError(
          "RATE_LIMIT",
          429,
          "Please wait a moment and try again.",
        );
      const lesson = lessonSchema.parse(row.lessonVersion.definition);
      const rubric = rubricSchema.parse(row.lessonVersion.question.rubric);
      const { outcome, offerHint } = transition(
        snapshot(row),
        lesson,
        rubric,
        event.action,
      );
      const state = outcome.state;
      if (offerHint) {
        const cloud =
          process.env.EDEN_TUTOR_PROVIDER === "structured" &&
          row.lessonVersion.status === "APPROVED" &&
          (await budget(tx, "model/" + userId, 8, 86400000)) &&
          (await budget(tx, "model/global", 200, 86400000));
        if (event.action.kind === "ask") {
          if (!(await budget(tx, "talk/" + userId, 24, 15 * 60000)))
            throw new AppError(
              "RATE_LIMIT",
              429,
              "Take a short break before asking again.",
            );
          const history = await tx.attemptEvent.findMany({
            where: { attemptId: id, kind: { in: ["ask", "hint", "check"] } },
            orderBy: { revision: "desc" },
            select: { result: true },
            take: 3,
          });
          const captions = history.flatMap((r) => {
            const a = (r.result as unknown as Outcome).plan?.actions[0];
            return a?.type === "speak" ? [a.text] : [];
          });
          Object.assign(
            outcome,
            await tutorReply(
              lesson,
              rubric,
              state,
              event.action,
              captions,
              cloud ? modelReply : undefined,
            ),
          );
        } else
          Object.assign(
            outcome,
            await choosePlan(
              lesson,
              rubric,
              state.hintCount,
              state.revision,
              state.mode,
              cloud ? structuredProvider : undefined,
            ),
          );
        await tx.tutorSession.upsert({
          where: { attemptId: id },
          create: { attemptId: id, turns: 1, lastSource: outcome.source! },
          update: { turns: { increment: 1 }, lastSource: outcome.source! },
        });
      }
      await tx.attempt.update({
        where: { id, userId },
        data: {
          answer: state.answer,
          revision: state.revision,
          submissions: state.submissions,
          hintCount: state.hintCount,
          worked: state.worked,
          score: state.score,
          completedAt: state.completed ? new Date() : null,
        },
      });
      if (state.completed) {
        const topicId = row.lessonVersion.lesson.topicId,
          win = Number(independentWin(state));
        await tx.mastery.upsert({
          where: { userId_topicId: { userId, topicId } },
          create: { userId, topicId, completions: 1, independentWins: win },
          update: {
            completions: { increment: 1 },
            independentWins: { increment: win },
          },
        });
      }
      await tx.attemptEvent.create({
        data: {
          attemptId: id,
          eventId: event.eventId,
          revision: state.revision,
          kind: event.action.kind,
          targetId: offerHint
            ? rubric.hints[state.hintCount - 1].target
            : "answer-input",
          request: savedRequest,
          result: outcome as unknown as Prisma.InputJsonValue,
        },
      });
      return outcome;
    },
    { timeout: 18000, maxWait: 10000 },
  );
}
