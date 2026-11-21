# 03 — System Architecture (Phase 1 with Phase 2 boundaries)

Modular monolith first, not an unnecessary fleet of microservices. This is a **proposed** system: verify repository before applying.

```mermaid
flowchart LR
  S[Student mobile browser / PWA] --> W[Next.js React UI]
  W --> L[Local widget store + deterministic validator]
  L --> V[Safe visual renderer + caption/voice player]
  W --> API[Authenticated Next.js Node API]
  API --> AUTH[Auth.js Google OAuth + sessions]
  API --> PR[Prisma ORM + adapter]
  PR --> N[(Neon PostgreSQL)]
  API --> T[Tutor orchestrator and policy gate]
  T --> AI[Optional LLM / optional cloud speech provider]
  API --> FILES[Private object store: provider TBD]
  REVIEW[Reviewer content workflow] --> API
  SCHOOL[Phase 2 school connectors] -.-> API
```

## Components and responsibilities
- **Next.js:** landing, Google sign-in callback, protected student routes, display of published content, user settings; no DB/AI keys in browser.
- **Auth.js:** OAuth and session lifecycle; credentials and redirect URIs stored in environment, checked across dev/staging/prod. Validate callback domains. Alternative secure account path scoped separately for students without eligible Google accounts.
- **Neon + Prisma:** persisted profile, enrollment track, subject, immutable content versions, attempts, progress and tutors' minimal metadata. CLI/migrations use direct connection. Runtime uses pooled connection. Prisma handles typed querying; **Neon is not Supabase and does not automatically provide Supabase-style RLS**. Use server authorization and optionally PostgreSQL RLS only after explicit setup/tests.
- **Widget runtime:** isomorphic TypeScript schemas/reducers, local input handlers, scene registry, deterministic validators. Must play independently of internet or AI once lesson loaded.
- **Tutor orchestrator:** receives minimal lesson state and misconception codes, chooses teacher-authored hint or bounded model response, validates command batch against registered scene IDs and current mode, rate and cost policies.
- **Visualizer:** separate noninteractive tutor pointer overlay, highlights, arcs, captions and playback timeline. Student retains control and always has stop/replay.
- **Voice adapter:** speech output uses supported device/browser voices initially. Premium TTS and STT require provider integration with server-side tokens and consent. Keep all voice output paired with text.
- **Content library:** original or rights-cleared exercises with approval metadata and versioned solution keys. Never use competitor screenshot images in shipped course material.

## Request and action sequence
1. User signs in; server loads only their profile and published lesson.
2. Student edits interactive object → local reducer updates revision → validator evaluates.
3. Student requests a hint (or system offers after a wrong attempt in Learn) → server checks session, lesson mode and quota.
4. Server constructs minimal TutorObservation with scene IDs, validator result and hint level; not raw DOM, screen or unrestricted PII.
5. Model/static policy creates plan; schema validator and policy gate reject bad IDs, stale revisions, overlong actions or answer leaks.
6. Client rechecks revision and sequentially renders animated pointer/arc, caption and optional voice; user can interrupt.
7. Student retries; attempt/events saved via idempotent authenticated request; dashboard derives progress.

## Trust boundaries
Browser is untrusted. Authenticate and authorize all reads/writes server-side. Tutor model is also untrusted: cannot execute code or determine final correctness. Content authors do not get unrestricted student-record access. Phase 2 school integration must scope every record by school membership and user permission, with audited connectors and explicit consent.

## Deployment and environments
Staging and production Neon branches/databases + separate Google OAuth client configurations. Deploy Node-targeted Next.js runtime with locked Prisma version/adapter. Keep Prisma migrations in version control and run via CI release step with direct DB URL. Add log redaction, metrics, request tracing, AI spend quota, error budget and documented rollback. API should return static hint when external AI/TTS is down.

## Phase 2 extension seam
Introduce school/teacher/guardian scopes without reauthoring lesson and attempt IDs. Prefer a standard connector interface (`rosterSync`, `provisionLearner`, `validateSSOAssertion`, `exportProgress`) with per-integration secrets, scopes, webhook signatures and audit; do not build custom integrations without a real school partner specification.
