# EDEN Learning

EDEN is a local examination-preparation application for Sierra Leone. A reviewer can create a practice identity, choose NPSE, BECE or WASSCE, study English, Mathematics or Science, ask for help, sit a timed mock and return to saved work. The catalogue contains original EDEN preview exercises. Curriculum mapping, past-paper rights and enrolment of real children require human review.

## Dissertation presentation

Use the inner project directory. `npm run build` prepares the production bundle and `npm run local:present` opens the presentation server on port 3001 with the local PostgreSQL database. The server starts the loopback database if needed, applies pending migrations and inserts missing versioned content. The production bundle supports offline reload of the active objective lesson. The development server remains available on port 3000. [Presentation report and rehearsal routes](docs/eden-presentation-status.md)

## Open this checkout

Use Node 24 LTS. Open a terminal in the inner directory containing `package.json`. This checkout already has a private EDEN development configuration. Start the server and open [EDEN on localhost](http://localhost:3000).

```powershell
npm run dev
```

Choose **Get started**. Use an invented address ending in `@eden.test` and a new password of at least 12 characters. Local mailbox mode permits immediate sign-in for synthetic learners. Email verification and reset can also be exercised.

## Set up a clean local installation

A completely local PostgreSQL installation can run without Neon, Google, email or AI accounts. In one terminal, run these commands and leave the database process open.

```powershell
npm ci
npm run db:generate
npm run db:local
```

Use a second terminal for the application.

```powershell
npm run local:setup
npm run local:dev
```

This creates a development role and database named `eden_dev` and applies the versioned migrations and seed. QA uses a separate `eden_test` database. Private configuration lives under the Git-ignored `.local` directory. Repeating setup preserves existing rows. Use one web server on port 3000 at a time.

For an existing Neon development branch, copy `.env.example` to the ignored `.env.local` **only if the latter is absent**. Use the pooled and direct URLs for the same development database, its direct hostname in `EDEN_DEV_DB_HOST`, a private random `AUTH_SECRET` and `http://localhost:3000` in `AUTH_URL`. Enable `EDEN_LOCAL_REVIEW=true`, `EDEN_PREVIEW_CONTENT=true`, `EDEN_MAIL_MODE=local` and `EDEN_TUTOR_PROVIDER=static`. Run the following from the project directory.

```powershell
npm ci
npm run db:generate
npm run db:validate
npm run db:migrate
npm run db:seed
npx next dev --hostname 127.0.0.1 --port 3000
```

### Accounts and providers

| Capability | Local configuration |
| --- | --- |
| Test account | Sign up in the browser or run `npm run account:fixture -- reviewer@eden.test`. The terminal prompts privately for a password. An existing account keeps its password. Use `npm run local:account -- reviewer@eden.test` with the embedded development database. |
| Verify or recover | Use **Resend verification** or **Forgot password?** on the sign-in page. Run `npm run mail:open -- reviewer@eden.test verify` or substitute `reset`. With embedded development, use `local:mail`. The command opens the local message directly. Resetting a password revokes every session. |
| Email delivery | The server adapter accepts `EDEN_MAIL_MODE=resend`, `MAIL_API_KEY` and a verified `MAIL_FROM`. The owner may add a consenting adult reviewer's address to the private `EDEN_REVIEWER_EMAILS` allowlist. Delivered-email mode requires verification before sign-in. |
| Google sign-in | Optional. Set `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` for a web client whose callback is `http://localhost:3000/api/auth/callback/google`. Allowlist the adult review account. A password identity and a Google identity cannot be linked by entering the same email. |
| Tutor dialogue | Every preview has authored guidance. Reviewed, approved exercises can use `EDEN_TUTOR_PROVIDER=structured` with `TUTOR_ENDPOINT`, `TUTOR_MODEL`, and `TUTOR_API_KEY` for an HTTPS chat-completions endpoint supporting structured JSON. Invalid replies, deadlines and quota limits fall back to authored guidance. The provider receives the question, current task, visible answer and limited prior captions. Question logs retain an intent and keyed digest. |
| Voice | Microphone input starts on request and uses browser speech recognition where available. A transcription can be edited before sending. Browser speech services may process audio remotely. EDEN stores no raw audio. Completed English exercises also offer optional reading-aloud practice. A learner can hear the sentence, compare a spoken or typed transcript, and retry from the first different word. This practice leaves the saved grade intact. The device can speak captions. On approved material, `EDEN_TTS_MODE=provider` plus `TTS_ENDPOINT`, `TTS_MODEL`, `TTS_VOICE` and `TTS_API_KEY` enable a metered HTTPS speech service with a short timeout and device fallback. Speech speed, voice and reduced motion are in Account. |

Keep all real credentials in the private environment file. The checked-in example contains variable names only.

## New interactive practice and optional voice

- [Interactive practice and local photo review](docs/INTERACTIVE_REVIEW.md)
- [ElevenLabs setup and daily limits](docs/ELEVENLABS_SETUP.md)

This is a local review build; keep provider credentials private. Generated practice is not yet part of saved syllabus mastery. Run CI and review the new diagrams on your device before any public release.

## Learner routes

| Destination | Routes |
| --- | --- |
| Public access | `/`, `/signup`, `/signin`, `/verify`, `/resend`, `/forgot`, `/reset`, `/privacy`, the guest angle exercise at `/sample` and its result at `/sample/complete` |
| Learning | `/onboarding` → `/home` → `/subjects` → `/subjects/english`, `/subjects/mathematics` or `/subjects/science` → `/lesson/[attemptId]` |
| Preparation | `/practice`, `/mocks`, `/mocks/[examId]`, `/results` |
| Preferences | `/account` for voice and sign-out, and `/onboarding` for track, subject choices and consent withdrawal |

A roadmap has one current step. Later preview exercises are available for exploration. Returning to a completed node opens the stored result or starts a new attempt. An active mock withholds marks, hints and explanations until submission or its server deadline.

## Run the checks

```powershell
npm run lint
npm run typecheck
npm run db:validate
npm test
npm run build
```

Keep `npm run db:local` running in a separate terminal while running the following checks.

```powershell
npm run test:setup
npm run test:db
npm run test:e2e
```

Playwright uses installed Chrome on Windows, or Chromium installed with `npx playwright install chromium`. Three loopback servers exercise email-only access, the signed Google OIDC fixture, and an app opened on a different port from its configured callback. See the [local navigation checks](docs/EDEN_EXECUTION_CHECKLIST.md#local-navigation-repair) and [rendered screenshots](tests/evidence).

## Authoring and human review

Learning fixtures and the reusable template are in `src/server/library.ts`. Original single-item assessment templates are in `src/server/mock-content.ts`. Specify the track, subject, topic, position, prompt, public widget, private rubric, three short hints, named targets and provenance. Each hint must reference an object supported by that widget. Increment the version when changing an existing exercise or rubric. The seed preserves existing versions and never grants approval. The original handoff example is in `examples/`. The runtime contracts and tutor plan validator are in `src/lesson/`.

An authorised operator records an actual educator decision with `npm run content:review -- --version VERSION_ID --reviewer REVIEWER --decision publish --note REVIEW_RECORD` on the development branch. The `withdraw` decision retires the version. Keep source permissions, exam year and mapping evidence before adding a licensed past question. School and guardian portals, bulk authoring, offline packs and institutional integrations remain Phase 2.

The 2026-11-21 owner correction and execution checklist take precedence over the older Google-first handoff and historical staging reports. This phase is local only.
