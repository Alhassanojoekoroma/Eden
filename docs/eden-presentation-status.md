# EDEN dissertation presentation handover

26 November 2026 · Local presentation build

## Start the presentation

The production build runs at [EDEN on localhost](http://localhost:3001). Port 3001 lets the existing development server keep port 3000. The presentation server uses the persistent `eden_dev` database on loopback port 55439. Browser and integration QA use a separate `eden_test` database. The presentation uses original content and the authored tutor locally.

```powershell
Set-Location 'C:\Users\dejen\Downloads\EDEN_Developer_Handoff_v1_2_Codex_Ready\EDEN_Developer_Handoff_v1_2'
npm run local:present
```

The current checkout already has a compiled build. After changing the application, run `npm run build` before starting the presentation server. For source development, `npm run dev` starts the development server at [localhost on port 3000](http://localhost:3000). On a clean checkout install the locked dependencies with `npm ci` and run `npm run db:generate` first. Choose **Get started** and use an invented address ending in `@eden.test` with a new password of at least 12 characters. The local reviewer flow signs that account in. QA creates and removes its own synthetic learners.

## Runtime and answer checking

**Done.** The supplied workspace is an outer download folder with a lockfile and no package manifest. The executable project is the inner checkout above. The previous default development command picked up a remote database configuration from `.env.local`. EDEN now starts its local development and presentation servers with explicit loopback credentials, checks PostgreSQL readiness and starts the existing embedded cluster when needed. The launcher applies pending migrations and inserts missing seed rows. The existing schema, account data and progress are preserved. The local database connection has a three-second acquisition limit and runtime queries have a twelve-second statement timeout.

Both local databases answered a read-only health query during the audit. Opening a connection and issuing that query took 169 ms for development and 78 ms for QA. The historical timeout could not be reproduced on loopback, so its precise cause remains unconfirmed. The former startup path had a remote dependency. The presentation now runs without that dependency.

**Done.** The original Check handler waited for pending edit requests, a graded event, its database transaction and any tutor guidance. The primary button displayed “Saving…” during that wait. Learn and Practice now mark objective responses locally, show feedback and an explanation or focused hint, and allow Continue or Try again while a separate status indicates pending progress. The authenticated server reads the pinned question version, marks it independently and updates the attempt and mastery in one transaction. A repeated event ID returns its original result. A multi-step lesson earns one completion after the final exercise.

| Click to visible feedback | Before | Presentation build |
| --- | ---: | ---: |
| Median | 60.1 ms | 22.25 ms |
| 95th percentile | 79.4 ms | 42.1 ms |
| With an extra three seconds on the save request | 3,053.2 ms | 14.8 ms |

The baseline and final samples and the verified subject inventory are recorded in the [test evidence](../tests/evidence/presentation/verification.json). Each run used 20 authenticated multiple-choice checks, ten at a desktop width of 1100 pixels and ten at a phone width of 320 pixels, plus a separate delayed save. The browser measured from clicking Check through the feedback DOM update and two animation frames. The acceptance target was a local 95th percentile of 200 ms. These numbers describe this Windows machine and local Chrome.

## Curriculum and exam inventory

The development-database audit below counts distinct learner-visible IDs. At baseline there were 14 single-exercise activities, four original mock questions per track and zero lessons that met the specification’s multi-step definition. The source dry run and PostgreSQL returned the same counts for every subject. Every lesson counted below has an objective, three or more independently markable exercises, hints, explanations, a recap and a navigable version. Older activities remain playable. Mixed sets reuse bank questions and have their own count.

| Track | Subject | Original short activities retained | Full lessons before → after | Imported bank items | Additional bank items | Dedicated mock questions after |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| NPSE | Mathematics | 1 | 0 → 12 | 56 | 28 | 2 |
| NPSE | English | 2 | 0 → 6 | 18 | 10 | 3 |
| NPSE | General Paper | 0 | 0 → 8 | 20 | 21 | 1 |
| NPSE | Quantitative Reasoning | 0 | 0 → 5 | 5 | 16 | 1 |
| NPSE | Verbal Reasoning | 0 | 0 → 5 | 5 | 15 | 0 |
| NPSE | Earlier Science pathway | 2 | 0 → 0 | 0 | 0 | 1 |
| BECE | Mathematics | 2 | 0 → 8 | 21 | 28 | 4 |
| BECE | English | 1 | 0 → 4 | 6 | 12 | 2 |
| BECE | Science | 1 | 0 → 4 | 6 | 12 | 2 |
| WASSCE | Mathematics | 1 | 0 → 8 | 21 | 26 | 2 |
| WASSCE | English | 3 | 0 → 4 | 6 | 13 | 3 |
| WASSCE | Chemistry | 0 | 0 → 5 | 10 | 11 | 1 |
| WASSCE | Science | 1 | 0 → 2 | 0 | 8 | 2 |
| **Total** | | **14** | **0 → 71** | **174** | **200** | **24** |

The three tracks have **36, 16 and 19 guided lessons**, respectively. The new bank has **374 distinct questions**. The Practice screen also offers the 14 earlier activities. Its all-track inventory therefore comprises **388 distinct formative exercises**. The 15 fixed mixed practice sets and six timed mock forms are counted separately. The original three mock forms used 12 dedicated questions. The six current forms use 24. Each track has a four-question core mock and a four-question revision mock. The twelve-minute timer is EDEN’s existing practice setting.

**Done.** The importer validated every supplied original ID, response type and passage link. It imported 104 NPSE, 33 BECE and 37 WASSCE questions, plus the original *School Garden* passage. Two connective prompts, `eden-original-0111` and `eden-original-0127`, specify contrast or consequence to remove an ambiguous reading. No starter IDs were rejected. The additional 200 questions and 12 revision-mock questions are original EDEN material. Versioned seeds skip existing IDs. Prior attempt versions remain readable.

**Private and unpublished.** All 68 candidate records, comprising 18 Mathematics and 50 General Paper entries, remain in ignored local staging. No candidate entered the learner database, public assets or timed mocks. The three handoff files match the supplied attachments. The learner catalogue is an original-content local preview. Publicly approved items in these local databases total zero. Editorial checks here do not replace curriculum or publication approval by an educator.

**Curriculum mapping.** General Paper exposes Science, Agricultural Science, Home Economics, Physical and Health Education, and Social Studies. The two earlier NPSE Science activities keep their original route. BECE Integrated Science maps to the existing Science subject. WASSCE Chemistry has a separate pathway. The subject names and proposed mappings are presentation content without a claim of official examination endorsement.

## Learner experience

- **Lessons and widgets — done.** The five demonstration routes use the existing lesson room, typography, progress bar, answer controls, tutor and geometry styling. EDEN reuses its eight widget families, including the word-order tiles, choices, fraction strips and coordinate grid. Three configurable input families were added for a seven-column abacus, an equation balance and written objective responses. The existing graph draws the quadratic and accepts both intercept orders. The butterfly and food-chain diagrams provide named stage or arrow targets.
- **Marking — done.** The player distinguishes equivalent numeric values, fractions required in lowest terms, ordered coordinates, unordered roots, smallest whole-number coefficient lists and punctuation-sensitive sentences. Blank and malformed responses cannot be submitted as valid answers. The balance includes an explanation when a pupil tries changing only one side. Each decision uses the current pinned step.
- **Practice — done.** The active track, subject, General Paper module, topic, difficulty and progress determine the bank view. Results are paginated in groups of 12. A learner can reopen an active attempt, resume or restart a mixed set, and filter for questions previously answered incorrectly. A missed bank question links to a related lesson or its topic filter.
- **Timed mocks — done.** The server pins the selected form and versions, keeps a deadline, saves drafts and marks on submission or expiry. The active exam payload omits keys and explanations. Learners can move between questions, flag items, review before submission and follow topic links from their result. Flags survive reload in the same browser tab. Answers and the final score are stored in PostgreSQL.
- **Tutoring — done for the local presentation.** Authored captions, a safe visual pointer, focused highlights, replay, pause and optional device speech operate without a model key. Text questions use the existing constrained tutor. Automated browser checks cover microphone consent paths, speech controls, cancellation and fallback using browser fixtures. Real microphones, speaker output, live Krio conversation and paid speech/model providers were outside this verification.
- **Offline and reconciliation — done for an already opened objective lesson.** The presentation bundle caches a public player shell. A short-lived packet in the active browser tab supplies that learner’s current exercise after an offline reload. A learner-scoped device queue stores the minimal objective events, retains stable IDs, applies backoff and replays on reconnect. It holds up to 240 pending changes and reports capacity errors. The server remains authoritative on conflicts and a rejected branch can be replaced with the saved version. New lesson launches, sign-in and final exam grading require a connection to the local server.

## Evidence

| Check | Result |
| --- | --- |
| Baseline | Existing lint and type checks passed. All 21 pre-existing unit tests passed. |
| Static and production checks | ESLint, Prisma generation, Next type generation, TypeScript and the optimized Next.js build passed. |
| Unit and content suite | 25 passed. Coverage includes independent recalculation of the supplied numerical questions, four chemical atom-balance checks, rendering and tutor anchors for every new item, and advancement through every lesson and mixed set. |
| PostgreSQL integration | 9 passed. The curriculum sweep submitted every distinct bank skill using its pinned database version, completed all 71 lessons and 15 sets, and checked stored state, replay and mastery. Existing suites cover email, session revocation, ownership, content visibility, exam timing and concurrent submission. |
| Chrome browser suite | 36 of 36 tests passed on the final production build, including all five full demo routes, offline and account-switch recovery, protected mock submission and the live subject counts. Suite time was 3.9m. |
| Presentation origin | At `localhost:3001` a fresh synthetic account enrolled from the homepage and completed all eight NPSE place-value steps. After a deliberate wrong answer, a reload showed one completion, nine checks, one hint and zero independent first-try wins in PostgreSQL. Browser page errors were zero. |
| Source protection | Git ignores the private file. The candidate URL returned HTTP 404 and the authenticated learner catalogue contained no candidate IDs. Publication remains an operator CLI workflow with a recorded human decision and an audit entry. |

The browser run found and led to fixes for a spaced subject URL, a duplicated wrong check when pressing Try again, repeated guest speech and stale sample history after Back. The offline test cleared the network, reloaded an incorrect fraction, accepted the correction offline and confirmed exactly two checks and one completion after reconnect. Tablet, small-phone, desktop, enlarged-text and keyboard paths were exercised using Chrome. The existing tests include automated accessibility scans. [Phone abacus](../tests/evidence/presentation/place-value-phone.png) · [Saved recap](../tests/evidence/presentation/place-value-recap.png) · [Quadratic graph](../tests/evidence/presentation/quadratic-desktop.png)

To reproduce the checks from the inner checkout, use the following commands.

```powershell
npm run local:setup
npm run content:presentation
npm run content:presentation -- --database
npm run test:setup
npm run lint
npm run typecheck
npm test
npm run test:db
npm run build
npm run test:e2e
```

## Five-to-eight-minute rehearsal

1. Sign in, choose **NPSE** and select Mathematics. In the abacus, set the hundred-thousands column to 3 first, then to 4. Use the hint and Continue. Finish the activity and reload the results to show saved progress. [Place value to millions](http://localhost:3001/subjects/mathematics?lesson=course-npse-place-value)
2. In NPSE English, tap the words to build Hawa’s sentence. Switch to General Paper and put the butterfly stages in order. [Sentence builder](http://localhost:3001/subjects/english?lesson=course-npse-sentence-builder) · [Life cycles and food chains](http://localhost:3001/subjects/general-paper?lesson=course-npse-life-and-energy)
3. Use **Change track** on Home. In BECE Mathematics, change both sides of the equation. Switch to WASSCE Mathematics and mark the two intercepts. [Equation balance](http://localhost:3001/subjects/mathematics?lesson=course-bece-linear-equations) · [Quadratic roots](http://localhost:3001/subjects/mathematics?lesson=course-wassce-quadratic-roots)
4. Filter the bank, answer one question and open a revision mock. Flag a question, submit from the review screen and follow the topic recommendation. [Practice](http://localhost:3001/practice) · [Mocks](http://localhost:3001/mocks) · [Results](http://localhost:3001/results)
5. End with the distinction between EDEN original material and the 68 private records awaiting source and permission review. The local browser and database suffice for the entire demonstration.

## Outstanding work and scope

| Status | Item |
| --- | --- |
| Partial | NPSE Mathematics and both Reasoning subjects meet their suggested lesson minimums. BECE and WASSCE Mathematics meet theirs. NPSE English has 6 of 10 and General Paper 8 of 15. BECE English and Science each have 4 of 8. WASSCE English has 4 of 8, Chemistry 5 of 8 and the earlier Science pathway has 2 of 5. The implementation stopped at the tested presentation milestone specified in the handoff. Priorities for the next content batch are NPSE English and General Paper, followed by secondary English and Science. |
| Deferred | The complete 30-unit and 23-unit primary maps, term-by-term packs, searchable reference lists and open-ended composition drafting/rubric workflows. Current graded writing covers objective sentence construction and punctuation. |
| Blocked for publication | Original photos, verified paper transcription, answer keys and rights clearance are outstanding. Educator sign-off and external syllabus mapping remain future work. |
| Outside local verification | Real Google OAuth, hosted database/network performance, physical devices, real audio equipment and production deployment. Google sign-in was exercised with the existing isolated OIDC fixture. The presentation launcher uses local email sign-in. |
| Operational note | PostgreSQL’s Node driver emitted a deprecation notice about concurrent queries on one client in the test logs. All persistence assertions passed on the locked dependency versions. |
| Credits | The owner reported approximately 357 credits at intake. The agent received no billing telemetry. No paid model, image service, external deployment or emergency-reserve approval was used. |

## Changed implementation areas

- **Local runtime and database** — `package.json`, `next.config.ts`, `scripts/local-development.mjs`, `scripts/ensure-local-db.mjs`, `src/server/db.ts` and `prisma/seed.ts`.
- **Marking and persistence** — `src/lesson/answers.ts`, `contracts.ts`, `authored-plan.ts`, `src/server/engine.ts`, `attempts.ts`, `content.ts`, `tutor.ts`, the lesson page, `lesson-room.tsx`, `outbox.ts` and `sync-status.tsx`.
- **Offline and account handling** — the offline study page and component, the public shell service worker, `study-cache.ts`, session controls, access form and student shell.
- **Original curriculum and import** — `src/server/study-content.ts`, `study-library.ts`, `study-maths.ts`, `study-language-science.ts`, `study-reasoning.ts`, `revision-mock.ts`, the original JSON input and `scripts/presentation-content.ts`.
- **Catalogue and assessment UI** — the subject roadmaps, practice and mocks pages, mock API, launch controls, runner, widget registry, manipulatives, new study widgets and `study.css`.
- **Verification and handover** — presentation and latency browser specs, content and database sweep tests, existing assertions updated for immediate explanations and expanded counts, rehearsal screenshots, README, implementation status and the decision log.

