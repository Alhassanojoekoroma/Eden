# 11 — Connectivity, Offline and Data Saver

Phase 1 prioritizes **low-bandwidth usability**: compress assets, code split, lazy-load interactive widgets, avoid autoplay video, cache static shell resources if safe, retry idempotent submissions, preserve in-progress input when network drops, show online/offline state. Downloaded content assets must be original and licensed.

Dynamic AI, cloud speech, new Google login and server-verified exams are **not offline** in MVP. A previously opened static approved lesson may be locally playable only where its content and assets have been cached; never imply every lesson is available offline.

Phase 2 may introduce opt-in downloadable lesson packs with package version/hash/license, encrypted-at-rest where necessary, per-device queue of event IDs, server-verified monotonic revisions, conflict strategy (append-only attempts, reject stale mutation, never double-score), remote revocation/expiry and deletion on logout. Offline tutor uses preauthored hints; it must not be marketed as full generative offline AI. Do not cache secrets, other users' profiles, answer keys for protected exams, or unrestricted private conversation history.

Test on low-end Android with intermittent 2G/3G-like bandwidth, captive portal, expired session, resumed download, storage full, and device clock skew.
