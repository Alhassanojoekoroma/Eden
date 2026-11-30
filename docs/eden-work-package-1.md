# EDEN work package 1

Local implementation and verification, 28 November 2026. This report covers the student flow and feedback package in the mandatory corrections to the reviewed specification.

## Repository and curriculum

The handoff already had the learner onboarding and subject manager, subject roadmaps, three exam tracks, fourteen widget types, authored hint sequences, a versioned grading engine, an offline event queue, and server-side attempt ownership and revision checks. The existing design tokens, typography, artwork, mascot and keyboard/touch controls were reused. The structured text and speech integrations already had opt-in paths. Routine grading and the new starting check use local rules.

A read-only query of the local PostgreSQL catalogue and inspection of the content mappings gave the following result.

| Exam | Configured subjects | Guided lessons |
| --- | --- | ---: |
| NPSE | English, General Paper, Mathematics, Quantitative Reasoning, Science, Verbal Reasoning | 38 |
| BECE | English, Mathematics, Science | 19 |
| WASSCE | Chemistry, English, Mathematics, Science | 21 |

Home Economics is present under NPSE General Paper. The importer maps Integrated Science to the existing Science subject. NPSE Science also has standalone activities, including *Parts of a plant*. These are EDEN catalogue entries. Official syllabus approval and WASSCE stream-specific eligibility remain unverified.

## What changed

| Problem observed | Student experience after the change |
| --- | --- |
| A learner could already select several subjects, but could not explicitly choose the starting subject. An older preferences request could silently remove extra enrolments. | Learners choose a starting subject separately, keep their draft selections through refresh, and can add or remove subjects later. An explicitly submitted list updates enrolments for that exam. Older requests that supply only a primary subject preserve the additional enrolments. Completed work survives removal and re-enrolment. |
| There was no voluntary starting question per subject. | Each enrolled subject offers one question when the learner opens it. It uses the first guided lesson’s existing first question, or a standalone activity when the subject has no guided course. Learners can skip it, resume it, and continue to the highlighted activity. A check opened only from the subject roadmap earns no XP or mastery. If the same practice question is already open in the bank, EDEN reuses that attempt and counts ordinary practice once. |
| Reopening a multi-step attempt through the start endpoint could omit its step index. After completion, Home could favour the initial subject or an older unfinished lesson. | The start endpoint restores the saved event and step. Continue advances inside the same lesson. Completing a guided lesson returns to the exam and subject where it was taken and selects the next available skill. Home resumes the latest eligible guided lesson or starting check, including after sign-in in a fresh browser. |
| Some incorrect answers received an unproven diagnosis. Successful answers had generic praise. | Feedback uses the submitted widget state and the explanation attached to that version. An angle of 40° in the sample produces a visible total of 350°. An equivalent fraction such as 6/8, submitted for a lowest-terms question, gets a common-factor prompt. Where the submission gives insufficient evidence, EDEN acknowledges that and offers a strategy. A correct sample angle shows why 360° − 310° equals 50°. |
| The former worked-answer path could expose the current solution while a learner was still trying, including when an old event was retried. | Routine marking and automatic feedback use local rules and device narration. During an unresolved problem, **Why?** gives a hint. The optional angle and fraction examples use different values. Other widgets use their authored hints. On a successful check, the learner sees the pinned explanation and can reopen it. Numeric equivalents, choice identifiers or labels, and old stored cue text are checked before presenting unresolved hints. Submitted exams retain their review flow. |

## Verification

| Executed check | Final result |
| --- | --- |
| `npm test` | 29 unit tests passed. |
| `npm run test:db` | 13 PostgreSQL integration tests passed. All 13 configured exam and subject combinations opened their optional check on demand. |
| `npm run test:e2e` | 45 Chrome browser tests passed in 4.6 minutes. |
| Additional 360 px Chrome walkthrough on the final build | Passed. A wrong answer survived refresh, a correct retry showed the explanation, and Continue reached sample completion. The browser recorded zero page errors and zero external requests. |
| `npm run lint`, `npm run typecheck`, `npm run db:validate`, `npm run build` | All passed. The production build ran locally. |
| `git diff --check` | Passed. |

In 20 automated desktop and phone checks, feedback appeared in a median of 27.7 ms and a 95th percentile of 30.5 ms. A separate check showed feedback in 23.4 ms while the save response was delayed by three seconds. These measurements describe this local Chrome run.

The 360 px screenshots show the submitted value, feedback and next available action. [Incorrect angle](../tests/evidence/work-package-1/angle-incorrect-360.png) · [Correct angle and explanation](../tests/evidence/work-package-1/angle-correct-360.png)

The browser runs exercised exam choice, selecting all and deselecting subjects, choosing a primary subject, removal and re-enrolment, cross-session sign-in, browser Back, refresh, incorrect answers, **Why?**, retries, final-step continuation, an offline reload, reconnection and double-clicking Check. The offline test also read the database after synchronisation and found exactly one completion. Layout checks included widths from 320 to 1280 CSS pixels, enlarged text and emulated touch. The database sweep checked 78 guided lessons, 15 mixed practice sets and all 395 question-bank identifiers against their pinned versions.

The earlier handoff browser baseline had passed 42 tests. The first expanded run passed those 42 and failed two new test assertions. One expected an internal English topic name instead of the visible lesson title. The other tried to open Home before opening the mobile menu. Both assertions now follow the interface. A later browser trace also caught the email-recovery test filling the previous page’s Email field during navigation. That test now waits for the recovery form heading before typing. Database testing also exposed the existing one-open-practice-attempt constraint when a starting check and the bank referenced the same question. A regression now verifies that concurrent submissions on the shared attempt earn regular progress once.

## Files

Paths are relative to the nested EDEN handoff checkout.

| Area | Files created or modified |
| --- | --- |
| Shared grading and hints | `src/lesson/feedback.ts` (new), `src/lesson/authored-plan.ts`, `src/lesson/contracts.ts`, `src/server/engine.ts`, `src/server/tutor.ts`, `src/server/dialogue.ts` |
| Enrolment, progress and attempts | `src/server/catalogue.ts`, `src/server/roadmap.ts`, `src/server/attempts.ts`, `src/app/api/v1/attempts/route.ts`, `src/app/api/v1/attempts/[id]/speech/route.ts`, `src/navigation.ts` |
| Onboarding and subject pages | `src/components/preferences.tsx`, `src/components/launch.tsx`, `src/components/roadmap.tsx`, `src/app/home/page.tsx` |
| Lesson and sample runtime | `src/app/lesson/[id]/page.tsx`, `src/app/lesson/[id]/overview/page.tsx`, `src/components/lesson-room.tsx`, `src/components/public-exercise.tsx`, `src/app/sample/page.tsx`, `src/server/sample.ts` |
| Verification | `scripts/qa.mjs`, `tests/unit/feedback.test.ts` (new), `tests/unit/engine.test.ts`, `tests/integration/persistence.test.ts`, `tests/browser/dissertation.spec.ts`, `tests/browser/platform.spec.ts` |
| Mobile evidence | `tests/evidence/work-package-1/angle-incorrect-360.png` and `tests/evidence/work-package-1/angle-correct-360.png` (new) |
| Handoff | `docs/eden-work-package-1.md` (new) |

## Data and release status

The implementation reuses `LearnerProfile`, `LearnerSubject`, `AttemptStart`, `Attempt`, `AttemptEvent` and `Mastery`. Starting checks use a server-generated key that records the exam, subject and roadmap lesson version. Older saved event responses are filtered when read. There was no schema migration, content reseed, dependency change or rewrite of student history. Database tests created and cleaned up their own synthetic users in the loopback `eden_test` database. Tutor and speech-provider tests used deterministic or mocked responses.

This package is local. The earlier protected handoff preview predates it. No work-package changes were pushed or deployed.

## Limits and next package

- All lesson versions in the local QA catalogue are marked for preview. Human curriculum and rights review are still required before treating material as approved for learners.
- The starting question is a brief introduction. Calibrated placement and adaptive mastery remain future work.
- The unresolved-answer checks cover tested values and cues. Human review is still needed for indirect clues in new or revised content. Physical phones, production services and live paid model or speech providers were outside this local test run.
- The integration suite emitted a PostgreSQL driver deprecation warning about overlapping queries on one client. The current suite passed. This is a compatibility item ahead of a future driver upgrade.
- The next specified package is **A**. Extend the existing scene-object and pointer code on two widgets, such as angles and fraction shading, and test target alignment after scrolling and resizing. Connect those targets to the existing local hints and educational feedback.
