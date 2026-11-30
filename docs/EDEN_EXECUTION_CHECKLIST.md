# EDEN Phase 1 local execution checklist

The [25 November navigation repair](#local-navigation-repair) includes the owner-address walkthrough and the latest test results.

Updated 21 November 2026. The owner’s correction applies to the existing EDEN checkout on `main`. The intake checkpoint was `bea1fc7`. The application and assessment checkpoint is `31e2f68`. The graphical guidance, review safeguards and compact mobile navigation checkpoint is `47d2a68`. Optional English reading practice and shared dictation are in `dea338b`. Use the [local run instructions](../README.md) and [environment variable template](../.env.example).

| Milestone | Already working at intake | Missing at intake and implementation targets | Current status / external blocker |
| --- | --- | --- | --- |
| M0 · Audit | Next.js App Router, TypeScript, Prisma 7, two SQL migrations, DB sessions, restricted content, idempotent attempts and an original public sample | Audited `src/app`, `src/server`, `prisma`, tests, references and branch identity before editing. There were seven learner-facing routes and four original exercise versions. The checkout contained no Brilliant demonstration media. | Verified the baseline with lint, typecheck, schema validation, production compilation, 12 unit, 3 database and 9 browser tests. Retained the existing migration history and student records. |
| M1 · Access | Auth.js Google OIDC, consent and single-subject onboarding | Added scrypt password credentials, verification, recovery, optional Google, hashed DB sessions, subject choices and a two-step first run in `src/server/access.ts`, `auth-adapter.ts`, `mail.ts`, `src/app/api/v1/access`, `src/components/preferences.tsx` and `account`. | Verified email-only signup, verification, password reset, revocation, sign-out and fresh-browser login. The isolated OIDC issuer exercises the Google provider callback. Live Google and delivered email await credentials and an adult review account. |
| M2 · Subject paths | ExamTrack, TrackSubject, Topic, LessonVersion, Attempt and Mastery | Added ordered, persisted subject paths, current lesson selection, review and replay, a student home and results in `src/server/roadmap.ts`, `src/components/roadmap.tsx`, `src/app/home`, `subjects` and `results`. | Verified selection, completion, keyboard movement and return after sign-out. Upcoming preview lessons are open. Current, upcoming, in-progress and completed states derive from stored attempts. |
| M3 · Multi-subject exercises | Angle, fraction and sentence exercises with server grading | Added shared drag, reorder, labeling, matching, choice, slider and SVG graph controls in `src/components/manipulatives.tsx`, `src/lesson/contracts.ts`, `src/server/library.ts` and `prisma/seed.ts`. | Verified eight widget types across nine track-subject combinations. Browser tests cover BECE geometry, WASSCE grammar and coordinate drawing, NPSE science labeling, word ordering and fractions. Completed English sentences support optional spoken or typed reading practice with word-level feedback. Fourteen distinct learning exercises are available as original previews. The database retains 19 learning versions, including the earlier English and graph definitions. |
| M4 · Tutor | Scene registry, action validator, captioned visual hints and speech playback | Added contextual text and editable voice questions, a small book guide, separate animated pointer, trace, labels, expressions, interruption and replay in `src/server/dialogue.ts`, `src/server/tutor.ts`, `src/components/tutor-desk.tsx`, `tutor-player.tsx`, `dictation.ts`, `speaking-practice.tsx`, `speech.ts` and `api/v1/attempts/[id]/speech`. | Verified authored guidance, privacy-preserving question events, invalid model output fallback, the chat adapter with a test transport, and simulated browser speech. The live provider is limited to human-approved material. Physical microphone, speaker and TalkBack testing are outstanding. |
| M5 · Practice and mocks | Practice and single-question exam modes | Added a filtered question bank, three 12-minute mixed-subject mocks, autosave, server deadlines, review and private results in `src/server/mock-content.ts`, `src/server/mocks.ts`, `src/components/mock-runner.tsx`, `src/app/practice`, `mocks` and `results`. | Verified resume, disconnected save and retry, private marks, ownership, stale updates, concurrent submission, expiry and post-submission explanations. Each track has four separate original mock questions. |
| M6 · Owner review | Historical handoff, test harness and angle captures | Added this checklist, `README.md`, `.env.example`, a private fixture CLI, a separate local development database setup, and rendered captures in `tests/evidence`. | Local owner review is ready. Independent educator sign-off, curriculum mapping and licensing, consent and retention policy, live provider checks and physical-device acceptance remain open. |

## Verification and evidence

| Command | Final check |
| --- | --- |
| `npm run lint`, `npm run typecheck`, `npm run db:validate`, `npm run build` | Lint, generated route types, TypeScript, executable schema and production compilation passed. |
| `npm test` | 17 unit tests cover grading, widget input, partial drafts, mode policy, tutor contract, scene validation and the chat transport. |
| `npm run db:local` then `npm run test:setup` | All five SQL migrations and the repeatable seed applied to a dedicated loopback QA database. Prisma reported no schema difference against the migrated PostgreSQL database. Calling the seed directly against an unrelated database was refused before connection. |
| `npm run test:db` | 8 PostgreSQL integration tests cover access, recovery, account ownership, sessions, tutor events, saved attempts, mock concurrency, idempotency and expiry. |
| `npm run test:e2e` | 15 Playwright tests exercise the signed OIDC fixture and a second email-only server, multi-subject learning, graphical tutoring, emulated speech, saved results and timed mocks. |
| `npm run local:setup` | Created a separate loopback development role and database, applied the migrations, then repeated setup. The guarded local fixture CLI created a synthetic learner whose chosen password opened a database session. |
| Localhost with Neon development | A new synthetic learner registered without Google, chose WASSCE English, made a mistake, asked a text question, completed with guidance, signed out and returned in a fresh browser context. The saved score and assistance count were checked in PostgreSQL. The temporary identity was removed. |

The full suites passed 40 tests with zero failures. After widening the endpoint selector, the production build and the graph walkthrough were run again. Reproduce the focused browser check with `node scripts/qa.mjs browser --grep "draws a segment"`.

The browser checks include 320, 375, 768, 1100 and 1280 CSS pixels, enlarged text, keyboard input, reduced motion, touch emulation and automated axe scans. Device speech was simulated for interruption, transcript and permission scenarios. Physical low-cost Android, TalkBack and real acoustic quality require a separate session with hardware.

Actual rendered captures include the [public landing](../tests/evidence/local-landing.png), [student home](../tests/evidence/student-home.png), [English roadmap](../tests/evidence/english-roadmap.png), [English tutor](../tests/evidence/english-tutor.png), [science tutor](../tests/evidence/science-tutor.png), [mobile science path](../tests/evidence/science-path-mobile.png), [coordinate exercise](../tests/evidence/graph-exercise.png), [mock review](../tests/evidence/mock-review.png) and [graded result](../tests/evidence/mock-result.png).

## Data and release boundaries

Direct queries confirmed the same 14 learning exercises, 12 separate mock questions and five applied migrations in Neon development, loopback development and isolated QA.

The original intake models covered User, Account, Session, VerificationToken, LearnerProfile, exam tracks and subjects, topics, versioned lessons and questions, ContentReview, attempts/events, mastery, tutor sessions, AuditLog and UsageBucket. The new migrations add credentials and one-time tokens, consent history, per-track selected subjects, voice preferences, lesson ordering, distinct assessment material and resumable mock sessions with retry keys. Historical SQL enum values retain their mapping to the current content status names. Seed operations preserve existing records and human review history.

The sample, authored tutor, original exercises and timed mocks are available locally. An approved version and private provider configuration are required for live adaptive tutoring or server-generated audio. Verification with an actual Google account, external mailbox, model provider and physical handset remains outstanding. School, parent and teacher systems, offline packs and institutional integrations remain Phase 2.

No new hosting or deployment performed.

## Local navigation repair

The 22 November browser run failed 9 of 25 cases. Its traces showed a subject selection removing the current onboarding step from the URL. On 25 November, Chrome verified the repair at the owner’s `http://localhost:3000` address. An earlier trace from `70beb2a` also captured a callback switching localhost ports. The owner’s original destination URL is unknown. [Original Chrome trace](../tests/evidence/navigation/before.json) · [Owner-address walkthrough](../tests/evidence/navigation/localhost.json)

| Control | Before repair | Verified destination or result |
| --- | --- | --- |
| Try a sample lesson, then Check | The landing link opened `/sample`. On the `localhost` alias, grading could return HTTP 403. | Guests open `/sample` at desktop and mobile viewport sizes. Checking 40° and then 50° returns HTTP 200. Refresh restores the last checked answer. |
| Continue after a correct sample | `/sample` → `/`, where the learner had to start again. | `/sample` → `/sample/complete`. Back shows the completed exercise. Restart explicitly opens a fresh `/sample`. |
| Onboarding Continue and Save and continue | Refresh returned to exam selection. During the unfinished repair, choosing Mathematics could overwrite `step=subjects` before the URL updated. Saving defaulted to `/home`. | Continue opens `/onboarding?track=BECE&step=subjects`. Refresh and browser Back/Forward retain the track and subject. Saving opens the requested `/sample/complete` or `/subjects/mathematics`, or `/home` for an ordinary first visit. |
| Sign in again from an expired lesson | `/lesson/<id>` → `/signin` → `/home`, losing the attempt and unsent entry. | `/signin?next=%2Flesson%2F<id>` returns to the same private `/lesson/<id>` with the unsent answer. Reauthenticating during onboarding restores the subject selections and requests consent again. |
| Continue with Google on a different port | Starting at `http://127.0.0.1:3217/signin` used a callback on port 3215. Cancellation ended at `http://localhost:3215/signin?error=OAuthCallbackError`. | The email form stays at the opened address. A direct mismatched Auth.js request returns HTTP 303 to `/signin?error=OriginMismatch` on that same address. With a matching configuration, the signed provider fixture returned the learner to the requested subject. |

The landing page’s **Continue learning** opens `/home` for an enrolled learner and `/onboarding` for a new learner. The Mathematics roadmap opens the existing `/lesson/<id>`. The tutor opens and closes inside that lesson. **Continue** after a saved account lesson opens `/home` with the updated completion count. The route inventory contains no standalone diagnostic or tutor-introduction screen.

### Implementation and evidence

- Auth.js used its configured base address while handling a request from a different address. EDEN now compares the incoming host, scheme and port before OAuth and uses relative in-app recovery redirects. Protected pages carry a validated learner destination through sign-in and onboarding. [Auth.js handler](../src/app/api/auth/%5B...nextauth%5D/route.ts#L6) · [Origin checks](../src/server/origin.ts#L22) · [Allowed destinations](../src/navigation.ts#L34) · [Page guards](../src/server/session.ts#L19)
- The guest exercise used its exit link for completion and discarded its graded state on reload. A signed, one-hour sample cookie restores the server-graded state. The result page offers saved practice after sign-in. [Sample state](../src/server/sample.ts#L52) · [Continue destinations](../src/components/lesson-room.tsx#L505) · [Result page](../src/app/sample/complete/page.tsx#L14)
- The onboarding form now writes its step and selected subjects together. A later edit, Back, refresh or sign-in recovery reads the same draft. Consent and the optional display name stay out of the URL. [Form state](../src/components/preferences.tsx#L60) · [Expired-session link](../src/components/preferences.tsx#L283)
- A sample refresh exposed a difference in the last decimal places of the server and browser SVG paths. Rounding the displayed coordinates to three decimal places gives both renders the same paths. The browser regression reproduced the difference against the earlier build. [Angle coordinates](../src/components/geometry.tsx#L2) · [Browser comparison](../tests/browser/navigation.spec.ts#L126)

At the owner’s address, a 320px guest received the full-turn hint for 40°, refreshed, and finished with 50°. At 1100px a synthetic learner registered by email, chose BECE Mathematics, resumed the lesson from the roadmap and opened the tutor. PostgreSQL recorded score 1 on that learner’s completed attempt in `eden_dev`. All 15 checks stayed on the same origin. Chrome recorded zero console or page errors. [Recorded destinations, responses and score](../tests/evidence/navigation/localhost.json) · [Guest sample at 320px](../tests/evidence/navigation/guest-angle-320.png) · [Guest completion](../tests/evidence/navigation/guest-complete-desktop.png) · [Onboarding at 390px](../tests/evidence/navigation/onboarding-390.png) · [Saved lesson at 320px](../tests/evidence/navigation/saved-lesson-320.png)

### Final local checks

| Command run in the app directory | Result on 25 November |
| --- | --- |
| `npm run lint`, `npm run typecheck`, `npm run db:validate`, `npm run build` | All four passed, including compilation of the guest result page and protected learner routes. |
| `npm run test:setup` | The isolated `eden_test` database had all five migrations. The repeatable seed verified 14 learning exercises and 12 mock questions. |
| `npm test` | 21 unit tests passed. |
| `npm run test:db` | 8 PostgreSQL integration tests passed. |
| `npm.cmd run test:e2e -- '--reporter=list,json'` | 25 browser tests passed, with zero failures, skips or flaky results. Nine navigation cases recorded their HTTP responses. [Per-test results and navigation responses](../tests/evidence/navigation/browser-results.json) |

To rerun the navigation cases alone after building, run `node scripts/qa.mjs browser tests/browser/navigation.spec.ts` with the local database running.

To open the same local environment, run `npm run db:local` in the inner app directory and keep it running. Run `npm run local:dev` in a second terminal. The guest exercise opens at [localhost:3000/sample](http://localhost:3000/sample). Email signup uses a synthetic address ending in `@eden.test`. Google consent with a real account still requires the EDEN Google client.
