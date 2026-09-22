# Database architecture

PostgreSQL via Prisma 6. **39 models, 25 enums, 5 migrations.** Integration and
E2E tests run against a real database, so constraints, cascades and unique
indexes are genuinely exercised rather than mocked.

---

## Domains

### Identity
`User` · `Session` · `PasswordResetToken` · `EmailVerificationToken`

`User` carries `role`, `examFocus` (which examination) and `classLevel`
(JSS1–SS3). These are deliberately separate: a JSS1 and a JSS3 student can both
be preparing for BECE and need very different pitching.

Only the SHA-256 of a session token is stored. Both token tables share one shape:
hashed value, expiry, single-use `usedAt`.

**Privacy by schema.** There is no age, school, address, phone or location field
anywhere. NPSE and BECE candidates may be children, so data minimisation is the
design rather than a policy note.

### Taxonomy
`Exam` · `Subject` · `ExamSubject` · `Topic`

`EXAMINATION → SUBJECT → TOPIC`, with `ExamSubject` as the join. `Subject` is a
referenced entity everywhere — never repeated text on other tables.

### Papers and rights
`Paper` · `PaperAsset` · `ContentRights` · `ContentVerification`

Four gate columns denormalised onto `Paper` (`publicationStatus`,
`verificationStatus`, `rightsStatus`, `distributionMode`) drive
`evaluatePaperAccess`.

> **Known divergence.** `ContentRights` exists as an ERD entity but is written by
> the seed and read by nothing — enforcement uses the denormalised columns. The
> table is currently decorative. Either make it the source of truth or drop it;
> keeping both invites them to disagree.

### Learning
`PracticeSet` · `PracticeQuestion` · `QuizAttempt` · `QuizAnswer` ·
`Bookmark` · `LearningActivity` · `StudyGuide` · `Question`

**`PracticeQuestion.topicId` is the load-bearing column of the adaptive loop.**
The parent set holds at most one topic and a subject-wide set deliberately spans
several, so without a per-question topic a wrong answer is evidence about nothing
in particular.

`QuizAnswer` is properly separate from `QuizAttempt` — per-answer data is not
conflated with attempt-level aggregates, which is what makes topic diagnosis
possible at all.

> `Question` (the verified question bank) is never written and never read. The
> AI-validation fallback the proposal describes cannot work while it is empty.

### AI
`AIConversation` · `AIMessage` · `AIUsage` · `ContentChunk`

`ContentChunk` is the retrieval corpus, filtered to `VERIFIED` +
`AUTHORIZED|RESTRICTED` before anything reaches a prompt. It is written **only**
by the seed — no AI output re-enters the corpus, so there is no feedback
contamination.

`AIUsage` stores provider, model, tokens, latency and status — never message
content, so the monitoring table never becomes a store of student conversations.

### Offline and audit
`OfflinePack` · `OfflinePackItem` · `OfflinePackInstall` · `SyncEvent` ·
`AuditEvent`

`SyncEvent` is uniquely keyed on `(userId, clientEventId)` — one of the two
layers of sync idempotency. `AuditEvent` stores a salted 16-character hash of the
client hint, never an IP.

### Teaching (Phase 2)
`School` · `SchoolMembership` · `Class` · `ClassEnrolment` · `MockExam` ·
`MockExamQuestion` · `ExamAssignment` · `ExamAttempt` · `ExamAnswer` ·
`IntegrityEvent`

`School` is the tenant boundary. Permission comes from a `SchoolMembership` row,
never from `User.role` — holding TEACHER at one school is not holding it
everywhere. The school id is a `where` clause on every query, so another school's
examination is *not found* rather than refused.

`MockExamQuestion.topicId` lets a sat paper feed the same diagnosis as practice.

---

## Proposal ERD coverage

All eleven proposed entities exist; three under different names.

| Proposal | Implemented | Note |
|---|---|---|
| Student | `User` | Role-based rather than a separate table |
| Administrator | `UserRole.ADMIN` | **An enum value, not an entity — and used nowhere in application code** |
| Subject | `Subject` | ✅ referenced entity |
| ExamPaper | `Paper` | Renamed |
| ContentRights | `ContentRights` | Present but unused (see above) |
| Question | `Question` | Present but never read |
| Topic | `Topic` | ✅ |
| QuizAttempt | `QuizAttempt` | ✅ |
| QuizAnswer | `QuizAnswer` | ✅ separate from attempt |
| SavedTopic | `Bookmark` | Generalised with `resourceType` |
| AIConversation | `AIConversation` | ✅ |

Twenty-eight further models exist beyond the proposal — AI telemetry, offline,
audit and the whole teaching subsystem. The dissertation currently understates
the delivered schema.

---

## Integrity

- Foreign keys with explicit `onDelete` throughout: `Cascade` for owned rows,
  `SetNull` where the reference is contextual (a topic can be removed without
  destroying the answers that referenced it), `Restrict` where deletion would
  orphan meaning.
- Composite uniques prevent the duplicates that would corrupt marking:
  `(attemptId, practiceQuestionId)`, `(attemptId, questionId)`,
  `(practiceSetId, position)`, `(userId, clientEventId)`,
  `(userId, resourceType, resourceId)`, `(subjectId, slug)`.
- Search uses a materialised `Paper.searchText` with a `pg_trgm` GIN index, so
  case-insensitive substring matching stays index-backed on a small instance.
- Marking runs inside a transaction that claims the attempt conditionally, so
  concurrent submissions cannot both write.

**Cascade-erasure property:** every row a student owns cascades from `User`, so
account deletion is one `delete` rather than a list of tables that would drift.
Audit rows survive deliberately — they carry no personal data, and a security
trail a user can erase is not a trail.

---

## Gaps

| Gap | Consequence |
|---|---|
| No `Recommendation` table | Recommendations are computed per render. Nothing records what was suggested, taken, or whether it helped — so the engine cannot be evaluated or improved |
| No per-question timing | `ExamAnswer` has `createdAt`/`updatedAt` but no elapsed time, so timed-vs-untimed accuracy cannot be compared |
| No `Lesson` / learning-resource entity | "Learn this" generates a study guide; there is no stored, reusable lesson |
| No diagnostic-assessment concept | The learning profile is built from whatever a student happens to practise |
| Mastery is derived, never stored | `diagnoseTopics` recomputes from raw answers each time. Correct and simple, but no history of mastery *changes* exists |

The first two are cheap and unblock the most: recommendation history is the only
way to learn whether any of this helps, and timing is one column plus a client
field.
