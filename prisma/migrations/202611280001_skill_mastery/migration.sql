-- CreateTable
CREATE TABLE "SkillMastery" (
    "userId" TEXT NOT NULL,
    "skillId" TEXT NOT NULL,
    "mastery" DOUBLE PRECISION NOT NULL DEFAULT 0.3,
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "correct" INTEGER NOT NULL DEFAULT 0,
    "avgHintLevel" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nextDueAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "stability" DOUBLE PRECISION NOT NULL DEFAULT 1,

    CONSTRAINT "SkillMastery_pkey" PRIMARY KEY ("userId","skillId")
);

-- CreateTable
CREATE TABLE "StudentMisconception" (
    "userId" TEXT NOT NULL,
    "misconceptionId" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "lastSeenAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudentMisconception_pkey" PRIMARY KEY ("userId","misconceptionId")
);

-- CreateTable
CREATE TABLE "MisconceptionEvidence" (
    "userId" TEXT NOT NULL,
    "eventKey" TEXT NOT NULL,
    "skillId" TEXT NOT NULL,
    "misconceptionId" TEXT NOT NULL,
    "seenAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MisconceptionEvidence_pkey" PRIMARY KEY ("userId","eventKey")
);

-- CreateTable
CREATE TABLE "SkillPrerequisite" (
    "skillId" TEXT NOT NULL,
    "requiredId" TEXT NOT NULL,

    CONSTRAINT "SkillPrerequisite_pkey" PRIMARY KEY ("skillId","requiredId")
);

-- CreateIndex
CREATE INDEX "SkillMastery_userId_nextDueAt_idx" ON "SkillMastery"("userId", "nextDueAt");

-- CreateIndex
CREATE INDEX "MisconceptionEvidence_userId_seenAt_idx" ON "MisconceptionEvidence"("userId", "seenAt");

-- AddForeignKey
ALTER TABLE "SkillMastery" ADD CONSTRAINT "SkillMastery_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SkillMastery" ADD CONSTRAINT "SkillMastery_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Topic"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StudentMisconception" ADD CONSTRAINT "StudentMisconception_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MisconceptionEvidence" ADD CONSTRAINT "MisconceptionEvidence_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MisconceptionEvidence" ADD CONSTRAINT "MisconceptionEvidence_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Topic"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SkillPrerequisite" ADD CONSTRAINT "SkillPrerequisite_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Topic"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SkillPrerequisite" ADD CONSTRAINT "SkillPrerequisite_requiredId_fkey" FOREIGN KEY ("requiredId") REFERENCES "Topic"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "SkillMastery" ADD CONSTRAINT "SkillMastery_valid_values"
    CHECK ("mastery" BETWEEN 0 AND 1 AND "confidence" BETWEEN 0 AND 1
        AND "attempts" >= "correct" AND "correct" >= 0
        AND "avgHintLevel" BETWEEN 0 AND 3 AND "stability" >= 1);
ALTER TABLE "StudentMisconception" ADD CONSTRAINT "StudentMisconception_count_nonnegative" CHECK ("count" >= 0);
ALTER TABLE "SkillPrerequisite" ADD CONSTRAINT "SkillPrerequisite_distinct" CHECK ("skillId" <> "requiredId");

