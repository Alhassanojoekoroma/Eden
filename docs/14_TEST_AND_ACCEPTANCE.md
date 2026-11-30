# 14 — Acceptance, Test Matrix and Pilot Evaluation

## Automated/unit
- Angular example computes total known 310°, missing `360 - 310 = 50` and rejects 40; accepts correct answer with no model call.
- Reducer updates revision; duplicate event id has no duplicate grading; stale `expectedRevision` cancels queued visual commands.
- Lesson schema rejects unknown widget type, missing scene object, invalid hint target, impossible value and unauthorized `draw_path` coordinates.
- Wrong answer at hint 1 cannot disclose final number; correct answer may explain alternate valid method; Exam never provides hint or mid-attempt correctness.
- Tutor plan rejects nonexistent `targetId`, arbitrary JavaScript, oversized duration/action count, unsupported tool, prompt-injection attempt and wrong user.
- Two distinct users cannot read/update each other's attempts, tutor transcripts, profiles or progress. Every privileged route checks roles and ownership.

## Integration and E2E
- New Google sign-in → consent if needed → choose BECE → choose Mathematics → open angles lesson → submit 40 → see caption/pointer hint → retry 50 → saved success → refresh and confirm persistence → logout → protected page redirects.
- OAuth denied/cancelled, expired session, user revokes consent, provider unavailable, repeated callback and duplicate email account linking all handled cleanly.
- AI provider timeout: static hint appears; TTS fails: readable text remains; disabled voice: no audio played; bad connection: retry without duplicate submission.
- Android 320px width, medium Android device, Chrome low-end emulation, keyboard-only, screen reader, reduced-motion, portrait/landscape, input at 200% zoom.
- All content published is rights-cleared and teacher-reviewed; completion tracking not inflated by guided hints.

## Pilot
Invite a small consenting student cohort (e.g. 20–30 if practical). Baseline and retest with isomorphic questions: measure independent accuracy gains, completion, time-to-first-lesson, meaningful retries, latency, cost per completed lesson, confusion points and privacy support requests. Conduct teacher review, not just click-through analytics. No blanket effectiveness claim until evidence exists.

See `tests/acceptance-checklist.md` and fixture examples.
