# ADR 0001 — Implement browser camera in the scanner, without a standalone PoC

Status: accepted for frontend workstream, 2026-12-02.

Context: the user requested research before a separate PoC. Browser documentation demonstrates camera capture via getUserMedia, video preview and canvas still capture. The demo remains a mobile-first HTTPS web app, not a native app.

Decision: skip a separate /dev/camera implementation. Phase 3 proceeds next; implement live viewfinder in Phase 4 with rear-camera preference, playsInline, explicit permission/error states, track cleanup, native capture picker where available and regular image/PDF upload. Prefer normal Safari/Chrome for the demo over standalone PWA. Do not equate API availability with verified device behavior.

Acceptance: keep physical iPhone Safari and Android Chrome checks in 4.08/9.03, including readable repeated capture, permissions denied, fallback, and stream release. No physical device test has been performed by this research. Native picker may also be unavailable; regular file upload remains available.

References (consulted 2026-12-02):
- https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia
- https://developer.mozilla.org/en-US/docs/Web/API/Media_Capture_and_Streams_API/Taking_still_photos
- https://caniuse.com/stream
- https://bugs.webkit.org/show_bug.cgi?id=260345 (inline video)
- https://bugs.webkit.org/show_bug.cgi?id=327237 (standalone permissions)
- https://bugs.webkit.org/show_bug.cgi?id=332895 (standalone permission failure)
