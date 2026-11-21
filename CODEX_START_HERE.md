# EDEN — MASTER CODEX BUILD INSTRUCTION

The 21 November 2026 owner correction governs Phase 1. Continue the existing local application with email-first access, optional Google, all three exam tracks, subject roadmaps, tutor dialogue and timed mocks. Use synthetic reviewers and the isolated development and test databases. Hosting and public release require a later owner instruction. See [the current execution checklist](docs/EDEN_EXECUTION_CHECKLIST.md).

**Use this entire document as the initial task when opening the extracted `EDEN_Developer_Handoff` folder in Codex.**

You are the lead implementation engineer for **EDEN**, a Sierra Leone-focused, mobile-first interactive examination preparation platform. Your task is **to build an actual working application from the attached specification folder**, not to generate another speculative project proposal or a large collection of nonfunctional UI pages. Work carefully, execute code, run migrations and tests when credentials are available, and produce a runnable repository with a repeatable setup process.

## 0. Required behavior before writing code

1. Inspect the actual workspace: directory tree, Git status, app code, package manager, existing lockfile, installed tools, and all relevant documentation. The handoff archive may contain **only design documents and example schemas**, not an implementation. Never claim that a listed feature is already built until you have verified it in source code and tests.
2. Read in this order: `README.md`, `AGENTS.md`, `CLAUDE.md`, `docs/01_PRD.md`, `docs/02_MVP_SCOPE_AND_ROADMAP.md`, `docs/03_SYSTEM_ARCHITECTURE.md`, `docs/04_DATABASE_AND_RLS.md`, `schemas/schema.prisma`, `docs/05_LESSON_RUNTIME_AND_WIDGETS.md`, `docs/06_AI_TUTOR_AND_VISUAL_ACTIONS.md`, `docs/07_TUTOR_BEHAVIOR_AND_VOICE.md`, `docs/08_DESIGN_SYSTEM.md`, `docs/18_MINIMAL_LESSON_UI_AND_MOTION_RULES.md` (if present), `docs/09_CONTENT_AND_EXAM_MODEL.md`, `docs/10_SECURITY_PRIVACY_AND_CHILD_SAFETY.md`, `docs/12_API_CONTRACTS.md`, `docs/13_BUILD_PLAN_AND_AGENT_WORKFLOW.md`, `docs/14_TEST_AND_ACCEPTANCE.md`, `schemas/*.json`, `examples/*.json`, `decisions/ADR_LOG.md` and `tests/acceptance-checklist.md`.
3. Create `IMPLEMENTATION_STATUS.md` summarizing **implemented / broken / documentation-only / missing / external-blocker**, and `IMPLEMENTATION_PLAN.md` with ordered milestones, acceptance checks and dependencies. Show a concise summary and **then begin implementation**. Don't stop after drafting a plan, and don't ask permission between routine steps.
4. If the supplied archive or other reference assets are missing, continue with the documented original lesson fixture and explicitly report missing inputs. Never invent that you accessed media, Gemini ZIP contents, credentials or a working service that was not present.
5. Resolve conflicts in this order: the user's explicit requirements in **this prompt** > the latest EDEN addendum > `AGENTS.md` / `README.md` > specialized docs and schemas > sample content > third-party UI references. Update outdated docs/ADRs when resolving contradictions; retain source history. Don't delete useful architecture.
6. This is a child-facing educational product. Treat privacy, accessibility, secure authentication, content provenance and deterministic grading as release requirements, not polish tasks.

## 1. Product mission and STRICT release scope

EDEN is **not** a generic chatbot, course marketplace, university platform, or cloned copy of Brilliant. EDEN combines exam-style questions with tactile visual lessons and a state-aware graphical tutor, enabling learners to understand a concept and then attempt it independently. The national examination tracks are **NPSE, BECE and WASSCE**. Launch content should begin with a **small set of original, accurately reviewed exercises**, prioritizing mathematics; the architecture must support English, Integrated Science and later Chemistry/Home Economics where appropriate to each exam track. The platform must not misrepresent limited sample content as complete national exam coverage or claim WAEC endorsement. UniNotepad integration is future work, not Release 1.

**Release 1 — implement and demonstrate end to end:**
- A small, polished, mobile-first landing page and genuinely working **Continue with Google** login/sign-out with protected sessions and user records.
- Age-appropriate onboarding: minimum appropriate consent/privacy notice, selection of NPSE/BECE/WASSCE, then only **actually available** subjects/topics; saved learner preferences. Ensure school-age users are not forced into unsafe identity collection or public profiles. Document non-Google access strategy for learners who lack Google accounts; implement a suitable alternative early if actual pilot eligibility requires it, rather than inventing accounts.
- Learner home with **Continue Learning**, real available content and saved recent progress. No empty dashboard panels, placeholder links, meaningless demo counts or fake school tools.
- **A fully working BECE mathematics angles-around-a-point interactive lesson** as the main acceptance slice. Use the supplied original example, where known angles 60° + 70° + 80° + 100° = 310°, leaving 50°. Provide a touch- and keyboard-operable answer input; a manipulable or clearly reactive diagram, answer submission, deterministic validation, structured misconception and state revision, a visual tutor hint, retry, success and persisted progress. A student's incorrect attempt of 40° must show a short guiding hint (not the answer), visually point to the full-turn/angle regions, **wait**, then accept 50° and provide optional concise explanation/alternate method.
- Reusable widget framework and semantic scene/action contracts, not a bespoke static animation hardcoded to the example. After this first slice is reliable, add small original NPSE fractions and English cloze sample lessons, and a reviewed science labeling sample if scope/time permits. Each must actually function; do not create decorative screenshots pretending to be features.
- Learning vs practice vs exam modes modeled correctly. Learn can use hints and optional worked explanation; Practice limits guidance and tracks unguided attempts; Exam must block tutoring, early correctness and hints **on the server**, not just hide the chat. Full mock-exam scheduling and school-admin tools are Phase 2 unless explicitly prioritized later.
- Actual persistence of user, profile, content version, attempts, attempt events, progress and basic mastery. Student A must never retrieve Student B's records.
- Captioned hint playback, optional browser/OS text-to-speech with pause/replay/mute and sensible fallback, and provider-agnostic optional AI interface behind a server-side feature flag. The first acceptance demo must **work without any paid AI key** by using reviewed deterministic diagnosis and preauthored hints.
- Error/empty/loading/retry states; real testing; documented local setup and pilot-ready deployment instructions.

**Release 2 — architect for, but DO NOT build now:** full teacher/guardian dashboards, school and LMS/SIS API/SSO integration, bulk class rostering, school multi-tenant reporting, broader official past-paper library (subject to rights), extensive mock-exam management, full content-authoring studio, rich offline download/sync, payments, advanced analytics, Krio voice, university/UniNotepad bridge, advanced chemistry simulations and unrestricted homework-to-widget generation.

## 2. Design is NON-NEGOTIABLE: visual-first, extremely minimal

Previous verbose EDEN previews were rejected. The user specifically likes the visual clarity in the Brilliant references, **not** their proprietary mascot, green branding, artwork or exact pixels. Implement EDEN's own restrained visual system.

**Proposed approved design direction:** approximately **60% white** `#FFFFFF`, **30% quiet pale-lavender surface** `#F5F3FA`, **10% or less of ONE action accent** `#5B3FD6` (EDEN violet). Text `#201D2C`, muted text `#666275`, borders `#E7E4ED`. Green success and red error are semantic feedback states **only**, not competing brand accents. Muted blue/teal/amber/pink may distinguish variables, angles, diagram sectors or grammar terms **inside educational canvases**, never as random decorative cards, badges or buttons. Confirm accessible contrast of each usage before shipping. Do not introduce extra gradients, noisy neon glows, decorative shadows, floating shapes or rainbow icons.

**A lesson screen should initially show ONLY:**
- Thin progress indicator and discreet exit/mute/assist controls (only when relevant).
- **One question/prompt** (as short as educational accuracy permits).
- One central interactive diagram or exercise occupying most visual attention.
- Its necessary answer tiles/slider/word choices/input.
- One primary action (`Check` → `Continue`).
- At most **one short, contextual tutor hint** when needed, not a persistent paragraph or oversized chat window.

No persistent phrases such as “BECE Mathematics”, “Let's solve this together”, “Your AI personal tutor”, “Find the missing angle” *as a second heading when the actual question already says so*, redundant motivational copy, double descriptions or long onboarding introductions on the lesson canvas. Keep necessary track and subject information in catalogue and navigation, not stacked above each exercise. Do not display all tutor transcript bubbles simultaneously by default. Use progressive disclosure (`Why?`, `Hint`, small drawer or collapsible transcript) only when context requires. Some prompts can be longer for accessibility/clarity; **do not sacrifice comprehension simply to count words**.

Microcopy examples: `Try again.`, `Look here.`, `Use the slider.`, `Good.`, `Why?`, `Check`, `Continue`. Avoid robotic repetitive affirmation. Show detailed reasoning **on request or in short steps after a genuine attempt**. The AI should be conversational when speaking, but its persistent visible copy must remain restrained.

Design the screen **at 320 CSS pixels first**, not by shrinking a desktop panel. Never force a 320px-wide chat column next to a canvas on mobile. On desktop, a small collapsible tutor panel is acceptable; on mobile use a compact hint bubble or drawer. Respect large text, keyboard navigation, 44px touch targets, visible focus, accessible color contrast, SVG descriptions, reduced-motion preferences and non-drag alternatives. Student's own cursor/focus is never hijacked by the tutor. Aim for crisp, quiet, finished UI, not an AI-generated template aesthetic.

## 3. Technology / architecture requirements

Use **Next.js App Router + React + TypeScript** for the responsive web application / installable PWA groundwork; Tailwind or an equivalent disciplined CSS system; SVG-first mathematical and language widgets, with suitable graph/geometry libraries only where needed. Use small component boundaries and shared domain types. Avoid unnecessary libraries and 3D engines.

**Database: Neon-hosted PostgreSQL + Prisma ORM** (these are complementary, not alternatives). Check the exact supported current Prisma, adapter, Neon and Auth.js versions before pinning packages. Keep `DATABASE_URL` (pooled application traffic) and `DIRECT_URL` (direct migration/CLI traffic) appropriately configured using current Prisma conventions. Do not assume old Prisma v6 guidance works unchanged in v7. Make reproducible migrations and seed scripts; test against a Neon development branch when credentials exist. Never expose database credentials to browser bundles. Do not silently switch to Supabase.

**Authentication:** authentic `Continue with Google` via Auth.js-compatible Google OAuth and Prisma adapter with current required account/session models and callback URLs; protected routes; secure cookie/session settings; valid state/nonce protection and account-linking tests. Add `AUTH_SECRET`, `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` as placeholders ONLY in `.env.example`. Never fabricate keys or replace true Google OAuth with an insecure demo button.

**Suggested domains:** `auth`, `learners`, `catalogue`, `content`, `lesson-runtime`, `validators`, `visual-actions`, `tutor`, `speech`, `progress`. Use typed APIs and server-side authorization. Existing `schemas/schema.prisma` and JSON files are **reference contracts that must be audited and made executable**, not blindly copied. Use versioned published questions/lessons and retain the version referenced by each attempt. Content questions, solutions and marking rules require provenance, rights status and human review workflow. Use original sample content for development, clearly marked as a prototype; do not imply teacher review has occurred unless it did.

## 4. The GRAPHICAL TUTOR is the main technical differentiator

Implement this end-to-end event loop:

`student action → trusted widget reducer + revision → deterministic correctness/misconception evaluator → approved hint planner (optional LLM) → validated semantic visual commands → tutor pointer/annotation + caption/TTS timeline → PAUSE for learner → next action`.

**All interactive widgets must expose:** stable scene-object IDs, accessible labels, allowed visual capabilities, current typed state, action/event stream, revision number, valid input ranges, deterministic evaluation hooks, hint anchors and an `undo/reset` strategy. Track attempts, whether hints were used, and independent success separately. Avoid sending the entire DOM, screenshot or private history to an LLM; use compact structured lesson state instead.

Define a **server-validated visual-action DSL** (as in `schemas/tutor_action.schema.json`), supporting bounded commands such as `point_to`, `highlight`, `outline`, `draw_path`, `ghost_drag`, `label`, `set_expression`, `speak` and `pause_for_student` when the particular widget permits. Do not grant the model DOM execution, browser click access, unrestricted coordinates, JavaScript execution, hidden answer-key mutation, or student-pointer control. Validate IDs/capabilities/action count/time budget/lesson mode/current revision **on the server**. Client must reject and cancel stale plans when the student interacts, navigates, interrupts, or the lesson revision changes. A rejected plan must fall back safely to a teacher-authored static hint.

Make a **separate animated tutor pointer** overlay with `pointer-events:none`. It moves between named anchor elements, draws a brief arrow/arc or pulses a relevant object, and then stops. Do not animate every object constantly. Prefer Motion/SVG/CSS for initial pointer, arrows and highlighting. An **original EDEN mascot** with a few optional states (idle, listening, thinking, guiding, celebrating) can be SVG/CSS first, Rive later if original licensed assets and runtimes are available; **do not clone Koji**. Respect reduced-motion and pause/replay settings. Voice/captions/visual cues must have relative phase markers so they feel connected, with graceful degradation if browser TTS cannot provide exact word timing.

**Tutor feedback rules:** if wrong, acknowledge briefly, target the misconception, point/highlight relevant scene object, give one question, then stop and allow retry; if right, confirm, optionally explain how or show a valid faster method, but do not force a lecture; for English, highlight subject/verb or punctuation and use cloze/word reorder/token actions; for Integrated Science, use reviewed drag-label diagrams; in Exam mode block all hint/tutor/solution routes until submitted. After repeated struggles, let the student ask for a guided worked example in Learn mode only. Do not reward guided answers as if independent mastery. AI is not the grader.

## 5. AI provider, voice, cost and fallbacks

Design an **AI-provider interface**, not hard-coded vendor dependencies. An actual live model requires a server-side API key, explicit product/provider configuration and request quotas; no API key is supplied with this handoff. Build a `static-hint` provider now and a disabled-by-default LLM adapter with JSON structured output, schema validation, approved pedagogical context, output budgets, error handling, audit metadata and rate limits. Do not misrepresent static hints as generative AI. Any child-facing generative mode must pass privacy/safety review before public enablement.

For speech, distinguish components: **speech-to-text (STT)** listens (e.g. Whisper if later chosen); **LLM** reasons; **text-to-speech (TTS)** speaks. **Whisper is not a TTS engine.** For Release 1, prioritize accurate captions, replay/mute/interrupt, and optional browser/OS `speechSynthesis` after feature detection, with text fallback. Student microphones remain off unless clearly enabled and consented. Implement TTS behind a pluggable interface, so a later premium, more natural provider can be integrated without changing the lesson engine. The product aspiration is a warm, smooth, conversational tutor, but do not claim the exact ChatGPT voice is available or copyable; benchmark voices on real low-cost Android devices. Provide notes on likely usage costs and network dependence. Offline practice must not promise offline conversational AI/TTS until tested.

## 6. Database and API correctness

Use Prisma schema models for users, OAuth account/session records, learner profile, exam tracks, subject eligibility, topic, question/version, lesson/version, attempts, ordered attempt events, progress/mastery, tutor sessions, content review and audit trails as appropriate. Add constraints, indexes, migrations and realistic sample seeds. Test relationships carefully; do not ship migration errors or a `schema.prisma` that disagrees with runtime imports. `schemas/schema.prisma` is a proposal; update it with evidence if needed. Keep published content immutable by version.

Scope every student query and mutation using the **verified session**, not a client-provided user ID. Test forbidden cross-user reads/writes, tampered mode flags, double-submit/idempotency, replay, stale tutor revision, unpublished content leaks and incomplete consent. Do not imply Neon automatically enforces RLS. If enabling PostgreSQL RLS, provide and TEST actual policies; otherwise use robust verified application-layer ownership checks and document the defense-in-depth choice. Ensure hidden exam answers never reach learner APIs before allowed review.

Build coherent `/api/v1` routes (or equivalent server actions) for catalogue, profile, published lesson content, starting/submitting attempts, student events, progress and safe tutor actions. Validate bodies with shared schemas. Use stable error codes and distinguish authentication vs authorization vs validation vs quota vs stale revision.

## 7. Visual lesson examples and education quality

**Mandatory first fixture** `examples/angles_around_point.lesson.json` (original exam-style question). Suggested user experience:
1. Login → select BECE → Mathematics → lesson. Minimal canvas shows five sectors and a small missing-angle input or slider.
2. Student submits 40°. Deterministic validator returns incorrect and `MISSING_ANGLE_SUM_ERROR`; do not show answer 50 yet.
3. Tutor briefly says/captions `A full turn is 360°. Look at these angles.`; its own pointer circles/points at the sectors, highlights the sum/arc, then pauses. Use a verified, bounded SVG path; no arbitrary cursor ownership.
4. Learner enters 50°. Validator confirms; `Continue` appears; short `Good.` and optional `Why?` offers the worked calculation. Persist attempts, timing, hint use and completion.
5. Refresh/sign back in; see authentic saved progress and ability to resume. Test on a narrow Android viewport and keyboard-only.

**Stretch fixtures:** original NPSE fraction shading/manipulation, English `She ___ to school every day` cloze with accepted teacher-defined variants and tutor pointing to subject/verb, and Integrated Science interactive labeling. Validate learning outcomes and accessible input. For actual national past papers, don't copy protected materials without rights and independent review.

## 8. Implementation order and evidence (do not stop at docs)

Execute in small reviewable steps. Each step should include commands run, test results and touched files. Keep an implementation checklist updated:

**M0 — Audit and planning:** inspect repo and docs; verify technologies; identify version mismatches; write `IMPLEMENTATION_STATUS.md` and concise plan. Update `decisions/ADR_LOG.md` where needed.

**M1 — Working foundation:** initialize/fix real Next.js app, TypeScript, styling tokens, ESLint/typecheck/test tooling, `.env.example`, Prisma schema/driver config/migrations/seed scripts, database connection and secure Google OAuth. Use real redirects; document secrets/user setup as blockers where needed. Configure Git ignores, scripts and development commands.

**M2 — Onboarding and navigation:** implement tiny landing, sign-in/out, session protection, profile creation, exam-track selection, eligible subject/topic listing, student home/resume view. No fake data, random progress or dead buttons.

**M3 — Reusable lesson engine:** typed JSON loader/parser, widget registry, revisioned reducer, accessible SVG scene, deterministic validator, `Attempt` persistence and progress. Complete the angle lesson end to end first.

**M4 — Tutor action engine and motion:** approved static hints, server-safe tutor action contracts, tutor pointer/arc/outline timeline, cancellation on new input, captions + optional browser TTS, concise on-demand `Why?`. Add optional LLM adapter but leave disabled without credentials and safety review. No fake “AI is thinking” if static logic is used.

**M5 — Quality and pilot:** E2E and unit tests; auth security and ownership checks; mobile performance/accessibility and reduced-motion; error paths and limited-network handling; staging/deployment instructions; content review requirements; cost/monitoring and rollback notes. Add an original NPSE or English functioning sample if first acceptance has passed.

**Verification commands** appropriate to the chosen package manager must actually run: install, format/lint, TypeScript checks, schema validate/generate, migration on dev DB (if credentials supplied), unit tests, integration/E2E tests, production build and local smoke test. Do not mark a step passed without results; if a secret or network blocks a test, mark it `BLOCKED` with exact instructions, and keep coding other locally testable parts. Avoid destructive database commands without confirmation. Capture screenshots of the real minimal lesson at desktop and ~320px mobile (when tooling supports it).

**Acceptance gate:** a new learner logs in via Google; chooses BECE / Mathematics; attempts 40°; receives one short caption and a pointer/highlight on the correct objects; retries 50°; gets correct feedback and a `Continue` action; progress persists after refresh; another user cannot view that attempt; the experience still gives deterministic feedback if AI is offline; no overflowing or cluttered UI on mobile. Confirm any remaining missing credentials or external test dependencies transparently.

## 9. Working style, Codex ↔ Claude collaboration and final handoff

You are **Codex**. Claude may later work on the same repository, but do **not** imply Claude is currently connected, invoked, or running. Structure collaboration so tasks can be handed off without conflicting edits: document owned components, open issues/tickets and decisions. If asked to coordinate, recommend Codex focus on UI/widgets/test harness, Claude on tutoring policies/backend audit, with **one human-owned integration and migration workflow**. No simultaneous edits to the same migrations or contracts without review.

Make reasonable implementation choices consistent with the docs instead of repeatedly stopping for permission. Stop and ask only when you genuinely require secrets, accounts, a destructive decision, legal content rights, or a necessary product choice. Never invent successful OAuth, database migration, deployment, AI provider connectivity, reviewed content, testing evidence, or active school integration. Do not silently add Phase 2 work.

At the end of each milestone report **what is truly working, what you tested, what's blocked, and the next exact task**. Maintain `README.md` with real setup/start/test commands and a list of required environment variables. Maintain `IMPLEMENTATION_STATUS.md` with evidence. Write clear reusable code and make the site feel sparse, confident and carefully made—not like an AI-generated dashboard.

**BEGIN NOW:** inventory this workspace, review the handoff files and any existing code, create the audit/plan, and immediately implement Milestone 1. Continue sequentially through the MVP wherever the environment permits, without waiting for me to repeat the task. Do not replace the request with another giant ZIP of documentation.
