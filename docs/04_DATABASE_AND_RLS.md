# 04 — Neon + Prisma Data Model, Privacy and Access Control

**Implementation decision:** Neon-hosted PostgreSQL + Prisma ORM and Prisma Migrate. No Supabase Auth and no claim that Supabase RLS exists in Neon. See `schemas/schema.prisma` and `schemas/prisma.config.example.ts`.

## MVP entities
- `User`, `Account`, `Session`, `VerificationToken`: canonical Auth.js-compatible persistence; Google account links to verified user; never store plaintext passwords.
- `LearnerProfile`: grade/exam goal, preferences, consent metadata; collect minimal PII. Do not require full date of birth where age band suffices.
- `ExamTrack`, `Subject`, `TrackSubject`, `Topic`: administrative published catalogue; Chemistry is only offered where appropriate, not globally mapped to NPSE.
- `Question` and `QuestionVersion`: stable question identity, immutable approved versions, answer/rubric held server-side; content origin/license/reviewer status documented.
- `Lesson` and `LessonVersion`: versioned interactive widget definition and semantic scene IDs; learner attempts point to exact version.
- `Attempt` and `AttemptEvent`: individual learner work, modes learn/practice/exam, score and ordered actions; client idempotency key and revision; suppress early answer feedback in Exam mode.
- `Mastery`: learner/topic aggregate derived only from appropriate independent evidence, not AI guidance frequency.
- `TutorSession` and optional minimal `TutorTurn`: context and hints as needed; raw audio never stored by default.
- `ContentReview` and `AuditLog`: reviewer approval, change trail without student voice recordings.

## Cardinality and integrity
Users 1:1 learner profiles; Users 1:N attempts; Lessons 1:N versions; Questions 1:N versions; Attempts N:1 question and lesson version; content versions must never silently mutate after publication. TrackSubjects bridge exam tracks to subjects; Topics belong to configured tracks/subjects; progress references valid topic. Unique `(userId, clientIdempotencyKey)` guards duplicate submission. App request validates lesson version and user permission before persisting.

## Prisma and Neon configuration
Prisma 7 requires a compatible driver adapter. Provide pooled `DATABASE_URL` to application runtime and direct `DIRECT_URL` to Prisma CLI migrations in `prisma.config.ts`; do **not** use Prisma ORM v6 `datasource.directUrl` configuration in v7. See official Prisma/Neon documentation links in `references/SOURCES.md`. Pin exact versions in actual app, then verify against runtime before deployment.

```env
DATABASE_URL="postgresql://user:***@...-pooler.neon.tech/eden?sslmode=require"
DIRECT_URL="postgresql://user:***@....neon.tech/eden?sslmode=require"
AUTH_SECRET="generate-secure-value"
AUTH_GOOGLE_ID="from-google-cloud-console"
AUTH_GOOGLE_SECRET="server-secret"
```

Never copy example secrets to source control. Config is illustrative; app must use the chosen compatible Prisma driver adapter at runtime.

## Auth and authorization model
Auth.js Google OAuth for login; verify callback state/nonce, enforce secure HTTPS cookies, safe session expiry and ownership checks. **Never** trust `userId` or school ID from a browser request; obtain user ID from authenticated session. Prisma does **not** auto-enforce per-user data visibility. Scope all attempt/progress queries (`where: {userId: session.user.id}`) and writes, with authorization tests. Database-level RLS is optional defense in depth if implemented and exercised with distinct DB roles; there is no implicit RLS policy supplied by Neon.

## School readiness, Phase 2
Potential entities: `School`, `SchoolMembership`, `Class`, `Enrollment`, `TeacherAssignment`, `GuardianRelationship`, `ExternalIntegration`, `ExternalIdentityMap` (school-specific unique external IDs), `RosterSyncJob` and `IntegrationAudit`. No student record shared to school until school owner authorization and, as relevant, parent/guardian permission. Enforce tenant scoping on every cross-school query, use separate integration secrets, avoid blind CSV overwrite and support reversible roster sync.

## Migration workflow
1. Create Neon development branch and staging/prod separation.
2. Generate migration with `prisma migrate dev` locally using direct URL; code review generated SQL.
3. Apply in staging with `prisma migrate deploy`; migrate production only in release workflow.
4. Test idempotent event writes, orphan deletion behaviour, account linking, student A cannot access B, deleted user retention policy and lesson-version immutability.
5. Back up before destructive data changes, seed only original/approved content, monitor migrations and connection saturation.
