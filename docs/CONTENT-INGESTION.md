# Adding real examination papers

How to ingest content once rights have been cleared, following the content
ingestion and rights specifications.

> **Before any real content is added**, the project must complete the
> institutional and legal review of its planned sources and permissions for the
> Sierra Leone deployment context. Availability of a document online is not
> permission to redistribute it.

---

## The pipeline

```
acquire → record source & rights → validate file → classify metadata
       → assign topics → verify content → store asset → create record
       → test view/download → publish
```

A paper becomes visible to students only when it is `PUBLISHED` **and**
`VERIFIED`, and it becomes viewable or downloadable only when its rights state
and distribution mode allow it. Those gates are enforced in
`lib/content/rights.ts`, which every access path calls.

---

## Step 1 — Record the source and the rights

Create the `ContentRights` row first. The default posture is that nothing may be
distributed:

| Field | Notes |
|---|---|
| `source` | Organisation or person the document came from |
| `sourceReference` | Where it came from, if recording it is permitted |
| `acquisitionMethod` | How it was obtained |
| `permissionStatus` | `UNKNOWN` until someone has actually confirmed otherwise |
| `distributionMode` | `NONE`, `VIEW_ONLY` or `VIEW_DOWNLOAD` |
| `restrictions` | The conditions attached to the permission |
| `evidenceNote` | Where the evidence of permission is held |
| `recordedBy` | Who recorded it |

Set `isCurrent: true` on the new row and `false` on the previous one — history
is retained rather than overwritten, which is what makes the audit trail useful.

## Step 2 — Validate the file

```ts
import { validateUpload, detectFileType, checksumOf } from '@/lib/storage';

const result = validateUpload({
  mimeType: 'application/pdf',
  sizeBytes: bytes.length,
  header: bytes.subarray(0, 16), // magic-number check
});
```

This enforces the allowlist (PDF, PNG, JPEG, WebP), the size ceiling
(`UPLOAD_MAX_BYTES`) and that the file's actual signature matches its declared
type — a renamed executable does not pass.

Use `checksumOf(bytes)` for duplicate detection against `PaperAsset.checksum`.

## Step 3 — Store the asset

```ts
import { generateStorageKey } from '@/lib/storage';

const storageKey = generateStorageKey({ examType: 'WASSCE', subjectCode: 'BIO', year: 2023 });
```

Storage keys are generated, never derived from a filename. Upload to Cloudinary
as an **authenticated** resource so possession of a URL is not itself
permission; delivery goes through `signAssetUrl()`, which mints a short-lived
signed URL only after the rights gate has passed.

## Step 4 — Create the paper record

```ts
await prisma.paper.create({
  data: {
    examId, subjectId, year, paperNumber, type, title,
    publicationStatus: 'DRAFT',        // not visible yet
    verificationStatus: 'UNVERIFIED',  // not visible yet
    rightsStatus: 'UNKNOWN',           // nothing served
    distributionMode: 'NONE',
    isDemoContent: false,
    searchText: buildSearchText({ /* exam, subject, year, paper, type, title, topics */ }),
  },
});
```

`searchText` is the materialised blob the keyword search matches against. Rebuild
it whenever metadata changes, or the paper becomes unfindable.

## Step 5 — Verify the content

Verification and rights are **separate gates**. A genuine paper may still be
restricted; a paper the project may distribute still needs checking for quality
and correct labelling.

Record a `ContentVerification` row with `status: 'VERIFIED'` and the verifier,
then set `Paper.verificationStatus` to match.

Checks: the file opens, pages are readable, no corruption, metadata matches the
document, no personal data in the metadata, and the checksum is not a duplicate.

## Step 6 — Test access, then publish

Before publishing, confirm the gates behave as intended:

```bash
curl -i "$APP_URL/api/papers/$PAPER_ID/access"
curl -i "$APP_URL/api/papers/$PAPER_ID/download"
```

Then set `publicationStatus: 'PUBLISHED'` and the intended `rightsStatus` /
`distributionMode`.

---

## Adding material to the AI retrieval corpus

Only content the project is permitted to use for retrieval may be indexed:

```ts
await prisma.contentChunk.create({
  data: {
    sourceType: 'VERIFIED_PAPER',   // or APPROVED_MATERIAL / QUESTION_BANK
    sourceId: paper.id,
    paperId: paper.id,
    topicId,
    examType: 'WASSCE',
    subjectCode: 'BIO',
    year: 2023,
    title: 'Section A — cell biology',
    content: extractedText,
    verificationStatus: 'VERIFIED',
    rightsStatus: 'AUTHORIZED',
  },
});
```

The retrieval layer refuses anything that is not `VERIFIED` with rights of
`AUTHORIZED` or `RESTRICTED`, so an unverified or unlicensed chunk can never
become AI context. Keep chunks to roughly 500–2500 characters; longer ones are
truncated when the prompt is assembled.

AI-generated questions are **never** written into this corpus. They live in
`PracticeSet`/`PracticeQuestion` with `sourceType: 'AI'`. Promoting one into a
verified question bank requires human validation and a new verification record.

---

## Withdrawing content

```ts
await prisma.paper.update({
  where: { id: paperId },
  data: { publicationStatus: 'WITHDRAWN' },
});
```

Withdrawal takes effect immediately: the paper stops being listed, viewing and
download are refused, and it is dropped from newly issued offline pack
manifests. History is preserved — the rights and verification rows are not
deleted. Also remove its `ContentChunk` rows so it cannot remain as AI context.

---

## Checklist

No paper is production-ready until all of these are true:

- [ ] Source recorded, with evidence of permission
- [ ] Rights status reflects an actual confirmed permission, not an assumption
- [ ] Distribution mode matches what the permission actually allows
- [ ] File validated: type, size, magic number, checksum, no duplicate
- [ ] Metadata classified and verified against the document
- [ ] Asset stored under a generated key, as an authenticated resource
- [ ] Access and download endpoints tested and behaving correctly
- [ ] Retrieval chunks, if any, carry correct provenance
- [ ] `isDemoContent` is `false` and the title carries no `[DEMO]` prefix
