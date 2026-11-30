# 02 — MVP Scope and Roadmap

## Release objective
Put a **real, functional EDEN student experience** in the hands of a controlled pilot group, not a site full of mock data. The first release must let a learner discover the product, sign up, select exam track, try original lessons, receive safe visual feedback, and return to persisted progress. All features below are *requirements*, not claims of implementation.

## Phase 1 — Required for launch
| P0 capability | Acceptance criterion |
|---|---|
| Landing + brand | Mobile responsive value proposition, privacy/about, clear start action. |
| Continue with Google | OAuth callback creates/links account securely; verified session; sign-out; errors and retry; no duplicate accounts. |
| Onboarding | Select NPSE/BECE/WASSCE, subject and experience level; minimal optional profile; privacy/guardian handling where relevant. |
| Student home | Continue last lesson, see available original sample lessons, progress summary. No nonfunctional placeholder nav. |
| Track/topic catalogue | Actual seeded track/subject/topic mappings; one primary subject can ship first with others clearly labeled upcoming, not claimed complete. |
| Interactive lesson vertical slice | BECE angle problem with touch and keyboard input, local validation, pointer and annotation overlay, revised hint and student retry. |
| Tutor fallback | Human-authored hints always work; optional server-controlled AI JSON actions only after they pass gates. |
| Voice | Captions first; browser TTS if supported; mute/replay/interrupt controls; richer voice can be feature-flagged. |
| Persistence | Neon + Prisma immutable attempt events, completion and progress, access only for owner. |
| Content review | Seeded original, reviewed and versioned lessons with accurate solutions. |
| Pilot readiness | Staging/production envs, monitoring, error handling, safety/privacy terms, regression tests, mobile device tests. |

## Deliberate Phase 1 simplifications
- **Content coverage:** Start with a high-quality *small* set of math/English examples; do not promise complete NPSE/BECE/WASSCE syllabuses. Student chooses a track, sees only published content currently supported for it.
- **AI:** deterministic diagnosis and scripted hint baseline before dynamic model. One optional cloud provider via adapter and cost caps; no unbounded realtime talk by default.
- **Voice:** conversational voice experience is a quality target. Browser TTS is a pragmatic fallback, not a promise to replicate ChatGPT's exact voice or intonation.
- **Schools:** entity model can anticipate future organisations but school admin/SSO/rosters do not block first student pilot.
- **Offline:** resilient UI and small cached static assets; downloadable content packs and sync conflict resolution wait for Phase 2.

## Phase 2 — After learner pilot evidence
School registration and multi-school administration; teacher dashboards and assignments; guardians; school SIS/LMS interoperability including APIs, OIDC/SAML or secure import; teacher/reviewer content studio; broader official-rights-cleared exam library; richer English pronunciation; science simulations; advanced mastery engine and recommendations; offline lesson packs plus conflict resolution; subscription/payments (subject to business review); accessibility/localization enhancements; Krio speech only after evaluation; dedicated native app if justified.

## Build milestones, order matters
1. **Foundation:** repo audit, decisions, architecture baseline, environment validation, Prisma schema, Neon dev DB, Google OAuth, protected route tests.
2. **Onboarding:** landing, sign-in/out, profile, exam track choice, lesson catalogue, dashboard, design tokens, mobile quality.
3. **Interactive core:** widget runtime, validator, first original lesson, event persistence, correct/incorrect/partial feedback, hint progression.
4. **Tutor + voice:** structured command action executor, animated pointer/annotations, caption-sync, optional browser TTS, model adapter behind flag.
5. **Pilot hardening:** tests, low-end Android performance and accessibility, content teacher approval, feedback collection, metrics, consent and abuse checks.

## Exit criteria for Phase 1
A fresh learner can sign up on Android, finish first lesson, close and reopen the browser and see progress; correct answers remain correct even if AI is down; no unauthorized account data exposure; no misleading 'fully offline' claim; reviewer can approve seeded content; user can disable voice; tutor actions cannot operate outside the lesson scene.
