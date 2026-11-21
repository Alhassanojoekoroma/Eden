# 17 — Decisions, Assumptions and Open Questions

## Confirmed stakeholder choices
- Market: Sierra Leone; learner exam tracks NPSE, BECE, WASSCE. University-level UniNotepad later.
- Design: minimalist, original EDEN, one primary violet action accent, white/lavender neutral surfaces, restrained diagram colors.
- Experience: state-aware, graphical animated tutor; wrong and right answers receive context-aware guidance, touch interactions, English cloze/pronunciation on future roadmap; spoken answers with natural conversational quality as target, captions and fallbacks mandatory.
- Database: **Neon PostgreSQL + Prisma ORM**.
- Identity: **Continue with Google** required for MVP.
- Priority: **working student onboarding and small lesson engine Phase 1**. Schools integrations, teacher and guardian dashboards, large offline packs, advanced personalized system mainly Phase 2.

## Implementation proposals requiring project validation
Next.js PWA, Auth.js, Prisma ORM 7-compatible adapter, SVG/React widget engine, low-cost browser TTS initially, optional cloud AI/TTS provider, optional original Rive tutor character and separate file storage. Review exact package versions, deployment target and payment/cost constraints before coding.

## Open blockers (do not silently assume)
- Does a usable source repo or Gemini archive exist? Has not been audited in this package.
- Google Cloud OAuth project/client credentials and authorized URLs? Not provided.
- Actual Neon connection URLs and staging branch? Not provided.
- Who can approve question content and rights? Not designated.
- Pilot user age bands, guardian consent flow, alternative onboarding for minors without Google? Must decide before real minors are invited.
- AI provider, monthly spend cap, voice quality/voice licenses, school data-processing terms? Not confirmed.
- Final official EDEN logo, character artwork and typography? Proposed but not finalized.

See `decisions/ADR_LOG.md` for change trace.
