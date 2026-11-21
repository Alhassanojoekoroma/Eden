BEGIN;
CREATE TABLE "MockStart" (
 "userId" TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
 key TEXT NOT NULL,
 "examId" TEXT NOT NULL REFERENCES "MockExam"(id) ON DELETE CASCADE ON UPDATE CASCADE,
 PRIMARY KEY("userId",key)
);
CREATE INDEX "MockStart_examId_idx" ON "MockStart"("examId");
INSERT INTO "MockStart" ("userId",key,"examId") SELECT "userId","startKey",id FROM "MockExam";
COMMIT;
