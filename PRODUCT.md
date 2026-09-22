# Product

<!-- impeccable:product-schema 1 -->

## Platform

android

The product ships three ways from one server: a Next.js website, a Trusted Web
Activity wrapping it for Play (`android/`), and a React Native / Expo app
(`mobile/`). Only the Expo app has a native design language, and it targets
Android. iOS is explicitly not a priority — Android is roughly 90% of the Sierra
Leone market — so the design language is Material 3 rather than adaptive.

## Users and jobs

**Primary: a student in Sierra Leone preparing for a national examination.**
Three cohorts, materially different in age and need:

- **NPSE** — roughly ages 10–12, end of primary school. May be a child on a
  shared phone. Needs larger type and bigger targets.
- **BECE** — end of junior secondary.
- **WASSCE** — senior secondary, including private candidates.

The jobs, in the order students care about them:

1. Find a past paper for my examination and subject.
2. Understand a question I got wrong — not just see the right letter.
3. Practise, and know which topics I am actually weak in.
4. Keep studying when my data runs out.

**Secondary: a teacher** setting work for a class and seeing how the class did.
Teachers only see students who joined their class.

**Also present: a parent**, who mostly wants to know it is free, safe, and has
no adverts or contact between students.

## Operating context

This is the constraint that outranks taste:

- **Low-end Android hardware** on slow connections. The web app is built for it;
  the native app must be too.
- **Data costs real money.** Documents load only when asked for. Nothing
  autoplays, nothing prefetches speculatively.
- **Connectivity is intermittent, not binary.** Losing signal mid-session is
  normal and is not the same as being signed out.
- **Phones are shared.** Two students may use one device.

## What the product makes possible

Past examination papers for NPSE, BECE and WASSCE, free, with a worked
explanation for every question — pitched at the level of the examination the
student chose, so an NPSE pupil and a WASSCE candidate do not get the same wall
of text.

The meaningfully different position is honesty about evidence. Progress is
computed from questions the student actually answered. The app says "not enough
evidence yet" rather than inventing a readiness score, and never predicts a
grade.

## Durable constraints future work must preserve

- **No advertising. No student-to-student contact. Data is never sold.** These
  are published promises on the Play listing and the privacy policy.
- **Data minimisation is the design, not a policy bolt-on.** No age, date of
  birth, school, photograph or location is collected, because some users are
  children.
- **AI output is always labelled as AI-generated** and never presented as an
  official marking scheme.
- **Rights gating is server-side.** Availability arrives already decided by the
  server; the client renders what it is told and never decides for itself.
- **Content honesty.** Seeded records are labelled "Demo record" in the UI, and
  the label must survive any redesign.
- **No predicted grades or readiness percentages.** Ruled out by the PRD.

## Terminology

- **Paper** — one past examination paper (exam, subject, year, paper number).
- **Practice set** — a generated quiz; an **attempt** is one run at it.
- **Study pack** — content downloaded for offline use.
- **Exam focus** — the examination a student chose at signup: NPSE, BECE, WASSCE.

## Accessibility

WCAG AA is already met on the web and was hard-won: greys were darkened
specifically because an axe scan flagged 3.16:1 contrast. Native work inherits
that floor — 48dp targets, sp units so type follows the system font-size
setting, and no colour-only status (the web app pairs every colour cue with
text, and so must this).

## Scope decisions for the Expo app

Confirmed with the user, who delegated both calls:

- **Bottom navigation: Home · Papers · Practice · Progress.** Four destinations,
  matching the tab bar the website already shows on phones.
- **Online-first for this version.** Offline is the product's core promise but is
  not yet built natively; the web app gets it from a service worker and
  IndexedDB, which do not exist here. Recorded as the largest known gap.

## Stack

Existing codebase. Next.js 16 / React 19 / Prisma / PostgreSQL on the server;
Expo SDK 57 / React Native 0.86 in `mobile/`, consuming the same API routes. The
mobile app holds no data of its own and reimplements no business rule.
