BEGIN;
ALTER TABLE "LessonVersion" ADD COLUMN purpose TEXT NOT NULL DEFAULT 'LEARNING' CHECK (purpose IN ('LEARNING','MOCK'));
CREATE FUNCTION eden_lock_assessment_purpose() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN IF OLD.status <> 'DRAFT' AND NEW.purpose <> OLD.purpose THEN RAISE EXCEPTION 'Create a new content version'; END IF; RETURN NEW; END $$;
CREATE TRIGGER immutable_version_purpose BEFORE UPDATE OF purpose ON "LessonVersion" FOR EACH ROW EXECUTE FUNCTION eden_lock_assessment_purpose();
CREATE TABLE "MockExam" (id TEXT PRIMARY KEY, "userId" TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
 "trackCode" TEXT NOT NULL REFERENCES "ExamTrack"(code), "startKey" TEXT NOT NULL, "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 deadline TIMESTAMP(3) NOT NULL, "submittedAt" TIMESTAMP(3), score INTEGER, revision INTEGER NOT NULL DEFAULT 0, "currentIndex" INTEGER NOT NULL DEFAULT 0,
 CHECK ((score IS NULL)=("submittedAt" IS NULL)), CHECK (deadline>"startedAt" AND revision>=0 AND "currentIndex">=0));
CREATE UNIQUE INDEX "MockExam_userId_startKey_key" ON "MockExam"("userId","startKey");
CREATE INDEX "MockExam_userId_startedAt_idx" ON "MockExam"("userId","startedAt");
CREATE UNIQUE INDEX "one_open_mock_per_track" ON "MockExam"("userId","trackCode") WHERE "submittedAt" IS NULL;
CREATE TABLE "MockItem" ("examId" TEXT NOT NULL REFERENCES "MockExam"(id) ON DELETE CASCADE ON UPDATE CASCADE, position INTEGER NOT NULL,section TEXT NOT NULL,
 "lessonVersionId" TEXT NOT NULL REFERENCES "LessonVersion"(id) ON DELETE RESTRICT ON UPDATE CASCADE, answer TEXT NOT NULL DEFAULT '', correct BOOLEAN,PRIMARY KEY("examId",position));
CREATE TABLE "MockEvent" ("examId" TEXT NOT NULL REFERENCES "MockExam"(id) ON DELETE CASCADE ON UPDATE CASCADE,key TEXT NOT NULL,fingerprint TEXT NOT NULL,PRIMARY KEY("examId",key));
COMMIT;
