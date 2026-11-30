-- Existing attempts always retain their original exercise and marking rule.
CREATE FUNCTION eden_lock_lesson_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status <> 'DRAFT' AND
    (NEW.id, NEW."lessonId", NEW.number, NEW.title, NEW.definition, NEW."questionVersionId")
    IS DISTINCT FROM (OLD.id, OLD."lessonId", OLD.number, OLD.title, OLD.definition, OLD."questionVersionId") THEN
    RAISE EXCEPTION 'Create a new lesson version';
  END IF;
  IF OLD.status <> 'DRAFT' AND NEW.status = 'DRAFT' THEN
    RAISE EXCEPTION 'Version cannot return to draft';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER immutable_lesson BEFORE UPDATE ON "LessonVersion"
  FOR EACH ROW EXECUTE FUNCTION eden_lock_lesson_version();

CREATE FUNCTION eden_lock_question_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD IS DISTINCT FROM NEW THEN RAISE EXCEPTION 'Create a new question version'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER immutable_question BEFORE UPDATE ON "QuestionVersion"
  FOR EACH ROW EXECUTE FUNCTION eden_lock_question_version();

CREATE FUNCTION eden_require_review() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = 'PUBLISHED' AND (
    NOT COALESCE((SELECT approved FROM "ContentReview" WHERE "lessonVersionId"=NEW.id ORDER BY "reviewedAt" DESC, id DESC LIMIT 1),false)
    OR NOT EXISTS (SELECT id FROM "QuestionVersion" WHERE id=NEW."questionVersionId" AND rights='EDEN_ORIGINAL')
  ) THEN RAISE EXCEPTION 'Original content and an approving human review are required'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER reviewed_publication BEFORE INSERT OR UPDATE OF status ON "LessonVersion"
  FOR EACH ROW EXECUTE FUNCTION eden_require_review();

ALTER TABLE "Attempt" ADD CONSTRAINT "attempt_state_check"
  CHECK (revision >= 0 AND submissions >= 0 AND "hintCount" BETWEEN 0 AND 3 AND
    ((score IS NULL AND "completedAt" IS NULL) OR (score IN (0,1) AND "completedAt" IS NOT NULL AND score IS NOT NULL)));
CREATE UNIQUE INDEX "one_open_attempt_per_mode" ON "Attempt" ("userId","lessonVersionId",mode) WHERE "completedAt" IS NULL;
ALTER TABLE "AttemptEvent" ADD CONSTRAINT "positive_event_revision" CHECK (revision > 0);
ALTER TABLE "Mastery" ADD CONSTRAINT "valid_mastery" CHECK (completions >= "independentWins" AND "independentWins" >= 0);
