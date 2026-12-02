# Dec 2 product design delta

Source: RoxyHe, Saqr — Tech Design Updates (Dec 2, 2026), proposed amendments to TDD v0.1. For frontend planning this delta supersedes contradictory baseline text; team confirmation is required before changing backend contracts.

- Final action is one summary per batch/language to the client's finance contact, not to suppliers. Group open findings by normalized supplier identity. Include forward-ready notes for reissue/supporting-document actions. Mention confirmed excluded duplicates in the summary only; omit bookkeeper-judgment and manual-review invoices. Use verified facts, deterministic templates and number guard; EN/AR.
- WhatsApp wa.me opens the client contact with URL-encoded summary; user sends manually. Include copy/email fallbacks. Never contact suppliers directly or imply delivery.
- Client adds contact_name, contact_whatsapp, contact_email. ClientReport: id, batch_id, language, body, status (DRAFT/OPENED/COPIED), created_at. SupplierNote: id, client_report_id, supplier_key, finding_ids, body. Batch 1:* ClientReport 1:* SupplierNote.
- Proposed GET /api/v1/batches/{id}/report and POST /api/v1/batches/{id}/report/generate replace messages endpoints. Locale selection, contact editing, recent-client retrieval, retry, preview and audio contracts need team confirmation.
- Ten views: welcome, choose client, scan, camera blocked, batch in progress, invoice detail, needs review, batch results, report to client, WhatsApp to client. Routes include clients/new and batches/[batchId]/report; report components ClientReport and SupplierNote.
- Eight poses: calm, thinking, suspicious, alarmed, talking, blink, celebrate, wave. Amber question bubble, red exclamation and crest; celebrate all-clear, wave welcome, blink idle.
- Prefer live getUserMedia viewfinder; fallback native camera picker and upload. Smoke-test real mobile HTTPS camera and both report languages, supplier notes and client recipient without auto-send.
- Dec 5 delivery gate becomes report to client screen. Ownership still requires confirmation; user plans frontend work.
- Open issue identified during review: distinguish unreliable extraction from faithfully extracted incorrect invoice arithmetic so R2 is reachable. Do not change VAT policy without backend agreement.

The original PDF remains immutable provenance. This delta is not a claim that features exist.
