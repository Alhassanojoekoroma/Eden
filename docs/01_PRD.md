# 01 — Product Requirements Document
**EDEN** · v1 · 20 November 2026 · status: proposed product, not shipped software.

## Vision
An original, mobile-first educational product for **Sierra Leone's NPSE, BECE and WASSCE**. Students move from exam-style questions into conceptually accurate visual exercises, manipulate objects themselves, receive state-aware tutor guidance, and return to independent practice. Inspired by hands-on pedagogy, **not** by copying competitors' code, mascot, art, copy or UI pixel-for-pixel. University study through UniNotepad is future work.

## Personas and jobs
- **Learner:** select exam, subject and topic; try a question; hear/read an explanation; manipulate a diagram; practise independently; revisit weak skills.
- **Teacher/content reviewer:** prepare, proofread and publish accurate questions, explanations and marking rules; monitor anonymized/class progress when authorized.
- **Guardian:** view their child's high-level progress only with validated relationship/consent.
- **School administrator:** provision organization membership and manage assigned classes later.
- **Platform administrator:** moderate content, rights, feature flags and incidents, subject to audit.

## Main learner journey
1. Onboard with safe age-appropriate account choices; select NPSE, BECE or WASSCE; choose eligible subject.
2. Browse reviewed topics and a clear learning path; launch one exam-style question.
3. **Learn:** learner drags, taps, types or speaks; deterministic validator reports correctness and misconception signals. AI sees only relevant structured lesson state; it asks a targeted question, points/highlights/draws when permitted, then yields to the learner.
4. **Practice:** different example on same skill with limited or no scaffolding; results influence the next lesson.
5. **Exam:** timed, original or properly licensed question set; no hints, no AI, no access to tutor APIs; score/marking feedback only after submission.
6. Review mastery, areas to practise and retry opportunities.

## Must-have functional requirements
| ID | Requirement | Priority | Acceptance |
|---|---|---|---|
| F01 | Exam → subject → topic navigation | P0 | NPSE, BECE, WASSCE seeded with valid track–subject combinations |
| F02 | Responsive original lesson canvas with pointer/touch/keyboard | P0 | Angle or fraction widget works at 320 px and with keyboard |
| F03 | Structured user actions and revisioned lesson state | P0 | Each change has semantic target, event, timestamp, monotonically increasing revision |
| F04 | Deterministic answer validation and misconception codes | P0 | Answer correctness matches teacher-authored rule even if AI down |
| F05 | Tutor questions + up to three levels of hints | P0 | Hint does not reveal answer at first step; tutor yields back |
| F06 | Safe visual actions on named objects | P0 | Valid highlight, pointer, draw, ghost drag; invalid IDs rejected |
| F07 | One original animated tutor presence (SVG fallback) | P1 | Idle/listen/think/speak/guide/celebrate states; no Koji assets |
| F08 | Text captions and voice output with toggle | P1 | Mute/replay/interrupt work; no voice required to complete |
| F09 | Secure progress and mastery tracking | P0 | Learner sees own attempt history; other learners cannot |
| F10 | Timed mock examination | P1 | No tutor calls/hints during exam, enforcement backend |
| F11 | Teacher-reviewed content publish workflow | P0 | Draft cannot reach student without rights+review+publish |
| F12 | Low-data mode and graceful offline practice | P2 | Licensed predownloaded pack works offline; sync idempotently |
| F13 | Interactive English words/grammar and later science simulations | P1/P2 | Widget schema reused; content scoped per exam |
| F14 | School/guardian analytics | P2 | Permission checks before any child data shown |

## Non-functional requirements
- Usable on inexpensive Android phone; mobile-first layout; target <= 320 CSS px without horizontal overflow. Measured low-end Android performance is release gate.
- Main action accessible by tap, mouse, keyboard. ≥44px touch targets as design target, visible focus, text alternatives for diagrams and captions for audio.
- P95 local widget response target <150ms in test device; tutor network latency measured separately and visibly signaled; not a guaranteed SLA.
- Student data private by default; no open user directory, profile search, or raw microphone recording without meaningful consent and short retention.
- API usage bounded per user/school and measured. Graceful fallback to non-AI guidance.
- Educational content must be original or used with written permission. EDEN is not WAEC-endorsed by default.

## Success measures (pilot, not promises)
Run 20–30 learners with teacher oversight: baseline/practice/post-test/delayed retention, question completion, independent mastery improvement, error rate, median tutor response, costs per useful session, Android performance and low-data usage. Do not claim better results from animation alone.

## Explicit exclusions for initial vertical slice
No full syllabus coverage, scanned copyrighted papers, voice cloning, high-stakes automatic essay grading, university-level features, school Wi-Fi hub, offline generative AI, payments, social feed, global student chat, or full native Android app. These require separate milestones.
