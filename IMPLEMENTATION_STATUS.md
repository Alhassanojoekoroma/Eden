# EDEN Phase 1 implementation status

The [26 November dissertation report](docs/eden-presentation-status.md) records the current local build, curriculum totals, latency measurements and rehearsal routes.

The [25 November local navigation report](docs/EDEN_EXECUTION_CHECKLIST.md#local-navigation-repair) records the current sample, onboarding and sign-in checks. The milestones below document the original 21 November build.

## Workspace audit · 21 November 2026

| Classification | Finding |
| --- | --- |
| Implemented at intake | No executable application, package manifest, migration history, Git checkout or runnable tests. |
| Documentation only | Product handoff, reference Prisma/JSON schemas, tutor prompt, angle fixture and manual acceptance checklist. |
| Contract gaps | The supplied angle declares an unknown sector outside the scene registry. Its APPROVED flag has no reviewer evidence. The reference tutor schema omits label and expression commands mentioned by the design. |
| Missing | App Router application, account/session integration, catalogue, interactive renderer, server grading, persistence and automated verification. |
| External dependencies at intake | Google web client, Neon project, human content approval, pilot consent policy and low-cost Android participant/device. Development and staging database access was subsequently established. |

The attached minimalist UI rules match the packaged addendum byte for byte. Work belongs to this extracted project. The separate PastPaper Salone checkout is outside its scope.

## Milestones

| Milestone | Implemented and tested | External gate |
| --- | --- | --- |
| M0 · Audit | Inspected the extracted workspace, tooling, attached rules and reference contracts. Created the checklist before scaffolding. | No licensed external artwork or human review record was supplied. |
| M1 · Identity and database | Next.js App Router, Auth.js Google OIDC, revocable database sessions and Prisma 7. Two SQL migrations applied to the dedicated Neon development and staging branches and the isolated local test database. Both Neon branches returned PostgreSQL 17.12. The OIDC integration exercised state, nonce, PKCE, verified email, refused email linking, sign-out and session expiry. | A real EDEN Google web client is needed to verify the Google-hosted consent screen. |
| M2 · Onboarding | Browser tests created a new test identity, saved consent, selected BECE and Mathematics, resumed a saved lesson and signed in again from a fresh browser context. Changing track/subject and withdrawing consent also passed. | Pilot owner must establish enrolment and guardian eligibility before inviting minors. |
| M3 · Lesson and progress | The supplied original geometry was recreated as an accessible SVG exercise. The browser recorded 40° and 50°, confirmed the score in SQL and displayed the same progress after a fresh sign-in. Three database tests cover ownership, concurrent retries, version immutability, hidden exam results and independent mastery. NPSE fractions, NPSE English and WASSCE English also save real progress. | Four original versions are available in reviewer mode. Educator sign-off is pending. |
| M4 · Graphical tutor | Server-validated plans target named scene objects, show one caption, move the tutor pointer, trace the full turn and pause. Learner input interrupts playback. Replay, mute, device-speech callbacks, static fallback and Learn/Practice/Exam policies have automated checks. | A live language model is disabled. Actual device speech quality needs an in-person check. |
| M5 · Pilot checks | Production build, lint, schema validation, PostgreSQL recovery, browser automation, responsive widths, 200% text and emulated touch interaction passed. The protected Vercel staging deployment served the complete angle exercise in Chrome at 320px. | Live Google, physical Android/TalkBack and educator/learner review remain open. |

## Verification evidence

- `npm run db:validate`, `npm run db:generate`, `npm run lint`, `npm run typecheck` and `npm run build` passed. `npm test` passed 12 unit checks. `npm run test:setup` applied the migrations and seed in the isolated test database, and `npm run test:db` passed all three database scenarios. A repeated seed kept the same four lesson versions. The production dependency audit reported zero known advisories after updating the Prisma tooling dependency.
- The Neon project has a six-hour history window. A snapshot of its development root restored to a disposable branch. A SQL query on the restored branch found both completed migrations, four preview versions and zero learner accounts. The rehearsal branch was removed after verification. Development and staging continued to use their original branches.

- The browser suite runs the actual Google provider, Auth.js callback, HTTP sessions, learner pages and PostgreSQL persistence against a test-only signed OIDC service. All nine Playwright scenarios passed, including one that holds browser scripts until the exercise is visible and then submits the learner’s first entry. The complete automated suite passed 24 checks. Production app routes contain no test login.
- The geometry screen passed an automated WCAG A/AA scan at 320 CSS pixels. Layout and interaction checks ran at widths 320, 768, 1100 and 1280. An emulated Pixel 5 used touch with 4× CPU throttling. The automated speech test records caption alignment and interruption using a test voice.
- Screenshots from the real learner session show the [desktop exercise](tests/evidence/angle-desktop.png), [320px initial state](tests/evidence/angle-mobile.png), [graphical hint](tests/evidence/angle-hint-mobile.png) and [correct state](tests/evidence/angle-correct-mobile.png).
- Recovery checks cover network interruption with the original input retained, retry using the same event key, explicit conflict on stale revisions, denied cross-student requests, expired sessions and consent withdrawal.

## Hosted reviewer check

The [protected staging lesson](https://eden-learning-preview-alhassanojoekoromas-projects.vercel.app/sample) runs release `1b8b94c` in the Vercel project `eden-learning-preview`. The deployment `dpl_Gog38Z3knrDjFUrt9vhHueyqHps9` reached `READY` with target `staging`. An earlier first upload was automatically classified as production and was canceled while building. The local Git history contains the implementation. No Git remote was configured.

The hosted catalogue returned the four seeded lessons across all three exam tracks. A signed-out visitor reached Vercel’s team sign-in. Inside reviewer staging, the learner progress API returned the application’s 401 until an EDEN session was present. At 320px, real Chrome submitted 40°, saw the pointer, arc and pause, submitted 50° and opened the optional explanation. Both checks returned HTTP 200. The completed screen fit the viewport and the browser reported no runtime errors.

A second hosted walkthrough used short-lived database sessions issued to temporary QA identities. A reviewer selected BECE and Mathematics through onboarding, completed the angle lesson and signed out. The staging database recorded two checked answers, one hint, score 1 and one completion. A fresh browser with a fresh session for that reviewer displayed the saved result. Sign-out returned the progress API to 401. Both temporary QA identities were removed after the walkthrough. This exercise verified the hosted session-to-database path. Google-hosted consent still needs the EDEN Google client.

## Implementation map

| Area | Source |
| --- | --- |
| Identity, API and per-account access | `src/auth.ts`, `src/server/`, `src/app/api/` |
| Database and review | `prisma/schema.prisma`, `prisma/migrations/`, `prisma/seed.ts`, `scripts/review-content.ts` |
| Learner interface | `src/app/`, `src/components/preferences.tsx`, `src/components/lesson-room.tsx`, `src/components/widget.tsx` |
| Graphical tutoring and grading | `src/lesson/`, `src/server/engine.ts`, `src/server/tutor.ts`, `src/components/tutor-player.tsx` |
| Verification and operations | `tests/unit/`, `tests/integration/`, `tests/browser/`, `scripts/qa.mjs`, `docs/PHASE1_OPERATIONS.md` |

Phase 2 remains in the roadmap. A science diagram needs a reviewed labeling exercise. No real learner data or human approval was created during verification.
