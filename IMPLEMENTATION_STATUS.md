# EDEN Phase 1 implementation status

## Workspace audit · 21 November 2026

| Classification | Finding |
| --- | --- |
| Implemented at intake | No executable application, package manifest, migration history, Git checkout or runnable tests. |
| Documentation only | Product handoff, reference Prisma/JSON schemas, tutor prompt, angle fixture and manual acceptance checklist. |
| Contract gaps | The supplied angle declares an unknown sector outside the scene registry. Its APPROVED flag has no reviewer evidence. The reference tutor schema omits label and expression commands mentioned by the design. |
| Missing | App Router application, account/session integration, catalogue, interactive renderer, server grading, persistence and automated verification. |
| External dependencies | Google web client, human content approval, pilot consent policy and low-cost Android participant/device. Checking access to a dedicated Neon development database. |

The attached minimalist UI rules match the packaged addendum byte for byte. Work belongs to this extracted project. The separate PastPaper Salone checkout is outside its scope.

## Milestones

| Milestone | Implemented and tested | External gate |
| --- | --- | --- |
| M0 · Audit | Inspected the extracted workspace, tooling, attached rules and reference contracts. Created the checklist before scaffolding. | No licensed external artwork or human review record was supplied. |
| M1 · Identity and database | Next.js App Router, Auth.js Google OIDC, revocable database sessions and Prisma 7. Two SQL migrations applied to the dedicated Neon development and staging branches and the isolated local test database. Both Neon branches returned PostgreSQL 17.12. The OIDC integration exercised state, nonce, PKCE, verified email, refused email linking, sign-out and session expiry. | A real EDEN Google web client is needed to verify the Google-hosted consent screen. |
| M2 · Onboarding | Browser tests created a new test identity, saved consent, selected BECE and Mathematics, resumed a saved lesson and signed in again from a fresh browser context. Changing track/subject and withdrawing consent also passed. | Pilot owner must establish enrolment and guardian eligibility before inviting minors. |
| M3 · Lesson and progress | The supplied original geometry was recreated as an accessible SVG exercise. The browser recorded 40° and 50°, confirmed the score in SQL and displayed the same progress after a fresh sign-in. Three database tests cover ownership, concurrent retries, version immutability, hidden exam results and independent mastery. NPSE fractions, NPSE English and WASSCE English also save real progress. | Four original versions are available in reviewer mode. Educator sign-off is pending. |
| M4 · Graphical tutor | Server-validated plans target named scene objects, show one caption, move the tutor pointer, trace the full turn and pause. Learner input interrupts playback. Replay, mute, device-speech callbacks, static fallback and Learn/Practice/Exam policies have automated checks. | A live language model is disabled. Actual device speech quality needs an in-person check. |
| M5 · Pilot checks | Production build, lint, schema validation, PostgreSQL, browser automation, responsive widths, 200% text and emulator touch interaction were exercised. The dedicated Vercel reviewer project has deployment protection enabled. | Live Google, physical Android/TalkBack and educator/learner review remain open. |

## Verification evidence

- The browser suite runs the actual Google provider, Auth.js callback, HTTP sessions, learner pages and PostgreSQL persistence against a test-only signed OIDC service. Eight browser scenarios passed. Production app routes contain no test login.
- The geometry screen passed an automated WCAG A/AA scan at 320 CSS pixels. Layout and interaction checks ran at widths 320, 768, 1100 and 1280. An emulated Pixel 5 used touch with 4× CPU throttling. The automated speech test records caption alignment and interruption using a test voice.
- Screenshots from the real learner session show the [desktop exercise](tests/evidence/angle-desktop.png), [320px initial state](tests/evidence/angle-mobile.png), [graphical hint](tests/evidence/angle-hint-mobile.png) and [correct state](tests/evidence/angle-correct-mobile.png).
- Recovery checks cover network interruption with the original input retained, retry using the same event key, explicit conflict on stale revisions, denied cross-student requests, expired sessions and consent withdrawal.

## Implementation map

| Area | Source |
| --- | --- |
| Identity, API and per-account access | `src/auth.ts`, `src/server/`, `src/app/api/` |
| Database and review | `prisma/schema.prisma`, `prisma/migrations/`, `prisma/seed.ts`, `scripts/review-content.ts` |
| Learner interface | `src/app/`, `src/components/preferences.tsx`, `src/components/lesson-room.tsx`, `src/components/widget.tsx` |
| Graphical tutoring and grading | `src/lesson/`, `src/server/engine.ts`, `src/server/tutor.ts`, `src/components/tutor-player.tsx` |
| Verification and operations | `tests/unit/`, `tests/integration/`, `tests/browser/`, `scripts/qa.mjs`, `docs/PHASE1_OPERATIONS.md` |

Phase 2 remains in the roadmap. A science diagram needs a reviewed labeling exercise. No real learner data or human approval was created during verification.
