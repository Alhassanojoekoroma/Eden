# EDEN Phase 1 go-live checklist

- [x] Repo audited and routes load in a production build.
- [ ] Google OAuth login, callback, session, logout and second-device resume tested.
- [x] New user picks an exam track and starts a real original interactive lesson.
- [x] 40° returns a misconception and hint. The deterministic validator grades 50° as correct.
- [x] Tutor annotations use allowed scene IDs and a separate graphical pointer.
- [ ] Browser TTS fallback and captions with mute/replay; accessible text-only route.
- [x] Student progress persists after refresh and new session.
- [x] Profile and progress queries use the verified session. Another student’s direct attempt requests are denied.
- [x] Stale scene revisions, model failures and duplicate attempt events handled.
- [ ] Mobile 320px, touch, keyboard, reduced motion and basic screen reader checked.
- [x] Exam mode disables mid-attempt hints and early grading server-side.
- [ ] Rights/provenance and human review recorded for every published question.
- [ ] Device and bandwidth pilot conducted, cost caps and emergency flags set.
- [ ] Neon migration/restore, Google redirects and secure secrets checked in production.

## Latest UI acceptance additions

- [x] At 320px the learner sees one question, interactive canvas, answer controls and one primary action.
- [x] A wrong attempt shows one concise hint and a separate tutor pointer and annotation. Animation pauses for student input.
- [x] Violet is the action accent. Muted diagram colors distinguish sectors. The initial phone lesson passed an automated WCAG A/AA check.
- [x] The correct state offers compact feedback, Continue and an optional Why? explanation.

The Google provider was exercised with a signed local test issuer. Google-hosted consent and real-device sign-in still require the EDEN web client. The browser suite verifies captions, interruption, replay, mute, reduced motion, input by keyboard and emulated touch. Device speech quality and a physical TalkBack walkthrough remain open. The database recovery rehearsal used an isolated Neon branch. Educator review and pilot results must come from real participants.
