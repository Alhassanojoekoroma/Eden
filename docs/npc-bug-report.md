# NPC / PastPaper Salone — bug report

Bugs found by reading, running and driving the application. Severity is about
consequence, not effort. Fixed entries stay in the register so the history is
visible.

| Severity | Meaning |
|---|---|
| CRITICAL | Security, data loss, integrity, or a false claim to a student |
| HIGH | A stated requirement is not met, or a documented guarantee is untrue |
| MEDIUM | Real defect with a workaround or narrow blast radius |
| LOW | Consistency and polish |

---

## FIXED

### BUG-001 — Concurrent submissions could overwrite a recorded score
**Category** Data integrity · **Severity** CRITICAL · **Status** FIXED

*Current behaviour (before fix):* `submitAttempt` checked `status === 'SUBMITTED'`
on a row read **before** the transaction, and the final update was keyed on `id`
alone. Two concurrent submissions both passed the check and both wrote; the
slower one replaced the earlier score and added a duplicate activity row.

*Why it mattered:* the project states in writing that "a replayed quiz submission
is reported as CONFLICT and never overwrites a recorded score". That was true on
the offline-sync path and false on the direct API — a documented guarantee that
did not hold.

*Root cause:* check-then-act across a transaction boundary (TOCTOU).

*Fix:* the attempt is claimed conditionally **inside** the transaction via
`updateMany({ where: { id, status: 'IN_PROGRESS' } })`, throwing `conflict` when
zero rows move. Regression test fires both submissions concurrently and asserts
exactly one wins.

---

### BUG-002 — WCAG AA contrast failures on every page
**Category** Accessibility · **Severity** HIGH · **Status** FIXED

*Current behaviour:* `ink.subtle` measured **3.16:1** against the sunken surface
where AA requires 4.5:1. Present on all 11 audited pages. Sidebar and nav
translucent-white text also failed.

*Root cause:* no automated contrast checking existed, so the token palette was
never measured.

*Fix:* added an axe-core scan; darkened `ink.muted` and `ink.subtle` to 6.60:1
and 4.51:1 worst-case. Hue and role unchanged — contrast fixes, not a redesign.

---

### BUG-003 — `npm run lint` was broken
**Category** Tooling · **Severity** MEDIUM · **Status** FIXED

`next lint` was removed in Next.js 16, so `lint` — and therefore `verify` —
failed outright. Replaced with `eslint .`.

---

### BUG-004 — Live session token staged for commit
**Category** Security · **Severity** CRITICAL · **Status** FIXED

`dash-cookies.txt`, a curl cookie jar containing a live `pps_session` token, was
caught in the first `git add -A` before the initial commit. Excluded, along with
`.shots/` and `backups/`. `.env` was already ignored correctly.

---

### BUG-005 — Unbounded diagnosis query on a hot path
**Category** Performance · **Severity** MEDIUM · **Status** FIXED

`getTopicDiagnosis` read **every answer a student had ever given**, on every
dashboard and `/me` render, with no limit — degrading linearly forever on the
low-spec devices this product targets. Bounded to 500 per source.

---

### BUG-006 — Unlimited writes on live-exam endpoints
**Category** Security / availability · **Severity** MEDIUM · **Status** FIXED

The integrity-signal recorder and the answer autosave endpoint had no rate limit.
Both are driven by the client on its own schedule, so a single sitting could
write to `IntegrityEvent` without bound. Added per-user ceilings (120/min and
240/min) — generous enough that real use never trips them.

---

### BUG-007 — CI would never run
**Category** Tooling · **Severity** HIGH · **Status** FIXED

The workflow triggered on pushes to `main`; the repository's branch is `master`.
CI existed but could not fire on any push. A green history nobody produces is
worse than no CI, because it reads as coverage. Now triggers on both.

---

### BUG-008 — Mock examinations were invisible to the adaptive loop
**Category** Adaptive learning · **Severity** HIGH · **Status** FIXED

`MockExamQuestion` had no topic, and `ExamAnswer` never reached the diagnosis. A
student could sit a full timed, teacher-authored paper and **none of it informed
what they were told to study next**, while AI-generated practice drove everything.
The most trustworthy evidence in the system was discarded and the least verified
was authoritative. Both answer sources now feed the diagnosis; unmarked short
answers are excluded because an answer awaiting a human marker is not evidence.

---

## OPEN

### BUG-009 — Backup has never successfully executed
**Category** Operations · **Severity** HIGH · **Status** OPEN (blocked)

*Current behaviour:* `npm run db:backup` exits with an install hint. `pg_dump` is
not on PATH, and `embedded-postgres` ships only `initdb`, `pg_ctl` and `postgres`
— the client tools are stripped from its Windows distribution.

*Why it matters:* an untested backup is not a backup. The restore guards are
correct (refuses without `--force`, refuses against a hosted URL) but the dump
path itself has never produced a file.

*Blocker:* installing PostgreSQL client tools is a system-level change requiring
the owner's decision.

*Mitigation applied:* CI now exercises the full backup → list → restore round trip
on a runner that has the tools, so the path is verified somewhere even while it
cannot run locally.

---

### BUG-010 — `x-forwarded-for` is trusted unconditionally
**Category** Security · **Severity** MEDIUM · **Status** OPEN

`clientAddress` reads the header with no trusted-proxy configuration, so a caller
can rotate it to evade per-IP rate limits. The per-account limit contains the
brute-force risk, which is why this is MEDIUM rather than HIGH. Fix: configure a
trusted proxy count and take the correct entry from the right-hand side.

---

### BUG-011 — Authorisation placement is inconsistent
**Category** Architecture / security · **Severity** MEDIUM · **Status** OPEN

30 of 31 API routes call `requireUser()` in the route handler. The integrity
endpoint relies on the service layer instead. **Not a hole** — `recordIntegritySignal`
does authenticate and scopes its query by `userId` — but the route reads as
unauthenticated on inspection, which is exactly how a real hole gets introduced
later by someone copying the pattern.

---

### BUG-012 — Rate limiting is per-instance
**Category** Security · **Severity** MEDIUM · **Status** OPEN (accepted)

In-process store. Correct on a single instance; on several, limits multiply by
instance count. `setRateLimitStore()` is the seam for a shared store. The
per-student AI quota is database-backed and therefore already correct.

---

### BUG-013 — Dead security scaffolding
**Category** Maintainability · **Severity** LOW · **Status** OPEN (deliberate)

`requireRole`, `validateUpload`, `generateStorageKey` and `checksumOf` are
implemented and called from nowhere; `Question` and `ContentRights` are never
read. These are documented Phase 1.5 ingestion groundwork, so they are kept
deliberately — but an uncalled auth guard invites the assumption that something
is being enforced.

---

### BUG-014 — E2E state is shared between browser projects
**Category** Testing · **Severity** LOW · **Status** OPEN (by design)

A student gets one attempt per mock examination. Desktop runs first and hands the
paper in, so the mobile project correctly **skips** one test. Deterministic only
because `workers: 1` and `fullyParallel: false`.

---

## Not bugs — verified and dismissed

- **Hydration mismatch on `<html>`/`<body>`.** Caused by browser extensions
  (ColorZilla's `cz-shortcut-listen`, `webcrx`, Fready, Ginger) mutating the
  document before React hydrates. No application code involved.
  `suppressHydrationWarning` applied to those two elements only.
- **"Please choose a stronger password."** Working as designed: a real policy
  check with the specific reason rendered under the field. The only weakness is
  the vague banner title.
- **"Students can reach protected pages by URL."** Could not reproduce. Every
  protected page 307s to login and every owned API returns 401.
