# EDEN reviewer environment and pilot handoff

## Environment and release

Development and reviewer staging need separate Neon branches, session signing secrets, Google web clients and callback origins. The Node runtime uses a small pg connection pool per instance. TLS connections and database configuration stay server-side. Google sessions expire after seven days. Paid model calls are disabled by default.

1. Create or select an EDEN-only PostgreSQL database, enable backups and record its recovery window. Use the direct branch URL for migrate deploy and the pooled URL for the application.
2. Install the lockfile with npm ci. Run schema validation, generation, lint, typecheck, unit tests and production build. Use the separate local test cluster for integration and browser checks. The QA issuer can run only with the dedicated loopback test origin and database.
3. Review the migration SQL. Apply npm run db:migrate, run npm run db:seed and verify Prisma migration status on staging. New seeded content has PREVIEW status. Publishing requires the independent content decision and audit record.
4. Put deployment secrets in the host's secret store. Configure AUTH_URL for the chosen HTTPS origin and register that origin's /api/auth/callback/google with the matching Google web client. Keep the development AUTH_SECRET and all test credentials out of staging.
5. Deploy the Node application to a protected reviewer preview. Only reviewer environments explicitly set EDEN_PREVIEW_CONTENT=true. Disable the flag for live learners. Check the public landing, sign-in errors, Google-hosted consent and callback, sign-out, ownership, and save/resume at phone width before inviting learners.
6. Use a consenting pilot identity for a real Google round trip. Document the account creation, successful callback, new-device resume, sign-out and session expiration without recording tokens or email addresses. An isolated OIDC fixture verifies the application integration separately.

## Reviewer Google callback

The reviewer alias belongs to the Vercel project `eden-learning-preview`. For a staging Google web client, set `AUTH_URL` to `https://eden-learning-preview-alhassanojoekoromas-projects.vercel.app` and register `https://eden-learning-preview-alhassanojoekoromas-projects.vercel.app/api/auth/callback/google` in Google Cloud. Open the same alias for the authenticated walkthrough. Set the matching `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` in Vercel Preview environment variables and redeploy staging. The local Google web client uses `http://localhost:3000/api/auth/callback/google`.

## If a check fails

- **Sign-in**. Check the registered origin, exact Google callback URI, client ID and environment-specific secret. If consent was denied the learner can retry. A duplicate email from a different identity is denied automatic linking.
- **Saved work**. Match the response request ID to the server failure log. Check the active Neon branch, pool and connection limits, applied migrations and profile consent. The client retains an interrupted request with its original event key. A conflicting revision asks the learner to reload.
- **Tutor**. Set EDEN_TUTOR_PROVIDER=static and redeploy. Approved model usage is limited in the database to 8 calls per account per UTC day and 200 globally. Timeout, invalid targets, unapproved words and budget exhaustion return the authored hint. Preview exercises and exam attempts cannot contact an external tutor.
- **Content correction**. Have the operator withdraw the affected version with npm run content:review. Publish a new reviewed version with its own question key. Historical attempt records keep their original version. Do not update grades or lesson definitions in place.
- **Deployment rollback**. Route back to the last verified application version. Check database compatibility first. For a failed migration or data loss, branch from the pre-release Neon restore point and rehearse recovery in isolation. Switching a live database or removing records requires operator authorisation.
- **Privacy and support**. The inviting pilot organiser is the point of contact for corrections, access, export and deletion. Verify the account holder before fulfilling a request. Deleting the verified user cascades to sessions, attempts and mastery. A learner can withdraw consent in preferences, which removes the profile and invalidates sessions. Agree guardian rules, contact details, retention periods and incident ownership before the first real student.

## Evidence and operating costs

The current EDEN Neon development root has a six-hour history window. For a recovery rehearsal, take a snapshot of that root and restore it into a new, disposable branch with finalization disabled. Check the completed migration records, lesson versions and aggregate account count on the disposable branch before retiring it. Neon requires the project root branch for manual snapshots. The Phase 1 rehearsal recovered two completed migrations and all four preview versions. Renaming a branch, switching application traffic and restoring over an active environment were outside this drill.

Run `npm run ops:status` against the intended branch to see version counts, starts and completions in the last 24 hours, total tutor turns and today's model request count. This operator command only returns aggregates.

Use platform request status and duration, Neon compute/storage and connection count, progress-write errors, and the database tutor-source and quota counts to inspect the pilot. The app logs a request ID and error class for service failures. Keep raw learner text, provider payloads and identity data out of operational logs. Periodically prune expired UsageBucket rows and expired sessions through a reviewed maintenance job. Check real weekly consumption before setting pilot spend estimates. Browser voice availability, network transfer and tutor latency depend on the device and provider.

## Remaining human checks

An educator must verify the maths/English, rights, exam fit, captions and keyboard alternative for each approved version. Check a physical low-cost Android device with the learner, system text enlargement, TalkBack and the chosen device voice. Exercise the consent process, restore drill and data request workflow with the designated pilot owner. Keep those results separate from automated Chromium emulation.
