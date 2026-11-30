import type { Prisma } from "@/generated/prisma/client";
import type { Grade } from "@/lesson/contracts";
import { updateMastery } from "@/lesson/mastery";

// The caller holds the attempt or mock lock and commits the mark and evidence together.
export async function saveSkillGrade(tx: Prisma.TransactionClient, userId: string, skillId: string,
  eventKey: string, grade: Grade, hintLevel: number, now: Date) {
  // Two different attempts can contribute to the same skill simultaneously.
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR NO KEY UPDATE`;
  const where = { userId_skillId: { userId, skillId } };
  const previous = await tx.skillMastery.findUnique({ where });
  const next = updateMastery(previous ?? undefined, grade.correct, hintLevel, now);
  await tx.skillMastery.upsert({ where, create: { userId, skillId, ...next }, update: next });
  const misconceptionId = grade.misconceptionId;
  if (grade.correct || !misconceptionId) return;
  await tx.misconceptionEvidence.create({ data: { userId, skillId, eventKey, misconceptionId, seenAt: now } });
  await tx.studentMisconception.upsert({
    where: { userId_misconceptionId: { userId, misconceptionId } },
    create: { userId, misconceptionId, count: 1, lastSeenAt: now },
    update: { count: { increment: 1 }, lastSeenAt: now },
  });
}
