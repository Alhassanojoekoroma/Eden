# 10 — Security, Privacy and Child Safety

## Risk model
EDEN expects some users to be minors. Treat login identity, progress, answer attempts, voice transcripts, guardian relationships and school affiliation as potentially sensitive. Get locally qualified legal review of Sierra Leone data protection/child-safety and any cross-border processing before wide release; **do not assume a generic US/EU regulation exhausts local duties**.

## Controls, pre-launch
- Google OAuth with strict redirect allowlist, secure cookies, short-lived sessions, logout/revocation and account-linking protections. Do not assume each NPSE learner owns a Google account: determine enrolment/guardian policy for pilot participants.
- Per-user authenticated Prisma query scoping, immutable audit events for privileged actions, API rate limits, CSRF checks where applicable, SSRF protections, secret scanning, prepared ORM calls and encrypted transport.
- No self-asserted admin or teacher role from client state. Admin/reviewer content publishing via server-side verified role only. Prevent one student's lesson attempts/profiles being read by another.
- AI tool action allowlist and JSON-schema validation, prompt-injection tests, content safety review, and no arbitrary code execution. Student text cannot amend tutor system prompt.
- Exam mode denies tutor assistance on server, not merely disabled UI button. Do not embed hidden answer keys in an exam-download payload.
- Minimize collection and retention; require explicit microphone consent; do not store raw audio by default. Document processors and deletion/export paths.
- Document accessible safety escalation for abusive model output, content correction workflow, incident response, backups and restore tests.

## Deployment checklist
HTTPS; restricted Neon DB access; dev/staging/prod separation; credentials stored in deployment secrets; backups and tested restore; audit logs with PII redaction; security headers; dependency lockfile; incident contact; consent and privacy notice; no public open chat between minors.

## School integration, Phase 2
Tenant-specific access scoping; authenticated OIDC/SAML SSO, signed webhooks, roster sync with scoped tokens, data sharing agreements, per-school audit and deletion. Never infer that connection to a school SIS automatically authorizes copying every learner's data.
