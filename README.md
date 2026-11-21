# EDEN Learning

EDEN is a mobile-first Next.js application for original Sierra Leone exam-style exercises. Learners select a track and topic, answer questions, follow a captioned graphical hint and return to saved work. The versioned content, Google account links, database sessions and progress are stored in PostgreSQL through Prisma. See [implementation evidence](IMPLEMENTATION_STATUS.md) for the checks completed in this checkout and the remaining pilot gates.

## Run the application

Use Node 24 LTS and npm. From this directory run the following commands.

```sh
npm ci
npm run db:generate
npm run db:validate
npm run db:migrate
npm run db:seed
npm run dev
```

Before migrating, copy `.env.example` to `.env.local` and configure a dedicated Neon development branch. The development checkout prepared for this build already has its database and session secret in the ignored local file. Prisma CLI reads the direct URL. The Node application uses the pooled URL. The versioned seed can be run repeatedly. [Prisma 7 setup](https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7) · [Neon connections](https://neon.com/docs/guides/prisma)

| Server variable | Purpose |
| --- | --- |
| DATABASE_URL | Pooled Neon PostgreSQL URL with TLS. |
| DIRECT_URL | Direct URL for the same branch for Prisma migrations. |
| AUTH_SECRET | Random signing secret. A suitable value can be generated locally with Node crypto.randomBytes(48). |
| AUTH_URL | Fixed application origin, initially http://localhost:3000. |
| AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET | Credentials for a Google Cloud web application. Register the precise callback path /api/auth/callback/google for each environment. |
| EDEN_PREVIEW_CONTENT | Set to true on a development or restricted reviewer environment to enable original exercises awaiting human approval, including the unsaved angle sample at /sample. Defaults to false. |
| EDEN_TUTOR_PROVIDER | Defaults to static. The optional structured setting requires TUTOR_ENDPOINT, TUTOR_MODEL and TUTOR_API_KEY, an approved version and a prior safety review. |

Open [EDEN locally](http://localhost:3000). Google OAuth uses the registered redirect [localhost callback](http://localhost:3000/api/auth/callback/google). Returning users sign in with their original Google account. The browser/OS provides optional speech. Muting speech leaves the full caption available. [Google provider setup](https://authjs.dev/getting-started/providers/google) · [Auth.js Prisma adapter](https://authjs.dev/getting-started/adapters/prisma)

## Verify the release

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

Run `npm run db:local` in a separate terminal. It starts an isolated PostgreSQL cluster bound to loopback and creates ignored test configuration under `.local`. In the main terminal run the following commands.

```sh
npm run test:setup
npm run test:db
npm run test:e2e
```

The browser suite starts the production build on port 3215. It runs the Google provider and the real Auth.js callback against a signed local OpenID Connect fixture. Only the isolated test process loads this fixture. Use an installed Chrome on Windows or install Chromium with `npx playwright install chromium`. The suite captures the real lesson states in `tests/evidence`. A Google-hosted consent walkthrough needs the real EDEN web client.

## Content, access and deployment

Reviewers can open the [protected staging lesson](https://eden-learning-preview-alhassanojoekoromas-projects.vercel.app/sample) with their Vercel team account. The [local sample lesson](http://localhost:3000/sample) works immediately with this checkout’s development configuration. The sample is unsaved. An EDEN account is required for saved progress.

- The executable schema is `prisma/schema.prisma`. The original proposal lives in `schemas/`. The public version includes the widget and diagram. The rubric, misconception diagnosis and explanations stay on the server until the learning mode permits disclosure.
- Each account query checks the verified session. Each attempt records its immutable version, input, revision and event key. Database row locking keeps replay and concurrent submissions from granting duplicate completion credit. PostgreSQL access is restricted to the server. Application ownership checks implement learner isolation.
- The initial preview catalogue is available to developers and reviewers. An authorised operator records a real educator's review with `npm run content:review -- --version VERSION_ID --reviewer REVIEWER --decision publish --note REVIEW_RECORD`. Use `withdraw` to retire a version. Review the content, rights, curriculum fit and accessible alternative before publishing. The seed never creates a review.
- A learner lacking an eligible Google account can use the unsaved reviewer sample. A school-assisted or guardian-approved invitation is a separate enrolment decision before a pilot involving those learners. Account preferences support consent withdrawal and invalidate existing sessions.
- See [staging and operations](docs/PHASE1_OPERATIONS.md), [implementation checklist](IMPLEMENTATION_PLAN.md) and [original master instructions](CODEX_START_HERE.md).

<details>
<summary>Original handoff README, before implementation</summary>

# EDEN — Developer Handoff v1.2 (Codex-ready)
**Status:** implementation blueprint; NOT an existing product or tested application. **Updated:** 21 November 2026.

EDEN is an original mobile-first learning and examination preparation platform for learners in Sierra Leone, starting with NPSE, BECE and WASSCE pathways. It combines short interactive educational widgets with a **state-aware graphical tutor**. The widget must operate independently of external AI: learner input → deterministic evaluation → optional tutor diagnosis → validated highlight/pointer/drawing commands → accessible caption/voice → learner retry.

## Latest stakeholder decisions — authoritative
- **Database:** Neon-hosted PostgreSQL, managed with **Prisma ORM**; not Supabase. Prisma migrations are the canonical schema-change mechanism.
- **Authentication:** **Continue with Google** in the MVP via standards-based OAuth (proposed Auth.js with Prisma adapter); offer an accessible non-Google enrolment route for learners without eligible Google accounts in a later hardening milestone or earlier if pilot demographics require it.
- **Release 1:** Actual, working onboarding: sign-in, exam-track/subject choice, learner profile, a small set of original interactive lessons, basic graphical tutor, saved progress, and pilot-ready deployment. **No empty placeholder dashboard.**
- **Release 2:** school organisations and LMS/SIS integrations (OIDC/SAML, API, CSV roster where appropriate), teacher dashboards, guardian accounts, content authoring, broader syllabus and lessons, advanced analytics and richer offline download/sync. Multitenancy must be designed, but *not fully built*, in Release 1.
- **Experience:** calm white backgrounds `#FFFFFF`, lavender-gray `#F5F3FA`, one action violet `#5B3FD6`; educational colors only where they explain a diagram. Speech should be warm and conversational; no claim that a particular ChatGPT product voice can be copied or embedded.
- **IP/content:** Original mascot, graphics, widgets and question content. Competitor videos are UX references only. Official examination paper reproductions require proper permissions.

## Agent read order
1. `AGENTS.md` and `CLAUDE.md`.
2. `docs/01_PRD.md` and `docs/02_MVP_SCOPE_AND_ROADMAP.md`.
3. `docs/03_SYSTEM_ARCHITECTURE.md`, `docs/04_DATABASE_AND_RLS.md` (historical filename; database is **Neon + Prisma**, not Supabase), and `schemas/schema.prisma`.
4. `docs/05_LESSON_RUNTIME_AND_WIDGETS.md`, `docs/06_AI_TUTOR_AND_VISUAL_ACTIONS.md`, `docs/07_TUTOR_BEHAVIOR_AND_VOICE.md`.
5. `docs/08_DESIGN_SYSTEM.md` through `docs/17_DECISIONS_AND_ASSUMPTIONS.md`.
6. `schemas/*.json`, `examples/*.json`, `tests/*`.

## Must-build first vertical slice
An original BECE-style **angles-around-a-point** problem: learner supplies missing angle; validator computes 50° from given 60°, 70°, 80°, 100°; an incorrect response offers a pointer-led, spoken/captioned *hint* without revealing answer immediately; user retries; progress is stored to their account. Direct manipulation and non-drag keyboard/tap alternatives. AI can be switched off with a deterministic hint fallback.

## Suggested implementation (not generated app code)
- Next.js + React + TypeScript + Tailwind, deployed as responsive web/PWA, Node runtime for Prisma.
- Prisma ORM 7-compatible driver adapter with Neon pooled app connection and direct CLI/migration URL. **Pin and verify package versions before implementation.**
- Auth.js with Google OAuth and Prisma adapter; do not implement a custom password system unnecessarily.
- SVG-first widgets, local reducers, state contracts and exact math validation; trusted visual overlay and Motion/CSS; optional original Rive mascot.
- Server-only, provider-agnostic AI adapter, bounded structured responses, capped costs; browser TTS fallback and optional enhanced cloud TTS/ STT later.
- Optional private object storage provider to be selected; **Neon is a database, not file storage**.

## Folder map
- `docs/`: PRD, roadmap, architecture, voice, design, security, API, operations and references.
- `schemas/schema.prisma`: reference Prisma model; `schemas/prisma.config.example.ts`: migrations template; `schemas/*.json`: lesson/action contracts.
- `examples/`: one original lesson and a tutor action response.
- `tests/`: acceptance criteria and misuse tests.
- `decisions/`: choices and assumptions.
- `references/`: sources and inspiration boundaries.

## Start for Codex / Claude
1. **Audit any existing code or Gemini ZIP first.** Do not assume features exist because mentioned in docs.
2. Read `docs/13_BUILD_PLAN_AND_AGENT_WORKFLOW.md` and create sequential issues/milestones.
3. Confirm DB credentials, Google OAuth redirect URIs, chosen content/voice/AI providers, and staging deployment before real student data.
4. Build the first vertical slice **end-to-end**, not 20 decorative pages.
5. Run test checklist and collect a real-device Android walkthrough.

**No repository, deployment, verified WAEC source rights, working database credentials or proprietary Brilliant code is included.** Reference assets uploaded in conversation may not be present in this ZIP. The specifications are proposed, not proof of implementation.

</details>
