# 27 November presentation release

1. P0 · Fix contextual lesson closure, completion, saved position and progression on the browser and server. Repair multi-subject enrollment, account recovery and password fields.
2. P1 · Add curriculum-based science manipulatives, question narration, microphone turn-taking, authored intervention and preference-aware rewards.
3. P2 · Integrate the EDEN identity, public interactive previews, catalog, accessibility and responsive layouts.
4. P3 · Verify the production bundle with isolated PostgreSQL and browser checks, review the diff and confirm the intended GitHub destination.

# Phase 1 implementation checklist

| Milestone | Deliverable | Acceptance check | Dependency |
| --- | --- | --- | --- |
| M0 | Audit the supplied files, contracts and tools. | Identify the executable baseline, authority of the addendum and external inputs. | Handoff |
| M1 | Add Next.js, Google OIDC with database sessions, Prisma migrations, seed and environment setup. | Generate client, validate schema, apply migration, verify protected routes and account lifecycle. | Isolated PostgreSQL; Google web client for live consent |
| M2 | Add consent, exam track, subject, experience level, topic selection and learner home. | Refresh and recover saved preferences; offer only available lessons. | M1 |
| M3 | Implement the versioned widget engine and BECE angle exercise. | Record 40° then 50°, restore drafts and verify idempotent submissions and student ownership. | M2 |
| M4 | Add validated graphical tutor plans, cancellation, replay, caption and optional speech. | See one clue, an animated pointer/arc and a pause; enforce exam and independent-mastery rules. | M3 |
| M5 | Add samples after the angle slice passes, test at 320px and desktop, write setup and staging handoff. | Unit, integration, browser, accessibility and production smoke checks with results. Human review, live Google and physical Android are separate release gates. | M4 |

The original prototype exercises are developer-preview content until a named reviewer approves the specific versions. School integrations, teacher/guardian portals, payments, large content packs and full mock-exam scheduling belong to Phase 2.

## Handoff checklist

- [x] Audit and reproducible Next.js/Prisma repository.
- [x] Schema, two migrations and idempotent seed on Neon development and staging.
- [x] Google OIDC application callback, sessions, revocation and ownership verified with an isolated issuer.
- [x] Saved consent, track, subject, first topic, experience and progress.
- [x] BECE angle lesson, graphical 40° hint, 50° retry and saved completion.
- [x] Responsive and reduced-motion checks, optional voice controls, interrupted connections and fresh-session resume.
- [x] Original NPSE fractions and English exercises plus a separate WASSCE agreement exercise.
- [x] Recover both migrations and four lesson versions from a Neon snapshot on an isolated branch.
- [x] Deploy the release to protected staging and run the complete 40° to 50° interaction over HTTPS.
- [x] Verify onboarding, two submitted answers, a hint, completion, sign-out and fresh-session progress against the staging database with temporary reviewer identities.
- [ ] Live Google web client and Google-hosted consent walkthrough.
- [ ] Independent human content review, pilot enrolment policy and a physical low-cost Android/TalkBack walkthrough.
