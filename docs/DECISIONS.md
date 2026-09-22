# Architecture decisions

A record of the choices that were not obvious, including the two places where
the supplied specifications disagreed with each other. Each entry says what was
decided, why, and what would change it.

---

## D-001 — Build from scratch on Next.js 16

**Context.** The build instruction says to inspect the existing repository and
extend it rather than replace it. The working directory was empty, so there was
no existing stack to preserve.

**Decision.** Scaffold a new Next.js 16 / React 19 / TypeScript project matching
the stack named in the PRD (section 14): Next.js, Tailwind, PostgreSQL, Prisma.

Next.js **16** rather than 15: the 15.x line shipped a known CVE
(CVE-2025-66478) and a transitively vulnerable PostCSS. With no migration burden
to weigh against it, the current major was the safer starting point.
`npm audit` reports zero vulnerabilities.

---

## D-002 — Design tokens: the PRD table wins over the Bomba file

**Context — a genuine contradiction between supplied documents.**

- The build instruction and the UI/UX specification both name
  `Bomba-Design-System-Standalone.html` as the authoritative visual reference.
- That file defines a different palette: lavender `#B3BBFD`, star `#FFBA19`,
  ink `#000000`, 30px card radius.
- The PRD (section 17) and the UI/UX specification (section 1) both give an
  explicit token table: Primary `#5B43FF`, Ink `#101014`, Surface `#F7F7F8`,
  Lavender `#E8E4FF`, Pink `#FF9FBE`, Yellow `#FFC400`, radius 8/12/18/24.
- Those PRD values match the *other* supplied design-system file
  (`Casama_Inspired_Full_UI_Design_System`), which the user attached directly.

**Decision.** Use the PRD token table.

**Why.** The PRD is the stated product baseline, and the governance document
puts it first in the source-of-truth order. Its token table is explicit, is
repeated verbatim in the UI/UX specification, and matches a supplied stylesheet.
Two documents agreeing on specific hex values outweighs one filename reference.

**What was kept from Bomba.** Its structural language — bold display
typography, generous whitespace, strong dark contrast surfaces, rounded cards —
which the build instruction lists as the principles to preserve. Those are
compatible with either palette.

**To reverse:** change the `colors` block in `tailwind.config.ts`. Nothing else
hard-codes a hex value.

---

## D-003 — Rights as a pure function, not scattered checks

**Decision.** All access logic lives in `evaluatePaperAccess()` in
`lib/content/rights.ts`: pure, synchronous, no I/O.

**Why.** Content rights are the highest-consequence rule in the product — a
mistake means distributing something the project has no permission to
distribute. A pure function can be tested exhaustively (all 240 state
combinations are asserted, not sampled), and every caller demonstrably runs the
same logic. Scattering `if (paper.rightsStatus === ...)` across routes would
make that impossible to verify.

**Consequence.** The denormalised gate columns on `Paper` are a deliberate
duplication of the current `ContentRights`/`ContentVerification` rows, so the
hot search path stays one query. The history tables remain the audit record.

---

## D-004 — First-party session auth rather than a library

**Decision.** Opaque random session tokens in an httpOnly cookie, SHA-256 hash
stored in the database, scrypt for passwords. No NextAuth/Auth.js.

**Why.**
- The threat model requires that roles never come from the client. With a
  database-backed session and no role claim anywhere in the token, that is true
  by construction rather than by configuration.
- scrypt is in the Node standard library, so the authentication path has no
  third-party dependency and no native module to compile.
- Only email/password is needed for Phase 1; a federated-identity library would
  add surface area for no Phase 1 benefit.

**Consequence.** Password reset needs an email transport, which does not exist
yet (see D-005).

---

## D-005 — Password reset is implemented but undeliverable

**Decision.** Implement token generation, hashing, expiry, single use and
session revocation. Do **not** implement email delivery. In development, log the
link to the server console.

**Why.** No email provider was specified or supplied. Inventing one would mean
either a fake success message (the build instruction forbids faking) or an
unused dependency. The security-relevant half is complete and tested; only the
transport is missing, and that is stated in the README limitations.

**To complete:** call an email provider where the development log line sits in
`app/actions/auth.ts` and `app/api/auth/password-reset/request/route.ts`.

---

## D-006 — In-process rate limiting, with a documented seam

**Decision.** A fixed-window limiter in process memory, behind a
`RateLimitStore` interface, with `setRateLimitStore()` for substitution.

**Why.** Correct for a single instance, which is the Phase 1 deployment shape,
and adds no infrastructure dependency to a project that may run on modest
hosting. The interface makes the production upgrade a one-file change.

**Mitigation for the weakness.** The limit that matters most for cost — the
per-student AI quota — is counted from the `AIUsage` table, so it is already
correct across instances and survives restarts. The in-memory limiter is only a
burst guard in front of it.

---

## D-007 — Server Actions for authentication forms

**Decision.** Authentication and profile forms post to Server Actions. The JSON
API routes remain as the documented programmatic interface; both call the same
service functions.

**Why.** This was found by an end-to-end test, not by design. With a client-side
`onSubmit` handler, a submission made **before hydration completes** falls back
to a native GET — putting the password in the URL, and therefore in browser
history and any access log. On the low-end phones and slow connections this
product targets, that window is real, not theoretical. React buffers a
pre-hydration submission to a Server Action and replays it, which closes the
hole. It also removes client JavaScript.

**Consequence.** Form state comes back through `useActionState` rather than
fetch responses. Validation rules are shared — both paths use the same Zod
schemas — so the two interfaces cannot drift.

---

## D-008 — No root `loading.tsx`

**Decision.** Removed the root-level loading boundary; loading states are
declared per section with `<Suspense>` where they belong.

**Why.** Also found by test. A root `loading.tsx` wraps every route in a
Suspense boundary, so Next.js streams a `200` response before the page has run.
Any later `notFound()` then renders the 404 body under a **200 status** —
wrong for crawlers, caches and API correctness. Removing it restored real 404s
for unknown papers, exams and guides.

**Consequence.** Pages call `notFound()` on the straight-line path using
`find*` service variants that return `null`, rather than catching an error and
re-throwing inside a `catch`.

---

## D-009 — Native `<details>` for disclosures

**Decision.** The mobile navigation menu and the filter panel are
`<details>`/`<summary>` elements rather than JavaScript toggles.

**Why.** They work before hydration and with JavaScript unavailable, which is
the stated target environment. On desktop the filter panel is forced open with
CSS (`::details-content` plus a `display` fallback for older engines) so the
disclosure affordance only exists where it is needed.

---

## D-010 — Markdown-lite renderer instead of a markdown library

**Decision.** Render AI output to React elements with a small in-house parser
(`components/ai/study-prose.tsx`) supporting headings, lists, bold, italic and
inline code.

**Why.** Model output is untrusted text. `dangerouslySetInnerHTML` would turn a
successful prompt injection into stored XSS. Rendering to elements makes that
impossible by construction. A full markdown library would add a parser whose
escaping behaviour would then need auditing, plus bundle weight, for syntax the
prompts do not ask for. Unsupported syntax degrades to plain text — the safe
failure mode.

---

## D-011 — Keyword retrieval before embeddings

**Decision.** Metadata-scoped keyword retrieval over `ContentChunk`, ranked in
process, with a `pg_trgm` GIN index behind it.

**Why.** The AI/RAG specification (section 14) explicitly defers semantic
retrieval until the baseline is stable, and Phase 1 has a small corpus where
metadata scoping (exam, subject, topic) does most of the work. Adding a vector
database now would be infrastructure without evidence it is needed.

**To upgrade:** `retrieveContext()` is the only function to change; its callers
depend on the return shape, not the ranking method.

---

## D-012 — Embedded PostgreSQL for local development

**Decision.** `npm run db:local` boots a real PostgreSQL 18 from the
`embedded-postgres` package rather than requiring Docker.

**Why.** Same engine as the Neon production target, so migrations and SQL
behave identically — which SQLite would not. No Docker dependency, which matters
for contributors on constrained machines. Integration tests therefore run
against real Postgres rather than a mock, and genuinely exercise constraints and
cascades.

---

## D-013 — `server-only` as the secret boundary, with a test seam

**Decision.** Every module touching secrets, the database or provider keys
imports `server-only`. Vitest is configured with the `react-server` resolve
condition so those modules remain importable in tests.

**Why.** It converts "do not leak secrets to the client" from a review
convention into a build error. The test configuration mirrors what the Next.js
server bundler does, so the guarantee is not weakened to make tests pass.

---

## D-014 — Demonstration content is labelled in the data, not just the UI

**Decision.** Seeded papers carry `isDemoContent: true` in the database, a
`[DEMO]` title prefix, and an explicit notice in the description. The seed
deliberately includes papers in every rights state, including ones that must be
blocked.

**Why.** The build instruction forbids fabricating official examination papers.
Labelling only in the UI would leave the misleading claim in the data itself,
where an export or a future feature could surface it. Including blocked states
means the rights gates are exercised by the seed, not just by tests.

---

## D-015 — Honest degradation over graceful pretence

**Decision.** When a dependency is missing, say so specifically.

- No AI provider → `/study` explains that AI is unavailable on this deployment,
  and quiz/guide generation is disabled. Nothing is invented.
- No storage credentials → the viewer says the document cannot be shown *and
  why*, while paper metadata stays accurate.
- Retrieval finds nothing → the answer is labelled "General knowledge" rather
  than "Uses verified material".

**Why.** The specifications repeatedly forbid claiming capabilities the system
does not have. A vague "something went wrong" would technically avoid lying
while still leaving a student unable to tell whether the paper exists, whether
the feature is broken, or whether they did something wrong.
