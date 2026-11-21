# 07 — Tutor Pedagogy, Action Timing and Voice

## Tutor goal
Teach interactively, not simply chat or give a result. The tutor reacts to **structured widget state**. Primary cycle: observe learner action → evaluate via domain rules → choose level of assistance → ask a guiding question → point/highlight/ghost-demonstrate one element → pause and return control → retest. Captions are required; voice is optional.

## Behavioral state machine
`idle → observe → diagnose → plan → validate → animate_and_caption → pause_for_student → observe`. Any new student action, navigation, user interruption, mode change or stale revision cancels playback and resets to observe. On positive answer, verify correctness, optionally ask method, offer better strategy without insulting learner, then continue. On wrong answer, avoid revealing complete solution at first hint. On repeated difficulty, offer worked example only after explicit learner request in Learn.

## Micro-interaction examples
**Angle incorrect:** learner enters 40°, validator emits `MISSING_ANGLE_SUM_ERROR`; tutor says 'All the angles around this point make one full turn. What is the total number of degrees in a full turn?', `point_to(full-turn-arc)`, `highlight(full-turn-arc)`, `pause_for_student`. On retry 50°, confirm and explain total 310° known angles and 360° - 310° = 50°.

**English cloze:** prompt 'She ___ to school every day.' learner selects 'go'; tutor underlines 'She' and 'every day', asks which verb form matches the subject in the simple present, waits for learner to change to 'goes'. Semantic token IDs, not DOM selectors.

**Science diagram:** learner labels a component incorrectly; tutor highlights two nearby labeled structures and asks to compare functions before letting learner reassign. Reviewer-approved labels; no unsafe real-world experiment directions.

## Voice architecture decision
- **Phase 1:** dependable captions and pause/replay first; browser/OS speech synthesis when available, with capability detection and user control. Quality/availability varies by platform, and offline voices cannot be assumed.
- **Premium future:** server-side provider-agnostic TTS for warm, conversational naturalness; a particular ChatGPT product voice is **not** assumed to be accessible via API or clonable. Do not store cloud TTS keys in browser.
- **Listening / STT:** Whisper is speech-to-text (input), **not** text-to-speech. Optional push-to-talk is separate from TTS; clear consent, child-safe handling, network requirements and text alternative. Automatic pronunciation scores are formative, never proof of accent competence.
- **Optional offline speech:** evaluate on-device engine and licensing/CPU/RAM/storage on representative low-end Android devices before product commitment; not launch dependency.

## Timing and accessibility
Actions are semantic and scheduled with relative segments: spoken/caption text plus `point_to`, `highlight`, `draw_path` and `pause_for_student`. Do not claim perfect phoneme timestamps from browser TTS. Show captions before/with animation; use cue markers when possible. Keep the student's actual pointer untouched and visual overlay `pointer-events:none`. Implement reduced-motion state by replacing movement with a still outline and accessible description. Provide stop/skip and mute.

## Safety and quality evaluation
A tutor may not reveal formal exam answers during exam attempt or pretend to be a real teacher. Correctness from validator and approved rubric; voice responses must not invent citations or marking schemes. Measure student ability to retry independently, rather than session duration or AI chat volume. Every dynamic answer has a static fallback and safe output length/time caps.
