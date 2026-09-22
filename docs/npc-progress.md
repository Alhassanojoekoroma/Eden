# NPC / PastPaper Salone — progress

Working state across sessions. Updated at the end of each working block.

**Last updated:** 2026-09-10 (WP4, WP5, WP1, WP6, WP2, WP3, WP7 complete)

---

## Where things stand

The application is a working Next.js 16 / PostgreSQL platform with two phases
built and tested: the Phase 1 student experience (rights-gated past-paper
library, AI tutor, practice generation, progress) and a Phase 2 teacher
subsystem (schools, classes, mock examinations with server-held timing and
automatic marking).

| Gate | State | Verified |
|---|---|---|
| Typecheck | PASS | 2026-09-10 |
| Lint | PASS | 2026-09-10 |
| Unit + integration | PASS — 325 tests, 78s | 2026-09-10 |
| End-to-end | PASS — 149 passed, 1 skipped by design | 2026-09-10 |
| Accessibility (axe) | PASS — 22 scans, 11 pages × 2 viewports | 2026-09-10 |
| Production build | PASS | 2026-09-10 |
| Health endpoint | PASS — `{"status":"ok","database":"up"}` | 2026-09-10 |
| Backup round trip | **UNVERIFIED LOCALLY** — no `pg_dump` on this machine; now exercised in CI | 2026-09-10 |

> **Read this before trusting a green row.** On 2026-09-10 this table claimed
> 311 passing while the suite was actually failing 125 tests. The cause was a dead
> database, not code — but the table said PASS because nobody had re-run it. A
> gate is only as true as its last run, which is why the column above exists.

---

## Completed

### Foundation
- **Version control.** Repository initialised. A curl cookie jar containing a
  live session token (`dash-cookies.txt`) was caught during the first staging
  and excluded, along with `.shots/` and `backups/`.
- **CI.** `.github/workflows/ci.yml` — typecheck, lint, unit/integration and
  E2E against a real Postgres service container.
- **Observability.** `lib/observability/logger.ts` emits single-line JSON in
  production, readable lines in development. `GET /api/health` reports database
  reachability. Prompted by a real incident: Postgres died, every page returned
  500, and nothing anywhere noticed.
- **Backups.** `npm run db:backup` / `db:restore` / `db:backups`. Restore
  refuses without `--force` and refuses outright against a hosted URL.

### Adaptive learning
- **Per-question topics.** `PracticeQuestion.topicId` and
  `MockExamQuestion.topicId`. Both are resolved server-side against the owning
  subject, so neither a hallucinated model tag nor a teacher's form post can
  attach a topic from elsewhere. Unattributed is the safe failure.
- **Topic diagnosis.** `lib/learning/diagnosis.ts` — pure, directly tested.
  Evidence floor (4 answers) before any judgement; all history accumulates;
  trend reported separately from standing.
- **Recency weighting.** 45-day half-life, so a student stops being told to
  revise something they have since fixed. Evidence older than 90 days is marked
  stale, which invites reassessment rather than restating an old verdict.
- **Mock exams feed the diagnosis.** Marked `ExamAnswer` rows now count.
  Unmarked short answers are excluded — an answer awaiting a human marker is
  not evidence.
- **The loop closes.** Weak topics surface on `/dashboard` and `/me` with
  *Learn this* (study guide, prefilled) then *Practise it* (quiz, prefilled).

### Accounts
- **Class level** (JSS1–SS3) on registration and settings; sets default quiz
  difficulty and is passed to the AI as context, read from the student's record
  server-side.
- **Data export and deletion.** `GET`/`DELETE /api/me/account`. Deletion
  requires typing the account email. Audit rows deliberately survive.
- **Email verification.** Hashed single-use token, 24h. Confirming does not
  sign the user in. Sign-in does not require it while there is no mail
  transport.

### Correctness and quality
- **Fixed:** a race where two concurrent quiz submissions could both write, the
  slower overwriting a recorded score. The attempt is now claimed conditionally
  inside the transaction.
- **Fixed:** WCAG AA colour-contrast failures on every page, found by adding an
  axe-core scan. `ink.subtle` measured 3.16:1 where AA needs 4.5:1.
- **Fixed:** `next lint` removal in Next.js 16 had left `npm run lint` broken.
- **Removed:** `VerifiedBadge` (no callers; wording risked implying an
  endorsement the project does not have) and `tokensMatch` (no callers).
- **Consolidated:** `resolvePrefill()`, replacing the same slug-guard written
  twice.

---

## Not built — and not claimed

Listed so no one reads capability into silence.

| Area | Reality |
|---|---|
| Content ingestion | No operator UI. **No code path anywhere creates, updates, publishes or withdraws a paper.** Papers exist only via the seed. `requireRole`, `validateUpload`, `generateStorageKey` and `checksumOf` exist and are called from nowhere |
| Takedown | Cannot be performed except by direct SQL |
| Diagnostic assessment | No dedicated diagnostic. The profile is built from whatever the student happens to practise |
| Recommendation history | Recommendations are computed per render. Nothing records what was recommended, whether it was taken, or whether it helped |
| Difficulty adaptation | Difficulty is chosen by the student; class level sets the default only. Nothing adapts it from performance |
| Common-mistake detection | Not implemented. No distractor-level or error-pattern analysis |
| Time-pressure analysis | `ExamAnswer` has no per-question timing, so timed-vs-untimed accuracy cannot be compared |
| Mastery states | Four standings (`NEEDS_WORK`/`MIXED`/`SECURE`/`NOT_ENOUGH_EVIDENCE`), not the seven-state model |
| NPSE/BECE/WASSCE experiences | One shared experience. No age-appropriate variation, no progressive hints, no gamification |
| Exam readiness | Deliberately absent. Prompts forbid readiness claims and the dashboard says the numbers are not a prediction. **This conflicts with the brief and needs a decision** |
| Teacher content workflow | Teachers author mock exams only. No material upload, no review/approval pipeline, no path into the knowledge base |
| RAG | Keyword retrieval over `ContentChunk`, not embeddings. Corpus is seed data |
| Question bank | The `Question` table is never written or read. `ContentRights` is written by the seed and read by nothing |
| Landing page | Not started. A brief exists (`NPC_Landing_Page_Claude_Master_Prompt.txt`) |
| Parent/guardian | Not started |

---

### Environment
- **The local database no longer lives in OneDrive.** `scripts/local-postgres.ts`
  detects a cloud-synced project directory and places the cluster under
  `%LOCALAPPDATA%` instead. This was the root cause of three "the database died"
  incidents: a sync client mutating files beneath a running cluster kills backends
  with an external exception and forces reinitialisation. Symptom was always the
  same — mass test failure with *"Can't reach database server"*. After the move
  the suite went from **125 failures in 648s to 311 passing in 73s**.
- **CI could never fire.** The workflow triggered on `main`; the branch is
  `master`. Fixed to cover both.
- **CI now exercises backup and restore**, because the client tools are absent
  locally and an untested backup is not a backup.

---

## Known issues

1. **AI has never run against a real provider.** `AI_PROVIDER=disabled`. The
   pipeline is proven with a stub; answer quality, syllabus alignment and
   hallucination rate are unmeasured.
2. **Topic tagging quality is unmeasured.** No question has ever been tagged by
   a real model. Until it has, the evidence floor is doing more work than the
   tagger.
3. **Storage is unconfigured.** No Cloudinary credentials, so no paper file has
   ever been served. The viewer reports this honestly.
4. **Rate limiting is in-process.** Correct on one instance; per-instance on
   several. `setRateLimitStore()` is the seam.
5. **`x-forwarded-for` is trusted unconditionally**, so per-IP limits are
   evadable. The per-account limit contains the risk.
6. **Auth placement is inconsistent** — in the route handler for 30 of 31 API
   routes, in the service layer for the integrity endpoint. Not a hole, but the
   asymmetry is how one gets made later.
7. **E2E state is shared between projects.** Desktop hands in the seeded mock,
   so mobile correctly skips one test. Sign-ins must be cached or the per-IP
   auth limit starves later specs.

---

## Build brief — work package status

Order used: WP4 → WP5 → WP1 → WP2 → WP6 → WP3 → WP7 → WP8 → WP9 → WP10 → WP11.

| WP | What | State |
|---|---|---|
| WP4 | Content schema (`Question`, `Option`, `Solution`) | **DONE** — verified against the database |
| WP5 | Seed 9 papers, 128 questions, 3 explanation registers | **DONE** — all five specimens present |
| WP1 | Signup stripped to four inputs; phone **or** email | **DONE** — verified end to end in a browser |
| WP6 | Dashboard/library silent personalisation | **DONE** — verified in a browser |
| WP2 | Level-aware theming (`ThemeProvider`, dev switcher) | **DONE** — verified at all three levels |
| WP3 | Landing page rebuild (rotating hero, scroll animation) | **DONE** — verified at 1280px and 360px |
| WP7 | Attempts, mastery, spaced repetition, heat map | **DONE except the confidence prompt** — `TopicMastery`, 3/7/14/30 ladder, mistake review and heat map all live; nothing yet *asks* how sure a student is, so `confidenceBefore` is always null |
| WP8 | Interaction toolkit (equations, diagrams, annotation, tables) | **NOT STARTED** — the seeded specimens exist to build against |
| WP9 | AI layer (single provider file, grounding, cache, classifier) | **PARTIAL** — provider adapter, retrieval, validation and quotas exist; **no** explanation cache, no error classifier, no study-plan generator, and it has never run against a real provider |
| WP10 | Offline, downloadable bundles, encrypted app storage | **PARTIAL** — service worker and sync exist; packs store only a manifest; **no** encrypted IndexedDB storage |
| WP11 | Engagement with guardrails | **NOT STARTED** |

#### A trap worth knowing about

Running two vitest processes against the one test database at the same time
produces a convincing impersonation of a broken product: unique-constraint
collisions, foreign-key violations, dozens of failures across unrelated files.
It happened here because a targeted run was started while `npm run verify` was
still going in the background. `fileParallelism` is already off; that only guards
*within* a run. If a suite fails in a way that looks structural, check nothing
else is touching `pastpaper_salone_test` before believing it.

---

## Deviations to sanction or overrule

1. **`classLevel` was kept.** WP1 says remove the class question; it is gone from
   signup but still in Settings, because it pitches AI explanations and sets the
   default quiz difficulty. Deleting the column would have destroyed working
   behaviour built earlier at the owner's request.
2. **`examFocus` is the brief's `examLevel`.** Same concept, existing name, 14
   files. Not renamed.
3. **`isDemoContent` (Paper) vs `isMockData` (Question/Solution)** — two names for
   one idea. One should win.
4. **WP5 question counts** average 14 per paper against the brief's 20–30. The
   MCQ papers hit the range; the structured papers are short because each carries
   a full mark scheme, working steps and three registers.

---

## Documentation

All six documents the brief requires now exist:

| Document | Contents |
|---|---|
| `npc-architecture-audit.md` | Layering, request flows, strengths, debt, proposal divergence |
| `npc-bug-report.md` | 14 numbered bugs — 8 fixed, 6 open — with root cause and fix |
| `npc-progress.md` | This file |
| `database-architecture.md` | 39 models by domain, ERD coverage, integrity, gaps |
| `adaptive-learning-engine.md` | The loop, evidence rules, thresholds, what it will not claim |
| `adaptive-learning-decisions.md` | 10 decision records, including two open questions |

---

## Next

In the order I would take them:

1. **Landing page** — a brief exists and it is self-contained.
2. **Recommendation history** — record what was recommended and what followed.
   Cheap now, and it is the only way to learn whether any of this helps.
3. **Per-question timing** on `ExamAnswer`, which unblocks time-pressure
   analysis.
4. **A minimal rights-operator path** — one authenticated route behind
   `requireRole` that sets publication and rights status. Makes FR-16/FR-17
   demonstrable and provides a takedown.
5. **Decide the readiness question.** The build refuses to predict outcomes; the
   brief asks for a readiness indicator. Both are defensible. Pick one.
