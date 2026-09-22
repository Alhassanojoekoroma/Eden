# NPC / PastPaper Salone — architecture audit

**Audited:** 2026-09-10 · **Method:** reading the code, running it, and driving it
in a browser. Nothing below is inferred from a filename.

---

## What the application actually is

A Next.js 16 App Router application with a PostgreSQL database, serving two
audiences from one codebase:

- **Students** — a rights-gated past-paper library, an AI study assistant,
  AI-generated practice quizzes with server-side marking, study guides,
  topic-level diagnosis, and an offline foundation.
- **Teachers** — schools, classes and enrolment; an examination builder; timed
  mock examinations with server-held deadlines and automatic marking of
  objective questions; results reporting.

| | |
|---|---|
| Models / enums | 39 / 25 |
| Migrations | 5 |
| API route handlers | 40 |
| Pages | 36 |
| Server Action modules | 3 |
| Test files | 19 (311 unit+integration, 150 E2E) |

---

## Layering

```
app/            UI (Server Components), route handlers, Server Actions
components/     Presentation only — no business logic, no database access
lib/
  auth/           sessions, scrypt hashing, guards, schemas
  content/        rights decision engine (pure)
  papers/         library read model: search, filters, taxonomy
  learning/       practice, attempts, scoring, bookmarks, diagnosis
  teaching/       school boundary, exam authoring, sittings, results
  ai/             providers, retrieval, prompts, validation, usage
  offline/        sync contract, idempotent processing, study packs
  security/       rate limiting, request identity, audit trail
  storage/        signed delivery, upload validation
  observability/  structured logging
  db/             Prisma client
```

The boundary is real, not aspirational. I checked for the usual violations and
did not find them: no database calls in `components/`, no business rules in
`lib/ui`, and every module that touches a secret imports `server-only` — which
makes leaking one into a client bundle a build error rather than a review item.

### Two invariants hold throughout

1. **The database is the authority for authorisation.** Roles, ownership and
   content rights are read from rows and enforced server-side. Nothing a client
   sends widens access.
2. **Untrusted input is resolved, never trusted.** Slugs resolve to rows; a model's
   topic tag resolves against real topics for that subject; a teacher's topic id
   resolves against the paper's own subject. Unresolvable input becomes `null`
   rather than being stored.

---

## Request flows

**Rights-gated paper**

```
GET /api/papers/:id/download
  → rate limit → load gate state → evaluatePaperAccess()
  → publication → verification → rights → distribution mode
  → 403 with a student-readable reason, or a short-lived signed URL
  → audit event either way
```

`evaluatePaperAccess` is a pure function unit-tested across all 240 gate-state
combinations. Hiding the download button is convenience; this is the control.

**AI generation**

```
/api/ai/*  → authenticate → quota → validate input
           → retrieval (VERIFIED + rights-cleared chunks only)
           → prompt build (server-owned system prompt; untrusted text wrapped)
           → provider → schema + structural + false-provenance validation
           → persist result, provenance and usage telemetry
```

**Adaptive loop**

```
practice/mock answer → QuizAnswer / ExamAnswer (per question, with topicId)
                     → diagnoseTopics() — evidence floor, recency weighting, trend
                     → dashboard "what to study next"
                     → Learn this (guide) / Practise it (quiz), both prefilled
```

---

## Authentication and authorisation

- First-party opaque-token sessions. Only the **SHA-256 of the token** is stored,
  so a database leak yields no usable sessions.
- scrypt N=2¹⁶, r=8, p=1, per-password salt, parameters embedded in the hash so
  they can be raised later without invalidating existing passwords.
- `assertOwnership` uses `timingSafeEqual` and throws **404, not 403**, so ids
  cannot be probed. 18 integration tests cover IDOR across every owned resource.
- CSRF: `SameSite=Lax` plus an Origin/Referer check on all 15 mutating routes.
- Password change revokes every session.

**Verified empirically, not assumed.** Every protected page 307s a guest to
`/login?next=…`; every owned API returns 401. The one anonymously readable
endpoint is `/api/offline/packs`, which returns pack titles only.

---

## Strengths worth defending

- The **content-rights engine** is the best thing in the codebase: one pure
  function, exhaustively tested, called from every access path including offline
  pack manifests.
- **AI safety** is above the standard for a project this size: retrieved text goes
  into the *user* message inside `<untrusted_reference_material>`, never the
  system prompt; delimiters are neutralised; zero-width and bidi characters
  stripped; output is checked for false claims of official provenance and
  regenerated once before failing safely.
- **No false endorsement anywhere.** Every occurrence of "official" in the UI is a
  disclaimer denying officiality.
- **Honest degradation.** With no AI provider and no storage configured, the app
  says so plainly instead of failing obscurely.

---

## Weaknesses and technical debt

| Area | Finding |
|---|---|
| Content administration | **No code path creates, updates, publishes or withdraws a paper.** Papers exist only via the seed. A takedown would require direct SQL |
| Dead scaffolding | `requireRole`, `validateUpload`, `generateStorageKey`, `checksumOf` exist and are called from nowhere. `Question` and `ContentRights` are never read |
| Recommendation loop | Recommendations are recomputed per render. Nothing records what was recommended or whether it helped, so the system cannot learn |
| Difficulty | Chosen by the student; class level sets a default. Nothing adapts it from performance |
| Timing | `ExamAnswer` has no per-question timing, so timed-vs-untimed accuracy cannot be compared |
| Examination differentiation | One shared experience. NPSE, BECE and WASSCE differ only in content filtering |
| RAG | Keyword retrieval over `ContentChunk`, not embeddings. The corpus is seed data |
| Auth placement | Route handler for 30 of 31 routes, service layer for the integrity endpoint. Not a hole; the asymmetry is how one gets made |
| Rate limiting | In-process. Correct on one instance, per-instance on several |
| `x-forwarded-for` | Trusted unconditionally, so per-IP limits are evadable. The per-account limit contains it |

---

## Architecture divergence from the proposal

The proposal specifies a three-tier design with **Node.js + Express** exposing a
REST API. There is no Express dependency. The API is Next.js route handlers plus
React Server Actions, co-located in one deployable. PostgreSQL matches.

This is defensible — fewer moving parts, no CORS surface, server-only secrets
enforced by the bundler — but it is *not* the stated architecture and the
dissertation must justify it rather than describe a system that does not exist.

---

## Recommended architecture (direction, not rewrite)

The current structure is sound. The changes worth making are additive:

1. **A recommendation record.** Persist what was recommended, why, whether it was
   taken and what followed. Without it there is no feedback loop and no way to
   evaluate the engine.
2. **Per-question timing** on both answer tables, which unblocks time-pressure
   analysis at negligible cost.
3. **One authenticated rights-operator route** behind `requireRole`, which makes
   FR-16/FR-17 demonstrable and provides a takedown.
4. **An examination profile layer** so NPSE/BECE/WASSCE differences are data, not
   branches scattered through components.

Nothing here requires replacing what exists.
