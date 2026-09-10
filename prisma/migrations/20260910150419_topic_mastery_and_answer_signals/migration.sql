-- AlterTable
ALTER TABLE "QuizAnswer" ADD COLUMN     "answerChanged" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "confidenceBefore" INTEGER,
ADD COLUMN     "timeTakenMs" INTEGER;

-- CreateTable
CREATE TABLE "TopicMastery" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "attemptsCount" INTEGER NOT NULL DEFAULT 0,
    "correctCount" INTEGER NOT NULL DEFAULT 0,
    "masteryScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "rawAccuracy" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "standing" TEXT NOT NULL DEFAULT 'NOT_ENOUGH_EVIDENCE',
    "lastAttemptedAt" TIMESTAMP(3),
    "nextReviewAt" TIMESTAMP(3),
    "reviewStreak" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TopicMastery_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TopicMastery_userId_nextReviewAt_idx" ON "TopicMastery"("userId", "nextReviewAt");

-- CreateIndex
CREATE INDEX "TopicMastery_userId_masteryScore_idx" ON "TopicMastery"("userId", "masteryScore");

-- CreateIndex
CREATE UNIQUE INDEX "TopicMastery_userId_topicId_key" ON "TopicMastery"("userId", "topicId");

-- AddForeignKey
ALTER TABLE "TopicMastery" ADD CONSTRAINT "TopicMastery_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TopicMastery" ADD CONSTRAINT "TopicMastery_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "Topic"("id") ON DELETE CASCADE ON UPDATE CASCADE;
