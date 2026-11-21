# 06 — State-Aware AI Tutor and Safe Visual Command Engine
The tutor **does not watch the screen like a human** as the primary method. It receives structured widget state. Optional screenshots/multimodal inspection require separate consent, threat model and explicit product decision. The AI is an **instruction planner**, not a cursor-control robot.

## Inputs, strict boundaries
Input: course/lesson IDs and immutable version, exam mode, question and rubric summary, allowed `sceneObjectIds`, latest learner action, deterministic evaluation and misconception code, limited conversation summary, tutor hint level, accessibility/voice preferences. Never include hidden exam answer keys in unrestricted model contexts; service controls leaks.

## Structured output contract
See `schemas/tutor_action.schema.json` and `examples/tutor_response.json`.
Commands include: `point_to`, `highlight`, `outline`, `draw_path`, `ghost_drag`, `label`, `speak`, `pause_for_student`, `set_expression`. Model output MUST be schema parsed, validated against current lesson and mode, capped per turn, and mapped to trusted renderer. All visual commands target semantic scene IDs; renderer maps IDs to actual element bounds and scales correctly. `draw_path` uses bounded normalized points on a whitelisted canvas target—not arbitrary DOM access.

## Server authorization pipeline
1. Authenticate user, verify mode/active lesson/version and rate quota.
2. Check moderation and permitted student interaction.
3. Build compact tutor prompt grounded in approved lesson + deterministic diagnosis.
4. Request bounded JSON action plan from model; no unconstrained code or unrestricted tool calls.
5. Validate syntax, action count, time cap, reference IDs, allowed action per object, no answer leak, no unauthorized `speak` in exam mode.
6. Stamp `expectedRevision` + `actionBatchId`; return accepted plan only, log rejection reasons safely.
7. Client rechecks revision, runs action timeline, captions and voice; cancellation token invalidated on student action/new step.
8. Record learner response; mark guide interventions separately from mastery evidence.

## Tutor behavior policy
- Wrong answer: acknowledge effort neutrally; identify misconception with reviewable explanation; offer smallest clue; use pointer/highlight; **pause**; student retries. Escalate to partial demonstration only when student asks or repeated stuck state; do not auto-solve.
- Right answer: confirm with deterministic evidence, optionally ask “How did you work it out?”; show an alternate method if genuinely useful and valid; do not imply student's correct method was bad.
- Partial answer: preserve correct steps, point to next unresolved part.
- Frustrated learner: shorten tasks, suggest simpler prerequisite and offer exit; no guilt or fake emotional diagnosis.
- Uncertain tutor: state uncertainty, do not fabricate exam marking rules, offer reviewed lesson text.
- Language: accessible plain English initially; Krio only as a tested optional later feature; formal exam terms retained accurately.
- Exam: `TUTOR_DISABLED` from **server**; no hints, visual guidance, voice or leaked evaluation until exam submission.

## Example command chain
```json
{
  "actionBatchId":"demo-angles-hint1",
  "expectedRevision":2,
  "actions":[
    {"type":"speak","text":"These angles meet at one point. How many degrees make a full turn?"},
    {"type":"point_to","targetId":"full-turn-arc","durationMs":700},
    {"type":"highlight","targetId":"full-turn-arc","durationMs":1400},
    {"type":"pause_for_student"}
  ]
}
```
A generated plan with an unknown `targetId`, out-of-range duration, impossible pointer target, unapproved action, or incorrect lesson revision must **fail closed**. Accessible fallback text should still be given.

## Visual action rendering
Use overlay pointer with separate `pointer-events: none`; student pointer remains untouched. High-level actions are scheduled in a timeline and can be paused/cancelled or replayed. For line drawing, the system renders validated paths in a bounded lesson SVG viewport. When audio is on, align phase markers/captions rather than relying on word-perfect TTS timestamps that browsers may not supply. Keep motion modest; respect reduced-motion settings.

## AI evaluation
Golden test cases check correctness, hints at each stage, no answer disclosure at hint 1, action validity, tool refusal on stale revision, right-answer follow-up, safety for children, irrelevant/hostile input, Krio/English uncertainty, transcript minimality and low network response. Human teacher review required for pedagogy. See `docs/14_TEST_AND_ACCEPTANCE.md`.
