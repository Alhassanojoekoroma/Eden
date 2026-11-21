# CLAUDE.md — EDEN coding handoff
Read `README.md`, `AGENTS.md`, `docs/01_PRD.md`, `docs/02_MVP_SCOPE_AND_ROADMAP.md`, `docs/03_SYSTEM_ARCHITECTURE.md`, and `docs/13_BUILD_PLAN_AND_AGENT_WORKFLOW.md` before coding. Follow AGENTS.md for shared rules.

Current decisions: release 1 focuses on **student onboarding** and a real interactive tutor vertical slice; release 2 owns schools/teacher/guardian integrations. **Neon PostgreSQL + Prisma ORM**, not Supabase. Auth.js with **Continue with Google**. Original content/visuals only. Build typed scene-aware tutor commands, deterministic grading and synced caption/voice. Do not claim an uploaded reference video proves any implementation detail.

Before coding: inspect actual repo, write gaps and implementation plan, ensure database schema matches Auth.js adapter, then implement in small tested PRs. Ensure pilot usable on low-cost Android. Do not use any live student data before consent/security audit. Maintain `decisions/ADR_LOG.md` and definition-of-done evidence.
