# EDEN Architecture Decision Records

| ID | Decision | Status | Consequence |
|---|---|---|---|
| ADR-001 | Sierra Leone exam tracks NPSE/BECE/WASSCE; UniNotepad university later | Confirmed | Pilot content limited to published examples. |
| ADR-002 | White/lavender/one violet action accent, muted diagram colors | Confirmed direction | Original clean UI. |
| ADR-003 | React + TypeScript + Next.js PWA, SVG-first widgets | Proposed | Verify repo and Android behavior. |
| ADR-004 | **Neon PostgreSQL + Prisma ORM**, not Supabase | Confirmed | Prisma migrations + server-side access checks; direct/pool DB URLs. |
| ADR-005 | **Google OAuth via Continue with Google** | Confirmed | Configure Auth.js and secure Google callback. |
| ADR-006 | **Release 1: actual student onboarding and interactive lesson vertical slice** | Confirmed | Avoid building school modules prematurely. |
| ADR-007 | **Release 2: school integrations, teacher/guardian tools, richer offline packs** | Confirmed | Leave architectural seams and future migration path. |
| ADR-008 | Deterministic validators own grading, not LLM | Confirmed | No hallucinated scores. |
| ADR-009 | Semantic action DSL / overlay tutor pointer | Confirmed | No arbitrary LLM browser control. |
| ADR-010 | Warm natural voice target; browser TTS fallback / cloud provider optional | Proposed | Test real phones and licenses; captions first. |
| ADR-011 | Original EDEN mascot / optional Rive, SVG fallback | Proposed | Do not clone Koji art. |
| ADR-012 | Rights-cleared, teacher-reviewed content; hints disabled in Exam | Confirmed | Content review before publication. |

Every revised decision must include date, owner, alternatives, migration impact and acceptance evidence.

| ADR-013 | Minimal lesson UI: one prompt, one canvas, one active action, one short contextual tutor hint; no stacked headings | Confirmed user correction | See `docs/18_MINIMAL_LESSON_UI_AND_MOTION_RULES.md`; overrides verbose mockups. |

## 21 November 2026 · Phase 1 implementation decisions · Codex

| Decision | Implementation and migration impact | Verification |
| --- | --- | --- |
| ADR-014 · Development sample visibility | The supplied example has no human review record. Its imported version begins in PREVIEW. Published versions require an original rights record and a human decision. An operator creates a new version to change a live exercise or rubric. | Database trigger and restricted-catalogue integration checks. |
| ADR-015 · Version pinning and ownership | Attempt → LessonVersion → QuestionVersion is immutable. Composite foreign keys constrain profile selections. PostgreSQL transactions serialise event revisions and mastery updates. Verified session ownership gates access. | Replay, duplicate keys, concurrent requests and two-learner checks. |
| ADR-016 · Graphical commands | The executable Zod contract includes bounded label and expression cues. The JSON action schema is generated from this contract. A new angle-unknown anchor completes the supplied scene registry. Each candidate model cue must match its authored purpose. | Schema equivalence, golden plan, invalid plan, stale revision and exam tests. |
| ADR-017 · Identity and preview | Auth.js uses Google OIDC with state, nonce, PKCE and database sessions. A separate signed short-lived public sample runs the same engine and creates no account. Live service credentials and test issuer credentials are isolated. | Browser callback, logout, recovery and sample checks. |
| ADR-018 · Deployment | Node runtime and the Prisma PostgreSQL driver use Neon's pooled URL. Prisma 7 migrations use its direct URL. npm and its lockfile define package versions. Physical devices and human review remain separate pilot evidence. | Build, migration and staging evidence in IMPLEMENTATION_STATUS.md. |

## 21 November 2026 · Owner correction

| Decision | Implementation and verification |
| --- | --- |
| ADR-019 · Local access | Email/password is the default. Local synthetic mail, explicit adult reviewer eligibility, hashed one-time tokens and revocable database sessions support account recovery. Google is optional. QA uses separate email-only and signed OIDC loopback servers. |
| ADR-020 · Three examination tracks | English, Mathematics and Science each have a persisted subject path. A versioned scene registry supports shared widgets across subjects. EDEN originals await educator review. |
| ADR-021 · Tutor and assessment boundaries | Text and editable voice questions use validated scene actions. Reviewed material may use the configured chat provider. A separate mock item pool, server deadline and transactionally graded results enforce exam integrity. |
| ADR-022 · Local owner review | Migrations target tagged Neon development or dedicated loopback databases. The supplied environment template holds names only. The handoff includes physical-device and human approval gates. |

## 25 November 2026 · Local navigation · Codex

| Decision | Rationale, migration impact and evidence |
| --- | --- |
| ADR-023 · Resume practice on the current EDEN origin | The previous default return to `/home` lost the interrupted lesson, and a configured OAuth callback could switch localhost ports. EDEN now carries an allowed learner route through sign-in and offers email access when Google is configured for a different address. The guest sample reuses its signed ticket in a one-hour cookie. Account practice uses the existing session and attempt tables. [Browser traces and database verification](../docs/EDEN_EXECUTION_CHECKLIST.md#local-navigation-repair) |

## 26 November 2026 · Dissertation presentation

| Decision | Rationale and evidence |
| --- | --- |
| ADR-024 · Immediate formative marking | Practice and learning use the same deterministic marking rules as the authenticated server. A learner-scoped device queue carries revision-checked events to the existing atomic attempt transaction. Timed mocks retain their separate, server-marked questions. |
| ADR-025 · Versioned multi-step lessons | Original questions and lesson sequences reuse the existing versioned definitions, rubrics and attempt events. The launchers select isolated local Postgres. Candidate past-paper records stay in ignored staging. [Counts and verification](../docs/eden-presentation-status.md) |

## 28 November 2026 · EDEN Buddy

| Decision | Rationale and evidence |
| --- | --- |
| ADR-026 · Learner-controlled assistance | Guided is the default. Quiet offers authored help after repeated mistakes. Off cancels guidance. Signed-in students save their preference in their profile, and guests save it on their device. The microphone requires a separate student action. The supplied Rive animation follows registered lesson elements through a touch-transparent overlay with a static fallback. [Mode and pointer browser tests](../tests/browser/buddy.spec.ts) |

## 14 December 2026 · Tutor narration

| Decision | Rationale and evidence |
| --- | --- |
| ADR-027 · Keep Eden's voice consistent | Allow the ElevenLabs request to finish within the server timeout. When audio is unavailable, keep the caption and let the next line request audio again. |

## Classroom and tutor integration

| Decision | Rationale and evidence |
| --- | --- |
| ADR-028 · Guide students inside EDEN | Keep the teaching cursor inside the board and leave pointer control with the learner. Use existing authorised exercises and server grading for saved work. Use a separate example for help. Preserve exam silence and keep questions out of the leaderboard. Weekly standings show aliases and activity totals. [Classroom checks](../tests/browser/classroom-focus.spec.ts) and [results checks](../tests/integration/results-garden.test.ts) |
