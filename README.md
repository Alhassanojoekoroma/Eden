# PastPaper Salone

An AI-powered examination preparation and learning platform for students in
Sierra Leone, covering **NPSE**, **BECE**, **WASSCE** and **Private WASSCE**.

**Phase 1** (the student learning MVP): past-paper library, search and
filtering, rights-gated paper access, student accounts, an AI study assistant
grounded in approved material, AI practice quizzes with objective scoring, study
guides, progress tracking, and a low-bandwidth/offline foundation.

**Phase 2** (teacher-managed mock examinations): schools, classes and
enrolment, an examination builder, a timed runner with server-held deadlines,
automatic marking of objective questions, and results reporting. See
[Mock examinations](#mock-examinations-phase-2).

---

## Quick start

```bash
npm install
cp .env.example .env          # then edit AUTH_SECRET at minimum
npm run db:local              # starts a local PostgreSQL (leave running)
npm run db:deploy             # applies migrations
npm run db:seed               # loads demonstration data
npm run dev                   # http://localhost:3000
```

Demo accounts created by the seed:
`student@example.com` / `StudyHard2026!` and
`teacher@example.com` / `TeachWell2026!`

> **About the seeded papers.** Every paper record in the seed is a
> **demonstration record**, labelled as such in the database and in the UI. None
> of them reproduces a real examination paper. See
> [Content and rights](#content-and-rights) below.

---

## Contents

- [Architecture](#architecture)
- [Technology](#technology)
- [Project structure](#project-structure)
- [Environment variables](#environment-variables)
- [Database](#database)
- [AI configuration](#ai-configuration)
- [Mock examinations (Phase 2)](#mock-examinations-phase-2)
- [Topic diagnosis](#topic-diagnosis)
- [Content and rights](#content-and-rights)
- [Offline and low bandwidth](#offline-and-low-bandwidth)
- [Security](#security)
- [Testing](#testing)
- [Deployment](#deployment)
- [Known limitations](#known-limitations)
- [Commands](#commands)

---

## Architecture

Layers are kept separate so business rules live in one place and can be tested
without a browser or a network:

```
app/                UI (Server Components) + route handlers + Server Actions
  api/                JSON API — the documented interface (API spec section 3+)
  actions/            Server Actions for forms (progressive enhancement)
components/         Presentation only; no business logic
lib/
  auth/               Sessions, password hashing, guards, schemas
  content/            Content-rights decision engine (pure, exhaustively tested)
  papers/             Library read model: search, filters, taxonomy
  learning/           Practice sets, attempts, scoring, bookmarks, progress
  teaching/           Phase 2: school boundary, exam authoring, sittings, results
  ai/                 Provider adapters, retrieval, prompts, validation, usage
  offline/            Sync contract, idempotent processing, study packs
  security/           Rate limiting, request identity, audit trail
  storage/            Signed asset delivery, upload validation
  db/                 Prisma client
```

Two rules hold throughout:

1. **The database is the source of truth for authorisation.** Roles, ownership
   and content rights are read from rows and enforced server-side. Nothing a
   client sends can widen access.
2. **Every server module that touches a secret imports `server-only`.** That
   makes leaking one into a client bundle a build error rather than a review
   item.

### Request flow for a rights-gated paper

```
GET /api/papers/:id/download
  → rate limit (per user or per hashed client hint)
  → load paper gate state from the database
  → evaluatePaperAccess()   ← publication → verification → rights → mode
  → 403 with a student-readable reason, or a short-lived signed URL
  → audit event either way
```

### AI request flow

```
Student → /api/ai/*      authenticate → quota → validate input
        → retrieval      only VERIFIED + rights-cleared chunks
        → prompt build   server-owned system prompt; untrusted text wrapped
        → provider       Anthropic or OpenAI-compatible, server-side key
        → validation     schema + structural + false-provenance checks
        → persistence    result + provenance + usage telemetry
        → response       labelled AI-generated, with citations when grounded
```

---

## Technology

| Concern | Choice |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript (strict) |
| Styling | Tailwind CSS 3 with design tokens from the project design system |
| Database | PostgreSQL via Prisma 6 |
| Auth | First-party opaque-token sessions (scrypt password hashing) |
| AI | Provider-agnostic adapter; Anthropic SDK or any OpenAI-compatible API |
| Storage | Cloudinary authenticated delivery (optional; degrades honestly) |
| Offline | Hand-written service worker + IndexedDB queue |
| Tests | Vitest (unit + integration against real Postgres), Playwright (E2E) |

---

## Project structure

Screens implemented (UI/UX spec section 3):

| Route | Purpose |
|---|---|
| `/` | Home: search, exam desks, AI entry |
| `/dashboard` | Signed-in landing surface: what to do next, then progress |
| `/library`, `/library/[slug]` | Exam library and exam desk |
| `/papers`, `/papers/[id]` | Search/filter results and the paper viewer |
| `/study` | AI tutor |
| `/practice`, `/practice/[setId]` | Quiz generator and quiz session |
| `/practice/attempts/[attemptId]` | Results with explanations |
| `/guides`, `/guides/[id]` | Study guide generation and reading |
| `/me`, `/me/bookmarks`, `/me/settings` | Progress, saved items, profile |
| `/offline` | Study packs and what works without a connection |
| `/login`, `/register`, `/forgot-password`, `/reset-password` | Accounts |
| `/about/ai`, `/about/content-rights`, `/about/privacy` | Transparency pages |
| `/exams`, `/exams/[attemptId]`, `/exams/[attemptId]/result` | Mock examinations set for you: sit one under a timer, then read your result |
| `/teach`, `/teach/[schoolId]` | Schools you teach at, and their mock examinations |
| `/teach/[schoolId]/new`, `/teach/[schoolId]/exams/[examId]` | Create a paper, write its questions, assign it to a class, release it |
| `/teach/[schoolId]/exams/[examId]/results` | Class results, question breakdown, integrity signals |
| `/teach/[schoolId]/attempts/[attemptId]` | One student's script, and marking for short answers |
| `/teach/[schoolId]/classes`, `/teach/[schoolId]/classes/[classId]` | Classes and enrolment |

---

## Environment variables

All values are **server-only**; none is exposed to the browser. See
[`.env.example`](.env.example) for the annotated list.

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string (Neon in production) |
| `AUTH_SECRET` | yes | 32+ random bytes. `openssl rand -base64 48` |
| `APP_URL` | yes | Public base URL, no trailing slash |
| `APP_ENV` | yes | `development` / `staging` / `production` |
| `SESSION_TTL_DAYS` | no | Session lifetime, default 30 |
| `AI_PROVIDER` | no | `anthropic`, `openai` or `disabled` (default) |
| `AI_MODEL` | no | Model id for the chosen provider |
| `ANTHROPIC_API_KEY` | if anthropic | Server-side only |
| `OPENAI_API_KEY` | if openai | Server-side only |
| `OPENAI_BASE_URL` | no | For OpenAI-compatible gateways |
| `AI_MAX_OUTPUT_TOKENS` | no | Per-generation ceiling, default 2000 |
| `AI_TIMEOUT_MS` | no | Provider timeout, default 45000 |
| `AI_RATE_LIMIT_PER_HOUR` | no | Per-student AI quota, default 40 |
| `AI_RATE_LIMIT_PER_IP_PER_HOUR` | no | Per-connection AI ceiling |
| `AUTH_RATE_LIMIT_PER_15MIN` | no | Sign-in/registration attempts |
| `CLOUDINARY_CLOUD_NAME` | for files | Without it, paper files are unavailable |
| `CLOUDINARY_API_KEY` | for files | |
| `CLOUDINARY_API_SECRET` | for files | |
| `STORAGE_SIGNED_URL_TTL_SECONDS` | no | Signed URL lifetime, default 300 |
| `UPLOAD_MAX_BYTES` | no | Ingestion upload ceiling, default 25 MB |

Configuration is validated at boot ([`lib/env.ts`](lib/env.ts)); a missing or
placeholder value fails fast with a readable message rather than half-working.

---

## Database

The schema implements the ERD specification: 38 tables. Twenty-nine cover
Phase 1 — examination taxonomy, papers with rights and verification history, the
retrieval corpus, student learning records, AI telemetry, offline packs and a
security audit trail.

The remaining nine carry **Phase 2** (school, membership, class, enrolment, mock
exam, question, assignment, attempt, answer). See
[Mock examinations](#mock-examinations-phase-2) and
[`prisma/schema.prisma`](prisma/schema.prisma).

### Local development database

`npm run db:local` starts a real PostgreSQL 18 server from the
`embedded-postgres` package, so contributors need neither Docker nor a system
Postgres. It is the same engine as production, so migrations and SQL behave
identically to Neon.

```bash
npm run db:local            # start (Ctrl+C to stop)
npm run db:local -- --once  # start, ensure the database exists, exit
```

The cluster lives in `.pgdata/` inside the project — **except** when the project
sits in a cloud-synced folder (OneDrive, Dropbox, Google Drive, iCloud), in which
case it is placed under `%LOCALAPPDATA%` (or `~/.cache`) instead and the command
says so on startup.

That is not a preference. A sync client locks, copies and replaces files
underneath the running cluster, and the failure is not clean: backends are killed
by an external exception, the postmaster terminates every session and
reinitialises, and in-flight queries fail with *"Can't reach database server"*.
It was diagnosed here after three incidents, one of which failed 125 of 311 tests
and took nine times as long to do it. Set `LOCAL_PG_DATA_DIR` to override.

### Migrations and seed

```bash
npm run db:migrate     # create a migration during development
npm run db:deploy      # apply migrations (used in deployment)
npm run db:seed        # reset and load demonstration data
npm run db:studio      # browse the data
```

Search uses a materialised `Paper.searchText` column with a `pg_trgm` GIN index,
so case-insensitive substring matching stays index-backed on a small instance.

---

## AI configuration

The AI layer is off by default. With `AI_PROVIDER=disabled` the app **says so**:
`/study` shows an honest "not available on this deployment" state, quiz and
guide generation are disabled, and nothing is fabricated. Papers, search,
bookmarks, existing quizzes and progress all keep working.

To enable it:

```bash
AI_PROVIDER="anthropic"
AI_MODEL="claude-opus-5"
ANTHROPIC_API_KEY="sk-ant-..."
```

or, for any OpenAI-compatible endpoint:

```bash
AI_PROVIDER="openai"
AI_MODEL="gpt-4o-mini"
OPENAI_API_KEY="..."
OPENAI_BASE_URL="https://api.openai.com/v1"
```

Adding a provider means implementing the `AIProvider` interface in
[`lib/ai/types.ts`](lib/ai/types.ts) and registering it in
[`lib/ai/providers/index.ts`](lib/ai/providers/index.ts). No UI or route change
is needed.

### Safety controls

- System prompts are server-side and versioned (`PROMPT_VERSION`), recorded on
  every generated artefact so an evaluation run traces back to its prompt.
- Student input and retrieved documents are wrapped in explicit
  `<untrusted_*>` blocks whose delimiters they cannot close, with zero-width and
  bidi characters stripped.
- Generated questions and guides are schema-validated, then checked for
  **false provenance** — any claim to be an official past question or marking
  scheme is rejected and regenerated once before failing safely.
- Free-text answers that assert official provenance are softened and flagged.
- Per-student hourly quota plus a per-minute burst guard; failed provider calls
  do not consume quota.
- Usage telemetry stores provider, model, tokens, latency and status — never
  message content.

---

## Mock examinations (Phase 2)

Teachers set timed mock examinations for a class; students sit them in the
browser; objective questions are marked the moment a paper is handed in.

```
teacher: create paper → write questions → assign to a class → release
student: /exams → sit under a server-held countdown → hand in
teacher: results, question breakdown, mark the short answers
```

The rules that make this trustworthy are all server-side:

| Concern | How it is handled |
|---|---|
| Who may sit a paper | A join: assignment → class → enrolment. An examination id from another school or another class resolves to nothing, so it cannot be reached by guessing |
| The countdown | `dueAt` is computed when the attempt starts and stored. The client renders it; it never sets it. Changing the clock, pausing the tab or editing the DOM buys no time |
| Starting late | The deadline is the earlier of the student's own duration and the examination's closing time |
| The answer key | Never in a student payload — the runner query omits `correctOption`, and both a unit and an E2E test assert it is absent from what reaches the browser |
| Abandoned sittings | A paper left open is graded when its time is up, so closing the tab does not hide a result |
| Changing a live paper | Questions freeze once a student has started. Timing and instructions stay editable; the builder replaces the question forms with an explanation rather than failing on submit |
| Releasing marks | Students see marks only once the teacher closes the examination — otherwise the first to finish could hand the paper to everyone still sitting it |
| Short answers | Left unmarked rather than scored zero, and counted separately from what the machine could award |
| Integrity signals | Tab and paste events are recorded as counts a teacher interprets. Nothing blocks a student, ends an attempt or labels anyone — the PRD is explicit that this is evidence, not proof |

Teachers cannot create student accounts: a student registers themselves and is
added to a class by that email address, so the school never holds a password.

The seed creates a demonstration school, a class containing the demo student,
and one open Biology mock, so both sides can be exercised immediately:

```
Teacher: teacher@example.com / TeachWell2026!
Student: student@example.com / StudyHard2026!
```

Not built yet: rubric-based marking, re-sits, printed papers, and any analytics
beyond a class average and a per-question correct rate.

---

## Topic diagnosis

The point of the practice loop is to answer one question for a student: *what
should I study next?* Answering it needs evidence at the level of a topic, not a
subject — "Mathematics is weak" is not something anyone can act on this evening.

Every generated question therefore carries its own `topicId`
([`prisma/schema.prisma`](prisma/schema.prisma)). The parent set holds at most
one topic and a subject-wide set deliberately spans several, so without a
per-question topic a wrong answer is evidence about nothing in particular.

```
generate → model tags each question with a topic from a supplied list
         → server resolves that label against real Topic rows
student  → answers; each answer is stored against its question
diagnose → group answers by topic, judge each one
surface  → "what to study next" → prefilled practice on that topic
```

The model's tag is **a hint, never a key**. It is matched against the subject's
real topics, and anything that does not match resolves to `null`
([`lib/learning/service.ts`](lib/learning/service.ts)), so a hallucinated topic
name can neither create taxonomy nor mis-attribute an answer. An unattributed
question is simply absent from the diagnosis, which is the safe failure.

The judgement rules live in [`lib/learning/diagnosis.ts`](lib/learning/diagnosis.ts)
as pure functions, so they are testable without a database:

| Rule | Why |
|---|---|
| No judgement below four answered questions | A topic is not "weak" because a student got two questions wrong. Below the floor it reports `NOT_ENOUGH_EVIDENCE` and is shown to nobody |
| Every answer ever given counts | One bad quiz does not erase a good record, and one good quiz does not clear a real gap |
| Trend is reported separately from standing | A student on 38% who was on 0% is improving. Telling them only "needs work" is discouraging and, in the way that matters, wrong |
| Trend needs a full window either side | Four answers against four. A trend drawn from two answers is noise with a direction |

Thresholds are named constants in one place (`DIAGNOSIS`), not scattered
literals. Nothing here predicts an examination result: the dashboard says so, and
the AI system prompts forbid readiness claims outright.

### Class level

Registration and settings ask what class a student is in (JSS1–SS3). It is
optional, stored as `User.classLevel`, and distinct from `examFocus` — a JSS1 and
a JSS3 student can both be preparing for BECE and need very different pitching.
It sets the default quiz difficulty
([`lib/learning/class-levels.ts`](lib/learning/class-levels.ts)) and is passed
into the AI prompts as context, read from the student's own record server-side
and never from the request body.

---

## Content and rights

This is the part of the system that most needs to be got right, so it is
implemented as a single pure function,
[`evaluatePaperAccess`](lib/content/rights.ts), that every access path calls
server-side. It is unit-tested exhaustively across all 4 × 4 × 5 × 3 = 240
combinations of publication, verification, rights and distribution state.

Gates run in order, and failing an earlier one short-circuits:

```
published? → verified? → rights cleared? → what does the permission actually allow?
```

| Rights state | Result |
|---|---|
| `AUTHORIZED` + `VIEW_DOWNLOAD` | View in app, download the file |
| `AUTHORIZED`/`RESTRICTED` + `VIEW_ONLY` | View in app, **no** download |
| `RESTRICTED` + `NONE` | Metadata listed only |
| `REQUESTED` / `UNKNOWN` | Metadata listed, nothing served |
| `DENIED` | Metadata listed, nothing served |
| Not `VERIFIED`, or `WITHDRAWN` | Not listed at all |

Hiding the download button is a convenience, never the control: the download
endpoint re-runs the same check and returns 403 with a student-readable reason,
recording an audit event. Offline pack manifests apply the gate per item, so a
restricted paper is dropped from the pack rather than shipped to a device.

The retrieval corpus applies the same principle: only `VERIFIED` chunks whose
rights are `AUTHORIZED` or `RESTRICTED` can ever become AI context.

---

## Offline and low bandwidth

Implemented ([`public/sw.js`](public/sw.js),
[`lib/offline/`](lib/offline)):

**Works offline**
- Pages already visited, and the cached application shell
- Downloaded study packs (paper metadata, permitted files, topic notes)
- Answering an already-open quiz — answers queue in IndexedDB and are marked
  server-side on reconnect
- Saving/unsaving papers — queued and synced

**Needs a connection** (and the UI says so)
- The AI assistant, and generating any new quiz or study guide
- Searching for papers not already loaded
- Opening a paper that is not in a downloaded pack
- Signing in

Cache strategy follows the offline specification: cache-first for the shell and
versioned assets, stale-while-revalidate for exam/subject/paper metadata,
network-first for dynamic user data, and **never** automatic caching for large
document assets or AI endpoints.

Synchronisation is idempotent in two layers: a `SyncEvent` row keyed on
`(userId, clientEventId)`, and operations that are individually safe to repeat.
A replayed quiz submission is reported as `CONFLICT` and never overwrites a
recorded score.

Progressive enhancement: the header menu and the filter panel are native
`<details>` disclosures, and every authentication form posts to a Server Action,
so they work before JavaScript has loaded.

---

## Security

Implemented against the threat model:

| Threat | Control |
|---|---|
| Secret exposure | `server-only` on every secret-touching module; env validated at boot; E2E test asserts no secret appears in any shipped bundle |
| IDOR | `assertOwnership` on every owned resource; wrong owner yields **404**, not 403, so ids cannot be probed. 18 integration tests |
| Cross-school access (Phase 2) | Permission comes from a `SchoolMembership` row, never from `User.role`; the school id is a `where` clause on every query, so another school's examination is not found rather than refused |
| Exam answer keys | Never selected into a student payload; asserted absent from both the service result and the rendered page |
| Exam time limits | The deadline is computed and stored server-side at start, and writes are refused after it |
| Credential leakage | Auth forms use Server Actions, so a pre-hydration submit cannot fall back to a GET with the password in the URL |
| Brute force | Rate limits per connection **and** per account on sign-in |
| Account enumeration | Identical message and comparable work for unknown account vs wrong password; password reset always responds the same way |
| Password storage | scrypt (N=2^16, r=8, p=1) with per-password salt; parameters stored in the hash so they can be raised later |
| Session theft from a DB leak | Only the SHA-256 of the session token is stored |
| CSRF | SameSite=Lax cookies plus an Origin/Referer check against the request's own host |
| Prompt injection | Retrieved and student text isolated in untrusted blocks; delimiters neutralised; invisible characters stripped; length-bounded |
| XSS from AI output | Model output is rendered to React elements by a small markdown-lite renderer — never `dangerouslySetInnerHTML` |
| Unauthorised file access | Rights gate server-side on every request; short-lived signed URLs; storage keys never derived from user input |
| Malicious upload | Allowlisted MIME types, size ceiling and magic-number check |
| Log leakage | Audit rows store a salted 16-character hash of the client address, never an IP or message content |

Security headers (CSP with no third-party script origins, `frame-ancestors
'none'`, `object-src 'none'`, nosniff, referrer policy, HSTS in production) are
set in [`next.config.ts`](next.config.ts).

Privacy: the account model stores name, email, password hash and an optional
examination focus. There is no age, school, address, phone or location field
anywhere in the schema — NPSE and BECE students may be children, so data
minimisation is the design rather than a policy note.

---

## Testing

```bash
npm run db:local      # in one terminal
npm test              # 304 unit + integration tests
npm run test:e2e      # 128 end-to-end tests (64 × desktop and mobile)
npm run verify        # typecheck + lint + unit/integration
```

Integration and E2E tests run against a **real PostgreSQL database**, so
queries, constraints, cascades and unique indexes are genuinely exercised.

| Suite | Count | Covers |
|---|---|---|
| `tests/unit/rights` | 14 | Rights engine, exhaustive over all 240 states |
| `tests/unit/scoring` | 12 | Objective scoring, unanswered handling, feedback wording |
| `tests/unit/diagnosis` | 15 | Topic weakness rules: evidence floor, accumulation, trend |
| `tests/unit/ai-validation` | 33 | Output schema, structure, false-provenance detection |
| `tests/unit/prompt-safety` | 30 | Injection defences, prompt content rules |
| `tests/integration/authorization` | 18 | IDOR across every owned resource |
| `tests/integration/search` | 31 | Filters, keyword search, pagination, visibility |
| `tests/integration/auth` | 29 | Registration, login, reset, enumeration defences |
| `tests/integration/sync` | 16 | Offline sync idempotency and conflicts |
| `tests/integration/ai-pipeline` | 23 | Full AI pipeline via a stub provider |
| `tests/integration/topic-diagnosis` | 5 | Per-question topic survives marking; isolation per student |
| `tests/integration/teaching` | 18 | Phase 2 school tenancy boundary and cascades |
| `tests/integration/mock-exams` | 32 | Eligibility, deadlines, grading, release, freezing |
| `tests/unit/exam-grading` | 15 | Objective marking, mixed papers, deadline arithmetic |
| `tests/e2e/student-journey` | 20 | E2E-01 to E2E-08 from the test plan |
| `tests/e2e/accessibility-offline` | 35 | A11y, responsive, PWA, security headers |
| `tests/e2e/mock-exams` | 9 | Teacher builds and releases; student sits and hands in |

Before the first E2E run:

```bash
npx playwright install chromium
```

The test database is separate (`pastpaper_salone_test`); create and migrate it
once:

```bash
DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5433/pastpaper_salone_test" npm run db:deploy
```

---

## Deployment

```bash
npm ci
npm run verify          # typecheck, lint, tests
npm run build           # production build
npm run db:deploy       # migrations, in a controlled step
npm start
```

Checklist before a release (from the deployment runbook):

- `AUTH_SECRET` is a real random value, not the placeholder (validated at boot
  when `APP_ENV=production`)
- `APP_URL` matches the deployed origin
- Database backups configured and a restore tested
- If AI is enabled, the provider key is set server-side only and quotas are
  sized for expected traffic
- Rate limiting backed by a shared store if running more than one instance
  (see [Known limitations](#known-limitations))

---

## Known limitations

These are real and deliberately not papered over.

1. **Rate limiting is in-process.** Correct for a single instance; on a
   multi-instance or serverless deployment the limits become per-instance.
   `setRateLimitStore()` in [`lib/security/rate-limit.ts`](lib/security/rate-limit.ts)
   is the seam for a Redis-backed store. The per-student AI quota is already
   database-backed and therefore correct across instances.
2. **No email transport.** Password reset generates and stores a valid token,
   but nothing sends it. In development the link is logged to the server console
   so the flow is testable. An email provider must be wired in before real use.
3. **No real paper files.** Storage integration is implemented but unconfigured;
   the viewer reports this honestly. No rights-cleared content has been ingested,
   so every seeded paper is a labelled demonstration record.
4. **RAG is keyword retrieval, not embeddings.** The AI/RAG specification defers
   semantic search until the metadata-scoped baseline is stable; the interface
   in [`lib/ai/retrieval.ts`](lib/ai/retrieval.ts) is written so the ranker can
   be swapped without touching callers.
5. **AI answer quality is untested.** The pipeline is verified end to end with a
   stub provider, but correctness, syllabus alignment and hallucination rate
   require the evaluation set described in the AI safety plan, run against a real
   provider. This has not been done.
6. **Topic tagging quality is unmeasured.** The plumbing that carries a topic
   from generation through to the diagnosis is covered by unit and integration
   tests against seeded data, but no question has ever been tagged by a real
   model. Whether the tags it chooses are sensible — and what share of questions
   come back unattributed — can only be answered by running against a live
   provider and reviewing a sample. Until then the evidence floor is doing more
   work than the tagger.
7. **The ingestion pipeline has no operator UI.** The rights and verification
   model, validation and storage helpers exist; content is currently loaded via
   the seed script. An operator workflow is Phase 1.5 work.
8. **A few controls need JavaScript**: the bookmark button (it queues offline
   saves in IndexedDB), the document loader, and the AI interfaces. Navigation,
   search, filtering, paper browsing and all authentication work without it.
9. **Data retention is undefined.** Sessions and reset tokens expire, but no
   retention period is set for AI conversations or activity history. This must be
   decided before real student data is collected.
10. **Legal review outstanding.** No content may be published until the sources
   and permissions have been reviewed for the Sierra Leone deployment context,
   including the safeguarding requirements for participants under 18.

---

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm start` | Run the production build |
| `npm run verify` | Typecheck + lint + tests |
| `npm run typecheck` | TypeScript, no emit |
| `npm run lint` | ESLint |
| `npm test` | Unit + integration tests |
| `npm run test:e2e` | Playwright end-to-end tests |
| `npm run db:local` | Start the local PostgreSQL server |
| `npm run db:migrate` | Create/apply a development migration |
| `npm run db:deploy` | Apply migrations (deployment) |
| `npm run db:seed` | Reset and seed demonstration data |
| `npm run db:studio` | Browse the database |

---

## Further reading

- [`docs/DECISIONS.md`](docs/DECISIONS.md) — architecture decisions, including
  where the specifications disagreed and what was chosen
- [`docs/CONTENT-INGESTION.md`](docs/CONTENT-INGESTION.md) — how to add real
  papers once rights are cleared
