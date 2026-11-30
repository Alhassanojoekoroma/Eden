> **LATEST USER CLARIFICATION:** `docs/18_MINIMAL_LESSON_UI_AND_MOTION_RULES.md` is the binding minimal lesson view standard. Do not add redundant topic/subject headings or persistent text-heavy tutor bubbles.

# 08 — EDEN Design System and Accessibility

## Brand direction
Inspired by clarity of hands-on education references but original EDEN visual assets. This palette is a stakeholder-approved *direction*, not a finalized logo or a licensed font pack. Approximate 60/30/10 visual balance: white background `#FFFFFF`, soft lavender-gray surface `#F5F3FA`, focused action violet `#5B3FD6`. Dark text `#201D2C`, subdued text `#666275`, light border `#E7E4ED`.

## Semantic tokens
```css
:root {
 --background:#FFFFFF; --surface:#F5F3FA; --accent:#5B3FD6;
 --text:#201D2C; --muted:#666275; --border:#E7E4ED;
 --success:#24745D; --danger:#B42318; --warning:#926C11;
 --edu-blue:#5B86C5; --edu-teal:#52A69A; --edu-amber:#C6924E; --edu-pink:#B87D9F;
 --radius-card:16px; --radius-control:12px;
}
```
Educational colors denote different angle regions, processes or sentence tokens only inside lessons. **They are not additional brand accent colors.** Never signal correctness using color alone; always combine text/icon.

## Layout principles
- No competing purple buttons. One primary action (e.g. Check Answer) per teaching view; secondary text buttons clearly subordinate.
- Student lesson visible without scrolling through oversized welcome banners. One question, one interactive canvas, compact tutor hint and next action; adaptive bottom action on mobile.
- Short sentences; contextual expandable explanation; avoid busy cards, animated backgrounds and confusing icon-only navigation.
- 320px CSS device width supported; 44px touch targets; text at least 16px in form fields; consistent focus ring; readable 200% zoom; WCAG 2.2 AA contrast should be verified during implementation (do not assume token pass without measuring).
- Diagrams expose SVG title/description and a text or control alternative for dragging. Replay/stop and reduced-motion options.

## States
Default, hover (secondary), focus-visible, selected, correct, incorrect, disabled, loading and offline states must all have visible + screen reader text. Tutor animations never steal browser focus. During voice playback show caption and an accessible indication of which part of the diagram is being addressed.

## Screens for MVP
Landing; Google sign-in + permission explanation; exam-track picker; subject picker; student home/progress; lesson view; completion summary; profile/settings; not-found/error/retry. No empty teacher portal navigation in MVP.
