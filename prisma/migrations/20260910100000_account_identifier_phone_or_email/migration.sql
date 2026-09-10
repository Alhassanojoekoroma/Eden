-- WP1: an account is identified by an email address OR a phone number.
--
-- Most students in Sierra Leone have a phone and no email, and a signup form that
-- demands an email excludes them. Both columns are nullable and unique; a check
-- constraint requires at least one, since an account with neither cannot be signed
-- in to or recovered.
--
-- Existing rows all carry an email, so the constraint is satisfied immediately and
-- no backfill is needed.

ALTER TABLE "User" ALTER COLUMN "email" DROP NOT NULL;

ALTER TABLE "User" ADD COLUMN "phone" TEXT;

CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");

ALTER TABLE "User" ADD CONSTRAINT "User_has_an_identifier"
  CHECK ("email" IS NOT NULL OR "phone" IS NOT NULL);
