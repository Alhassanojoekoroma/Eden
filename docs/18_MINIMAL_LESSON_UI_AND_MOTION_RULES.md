# 18 — EDEN Minimal Lesson UI and Tutor Motion Rules (User Clarification)

**Status:** explicit design correction added after the original v1.1 handoff. **Applies to Release 1 and takes precedence over looser earlier UI descriptions.** Inspiration screenshots demonstrate the desired *simplicity and pedagogy*, not permission to copy Brilliant's character, brand, graphics, text or page pixels.

## What the user rejected
The previously proposed EDEN mockup was too wordy: it stacked a subject label, extra motivational heading, question intro, repeated title, tutor role label, and long paragraph. **Do not repeat this pattern.** The desired interface is quiet, sparse, deliberate, and centered on interactive content, not explanatory UI chrome.

## Primary lesson frame
At rest a lesson should show:
1. A minimal top progress line with a discreet exit control; mute/help only if needed.
2. Exactly one visible question or task. Do not add a redundant page headline about the same task.
3. A large, interactive SVG-based or similarly lightweight educational canvas.
4. Essential draggable/tappable answer tiles, controls, slider, text slot or input.
5. One primary action: `Check` transitioning to `Continue` upon genuine completion. A secondary `Why?` or `Hint` may appear only in context.
6. **One compact tutor message at a time**, displayed contextually instead of a permanently expanded transcript or side-panel on a phone.

Do not hard-code a global word limit that harms question comprehension, but default to 0 instructional paragraphs on the initial screen. Disclose detail only after error, explicit hint request, or review. Example lesson content can simply be `(x + 4)(x + 2) = ?` or `Find the missing angle` with the interactive canvas doing the heavy lifting; not both as competing headings. Short hint options: `Look here.`, `Try again.`, `These make a full turn.`, `Use the slider.`, `Why?`, `Good.` A long conversational explanation belongs in audio or a dismissible step-by-step expandable sheet if needed for access.

## Accent discipline (60/30/10 is a heuristic, not an algorithm)
- Main: white `#FFFFFF` and abundant empty space.
- Secondary: light lavender-neutral `#F5F3FA`; borders `#E7E4ED`.
- One CTA/guidance accent: violet `#5B3FD6`. Do not adopt Koji's green as EDEN branding simply because screenshots show it.
- Dark reading text `#201D2C`, muted copy `#666275`.
- Blue/teal/amber/pink may be used inside the *educational diagram* to distinguish meaningful angles, variable tiles, scientific parts or grammar words. Do not make colored cards, gradient backgrounds or competing brightly accented buttons. Green/red may represent success/error when paired with textual/icon meaning; neither becomes a second brand accent.
- Color cannot be the sole encoding of correctness. Verify accessible contrast and legend clarity.

## Motion and AI behavior
- The student acts first. The lesson knows their action via typed state/reducer, deterministic validator and stable semantic scene-object IDs.
- The tutor has **a separate visual pointer**, not control over a real cursor. It can `point_to`, `highlight`, `outline`, `draw_path`, `ghost_drag` and caption/speak only through approved, validated scene targets.
- For a wrong answer, show one short hint, animate the pointer to the target, optionally draw a brief explanatory arc/line/label, then **STOP and allow the student to retry**. The visual annotation should explain, not decorate.
- For a correct answer, a small state change and a brief `Good.` or `Continue` is sufficient; optional `Why?` may reveal verified reasoning or a simpler technique.
- For English, the same engine can underline a subject, move a token into a missing-word slot, or play and replay optional pronunciation guidance; keep optional text equivalent. For science, highlighting verified diagram labels should be uncluttered.
- Avoid always-on mascot bobbing, multiple simultaneous glows, perpetual object motion, sound effects on every tap, long green success borders, or decorative graphics copied from competitors. Prefer subtle original animation that responds to a real event.
- New student actions cancel pending hints/animated pointer timelines. Reduced-motion users get a still outline/text alternative. Text remains fully usable if audio fails or is muted.

## Mobile acceptance at ~320px
- Single column; no permanent tutor chat sidebar beside the exercise.
- No stacked headings above the question. The visual question and first answer control are immediately visible without a huge hero banner.
- Touch targets aim for >=44px, clear focus, input usable with keyboard, no horizontal page overflow, diagram accessible descriptions, no pointer hijacking.
- Initial screen and error/correct states must be captured and reviewed in screenshots. A visual regression test should fail if layout begins accumulating unrelated labels or competing CTA colors.

## Canonical first BECE demo
1. Show a clean five-sector angle graphic and one brief prompt/input.
2. Learner answers 40°; `Check` validates incorrect using verified `360 - (60 + 70 + 80 + 100) = 50` logic.
3. **One** hint: `These angles make a full turn.` Tutor pointer moves over the full-turn arc, outlines the sectors, then pauses. Do not show the final 50° yet.
4. Learner enters 50°; show small correct state, `Continue` and optional `Why?` to see the short calculation.
5. Progress persists across refresh. Student and tutor pointers remain separate; no leaking answer key during Exam mode.

## Release gate
A teacher/reviewer and a real learner must be able to describe what to do immediately upon seeing the screen. Review screenshots against the user's uploaded Brilliant *interaction* references, not for pixel cloning. Remove any component that does not help the learner understand, act, receive necessary feedback, or continue.
