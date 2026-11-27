# EDEN — Instructions for Codex and all coding agents

The 21 November 2026 owner correction governs Phase 1. Continue the existing local application with email-first access, optional Google, all three exam tracks, subject roadmaps, tutor dialogue and timed mocks. Use synthetic reviewers and the isolated development and test databases. Hosting and public release require a later owner instruction. See [the current execution checklist](docs/EDEN_EXECUTION_CHECKLIST.md).

Treat `README.md` and `docs/02_MVP_SCOPE_AND_ROADMAP.md` as authoritative. Before editing, audit the working repository and any pre-existing ZIP. Report implemented, broken, documentation-only, missing. Avoid duplicating code unnecessarily.

**Scope:** Release 1 must onboard real learners using Google OAuth; set an exam track, select a subject, work through original interactive exercises, receive small verified visual hints and captions/optional TTS, and save their attempts to Neon via Prisma. The app has to work without calling a generative AI model for deterministic validation and static hints. Phase 2 owns school API/SSO, teacher/guardian dashboards, extensive content studio, rich offline lesson pack sync, and advanced analytics. Do not quietly pull Phase 2 features into the first release.

**Stack:** Next.js React TypeScript, SVG-first interactive engine, Neon Postgres, Prisma ORM and migrations, Auth.js Google OAuth + Prisma adapter. Pin current compatible versions; use `prisma.config.ts` and direct CLI URL for Prisma 7, pooled runtime URL for app traffic. Auth.js adapter and Prisma schema must stay compatible. No Supabase Auth, Supabase-specific RLS, or browser database credentials.

**Security and child-safety:** every server query bound to verified session/role and ownership; age-appropriate onboarding; minimal PII; user consent for microphone; no audio retention by default; no public learner directory; no answer leakage before exam submission; secrets server-side only. Protect against replay, session fixation, API abuse, tenant crossover, prompt injection, unsafe LLM tool actions, content plagiarism, and misleading grading.

**Learning engine:** typed lesson JSON → trusted widget reducer → deterministic validator → semantic `sceneObjects` → server-approved tutor JSON commands → client animation timeline and spoken/captioned guidance. Never let LLM execute JS, select DOM, click the real pointer, edit hidden answer keys, or set arbitrary coordinates outside a bounded lesson view. Cancel stale tutor actions on state revision changes. Exam mode disables AI, hints and correctness feedback until submission.

**UI:** See `docs/18_MINIMAL_LESSON_UI_AND_MOTION_RULES.md` (latest mandatory visual rules). One problem + one canvas + answer control + one action + at most one short hint. No repeated titles/subject headers on lesson screen, no permanent phone chat pane. Original EDEN design; white `#FFFFFF`, surface `#F5F3FA`, one violet action accent `#5B3FD6`; quiet accessible layout, no rainbow dashboard. Diagram color is for educational encoding. One important action at a time. Mobile-first 320px, keyboard and non-drag alternatives, reduced-motion mode, screen reader labels, text equivalent for audio.

**Collaboration:** separate tickets and owned files for Claude/Codex, small reviewable pull requests, migrations reviewed before deploy, tests and screenshots attached, staged rollout and rollback documented. Keep `decisions/ADR_LOG.md` updated.

**First acceptance test:** Student Google sign-in → BECE Mathematics → angle problem → incorrect 40° → verified 360° hint with pointer/visual arc and optional voice → pause → retry 50° → progress in their account. No AI API required for first demo. Another user cannot fetch their attempt. See `docs/14_TEST_AND_ACCEPTANCE.md`.

**Codex launch:** follow `CODEX_START_HERE.md`; it is the current orchestration instruction, not generated application code.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
