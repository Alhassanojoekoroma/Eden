# 12 — API and Event Contracts (illustrative, not deployed)

All endpoints require authenticated session unless stated public; all response/error bodies have stable `code`, `message`, `requestId`; all resource IDs validated server-side. Version routes at `/api/v1` initially. Use request schema validation (`zod` or JSON Schema runtime equivalent) and rate limits.

| Method | Route | Purpose | Auth |
|---|---|---|---|
| GET | `/api/v1/catalogue` | Published exam tracks/subjects/topics | optional public |
| GET/PUT | `/api/v1/me/profile` | Safe minimal profile/exam choice | learner |
| GET | `/api/v1/lessons/:id` | Published lesson definition; no protected exam answer keys | learner |
| POST | `/api/v1/attempts` | Create attempt with idempotency key | learner |
| POST | `/api/v1/attempts/:id/events` | Append learner event and revision | attempt owner |
| POST | `/api/v1/attempts/:id/submit` | Validate and finalize attempt | attempt owner |
| GET | `/api/v1/me/progress` | Completion and mastery | learner |
| POST | `/api/v1/tutor/plan` | Return verified tutor actions against latest scene | learner + allowed mode |
| GET | `/api/auth/*` | Auth.js standard routes/callbacks | framework |

## Tutor plan request (conceptual)
```json
{"lessonId":"lesson-angle-1","lessonVersion":1,"revision":3,"mode":"learn","lastAction":{"type":"set_answer","targetId":"answer-input","value":40},"evaluation":{"status":"incorrect","misconceptionCodes":["MISSING_ANGLE_SUM_ERROR"]},"availableSceneIds":["answer-input","full-turn-arc","angle-a","angle-b"]}
```
Server obtains user and version from session/storage, checks `availableSceneIds` against approved lesson metadata, never trusts client-supplied mode as an authorization fact. Response JSON conforms to `schemas/tutor_action.schema.json`, contains `expectedRevision`, `actionBatchId`, bounded `actions` and no executable code. Stale revision -> `409 STALE_LESSON_REVISION`. Exam mode -> `403 TUTOR_DISABLED`. Quota -> `429 TUTOR_BUDGET_EXCEEDED`. AI timeout -> 200 with static fallback actions or 503 with safe preauthored hint route.

## Phase 2 school connectors
`/api/v2/schools/*` reserved conceptually, not shipped: CRUD verified school, roster bulk import with preview, external identity mapping, OAuth/OIDC/SAML identity trust, capability-scoped export, and idempotent signed webhooks with auditing. Exact API based on partner requirements, not assumed from screenshots.
