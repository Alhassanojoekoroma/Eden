# 15 — Operations, Cost and Service Reliability

## Environments
Use isolated dev/staging/prod with Neon branches, Auth.js secrets, Google OAuth redirect configurations and separate application credentials. DB migrations run in CI against direct URL before app release. Build and deploy on Node-compatible platform; choose object store and voice/model vendor separately. Daily backups/restore drills appropriate to real student records.

## Service budgets
Track LLM input/output units, tutor calls, tokens, timeout/retry, speech character/seconds, auth errors, database storage/compute, bandwidth, and storage CDN usage. Enforce per-user rate limits and abuse throttling; cap AI budget globally and per day; feature flag expensive voice/STT; show static hints when AI quota exhausted. Estimates must be calculated from actual pilot measurements and current provider pricing; **no invented fixed per-student cost**.

## Monitoring
SLO examples to validate in pilot: authenticated page responsiveness, 95th percentile lesson load and tutor hint latency, error rate, DB connection saturation, progress write success. Avoid recording raw learner speech or prompts unless justified and consented. Error logs must scrub emails, phone numbers, authorization headers and content from private exercises.

## Runbooks
OAuth callback failure → check Google client/redirect and host origin; Neon connection errors → inspect pooled app URL vs direct migration URL and adapter compatibility; bad migration → stop release and restore using reviewed DB procedures; tutor fails → serve static hint, disable cloud via flag; content error → unpublish version, log audit, notify affected reviewers; security incident → revoke tokens, contain, communicate and follow local requirements.
