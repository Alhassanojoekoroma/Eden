-- CreateEnum
CREATE TYPE "ClassLevel" AS ENUM ('JSS1', 'JSS2', 'JSS3', 'SS1', 'SS2', 'SS3');

-- AlterTable
ALTER TABLE "PracticeQuestion" ADD COLUMN     "topicId" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "classLevel" "ClassLevel";

-- CreateIndex
CREATE INDEX "PracticeQuestion_topicId_idx" ON "PracticeQuestion"("topicId");

-- AddForeignKey
ALTER TABLE "PracticeQuestion" ADD CONSTRAINT "PracticeQuestion_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "Topic"("id") ON DELETE SET NULL ON UPDATE CASCADE;
