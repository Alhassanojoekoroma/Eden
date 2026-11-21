# EDEN Phase 1 go-live checklist

- [ ] No pretend implementation: repo audited and routes actually load.
- [ ] Google OAuth login, callback, session, logout and second-device resume tested.
- [ ] New user picks an exam track and starts a real original interactive lesson.
- [ ] 40° returns misconception + hint; 50° grades correct with deterministic validator.
- [ ] Tutor points/annotates only allowed scene IDs, never controls actual cursor.
- [ ] Browser TTS fallback and captions with mute/replay; accessible text-only route.
- [ ] Student progress persists after refresh and new session.
- [ ] Another student's profile and attempts are denied, including direct API access.
- [ ] Stale scene revisions, model failures and duplicate attempt events handled.
- [ ] Mobile 320px, touch, keyboard, reduced motion and basic screen reader checked.
- [ ] Exam mode disables mid-attempt hints and answer leaks server-side.
- [ ] Rights/provenance and human review recorded for every published question.
- [ ] Device and bandwidth pilot conducted, cost caps and emergency flags set.
- [ ] Neon migration/restore, Google redirects and secure secrets checked in production.

## Latest UI acceptance additions
- [ ] At 320px: one visible question, interactive canvas, answer controls, one primary CTA; no redundant headings or overlong tutor messages.
- [ ] After wrong attempt: one concise hint and a separate tutor pointer/annotation; animation pauses for student input.
- [ ] Violet is the only UI action accent; muted diagram colors do not compete with the CTA; accessible contrast verified.
- [ ] Correct state: compact acknowledgement, Continue, optional Why?; no automatic long lecture.
