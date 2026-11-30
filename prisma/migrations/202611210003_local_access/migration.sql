BEGIN;
CREATE TABLE "PasswordCredential" (
  "userId" TEXT PRIMARY KEY REFERENCES "User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  hash TEXT NOT NULL, "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE TABLE "AccessToken" (
  digest TEXT PRIMARY KEY, "userId" TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  purpose TEXT NOT NULL CHECK (purpose IN ('verify','reset')), "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE UNIQUE INDEX "AccessToken_userId_purpose_key" ON "AccessToken"("userId",purpose);
CREATE INDEX "AccessToken_expiresAt_idx" ON "AccessToken"("expiresAt");
CREATE TABLE "ConsentRecord" (
  id TEXT PRIMARY KEY, "userId" TEXT NOT NULL REFERENCES "User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  version TEXT NOT NULL, granted BOOLEAN NOT NULL, at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "ConsentRecord_userId_at_idx" ON "ConsentRecord"("userId",at);
ALTER TABLE "LearnerProfile" ADD COLUMN "voiceSpeed" DOUBLE PRECISION NOT NULL DEFAULT 1,
  ADD COLUMN "voiceName" TEXT NOT NULL DEFAULT '', ADD COLUMN "reducedMotion" BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE "LearnerSubject" (
  "userId" TEXT NOT NULL REFERENCES "LearnerProfile"("userId") ON DELETE CASCADE ON UPDATE CASCADE,
  "trackCode" TEXT NOT NULL, "subjectCode" TEXT NOT NULL,
  PRIMARY KEY("userId","trackCode","subjectCode"),
  FOREIGN KEY ("trackCode","subjectCode") REFERENCES "TrackSubject"("trackCode","subjectCode") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "LearnerSubject" SELECT "userId","trackCode","subjectCode" FROM "LearnerProfile";
INSERT INTO "ConsentRecord" (id,"userId",version,granted,at)
  SELECT 'import-' || "userId","userId","consentVersion",true,"consentAt" FROM "LearnerProfile";
ALTER TABLE "Lesson" ADD COLUMN position INTEGER NOT NULL DEFAULT 0;
-- Old cookies still work through the digest-aware adapter.
UPDATE "Session" SET "sessionToken" = encode(sha256(convert_to("sessionToken",'UTF8')),'hex');
COMMIT;
