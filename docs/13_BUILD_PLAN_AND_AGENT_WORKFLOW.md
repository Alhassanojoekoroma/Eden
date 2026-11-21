# 13 — Build Plan, Ownership and Agent Workflow

## Week-less dependency plan (sequence, not promises)
**Ticket 0 — audit:** inventory repo, Gemini handoff if uploaded, assets, executable code, dependencies, test coverage and credentials. Distinguish working functionality from screenshots/specs. Produce gap report.

**Ticket 1 — foundation:** create Next.js app only if absent, install compatible Prisma+adapter and Auth.js, Neon dev branch, CI checks, `.env.example`, migration and seed script, minimal privacy notice.

**Ticket 2 — authentication:** Google Cloud OAuth config with correct redirect, Auth.js adapter schema, callback, protected routes, sign-out, user profile creation and account linking tests. Never build a fake frontend-only Google button.

**Ticket 3 — student onboarding:** mobile landing, track/subject selection, profile, lesson catalogue, persistent student home and progress; text placeholders not allowed on live navigation.

**Ticket 4 — first lesson vertical slice:** implement schema loader, `angle_sum` reducer, scene graph, touch/tap/input accessible alternatives, deterministic math validator, attempt events, replay.

**Ticket 5 — tutor controls:** custom tutor pointer overlay, safe action registry, hint 1/2/3, pause for student, captions, browser TTS and user mute; secure tutor API adapter behind flag. AI-off fallback behavior must be complete.

**Ticket 6 — pilot hardening:** content review + source rights; accessibility and mobile testing; privacy/child safety; auth/ownership penetration checks; performance measurements; staging deployment, monitoring and feedback channel.

## Agent coordination
Codex can own `packages/lesson-core`, widgets and visual renderer; Claude can own tutor orchestration, server policy and content API; a designated human integrator owns Prisma migrations, Auth.js integration, branch merge and end-to-end verification. This is only a workflow suggestion: no connected agents are automatically assigned or running. Each PR documents goal, touched files, tests, screenshots, migration changes and rollback. Never let two agents edit the same schema file concurrently.

## Required artifacts in running repo
Architecture decision log; migrations; seed content with copyright provenance; environment template; baseline readme; API type package; fixture tests; E2E onboarding + first lesson; staging link and test results; privacy notice; incident/rollback playbook; cost/monitoring dashboard.

## Go/no-go
No launch until OAuth works with valid callbacks, one learner cannot access another's data, correct math results are deterministic, app works on tested Android and can save progress, static hints work without AI, spoken text is captioned, and all published sample questions have been human reviewed.
