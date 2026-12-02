# Saqr — Product and Technical Design Decisions (2 December 2026)

> Archival decision record for product decisions supplied on 2 December 2026. These decisions have been incorporated into the focused documents under `docs/`; use those documents for current requirements and implementation guidance. This record preserves provenance and does not override the current source-of-truth order in [`../README.md`](../README.md).

## 1. Communication recipient and responsibility

- The WhatsApp/email report goes to the **client's finance contact**, not to suppliers.
- The bookkeeper does not contact suppliers directly through Saqr.
- Saqr generates one client summary per batch and language, grouping eligible open findings by normalized supplier identity.
- For each supplier needing action (invoice reissue/correction or a supporting document), the report contains a short forward-ready `SupplierNote` the client can pass on.
- Possible duplicates are mentioned in the client summary as excluded; they do not receive a supplier note.
- Findings needing bookkeeper judgment and invoices requiring manual review are excluded from the client report and supplier notes.
- The user reviews and sends a prefilled WhatsApp/email draft. Saqr never delivers automatically and never opens a supplier destination.

## 2. Client contact details

Add to `Client`:

- `contact_name`
- `contact_whatsapp`
- `contact_email`

The WhatsApp action uses the client's contact number and URL-encoded summary. Copy and `mailto:` remain fallbacks.

## 3. Approved screen sequence

| Step | Screen | Primary UI |
|---|---|---|
| 1 | Welcome | Start scanning; Try demo batch |
| 2 | Choose client | Client name; recent clients |
| 3 | Scan | Live camera viewfinder, scan frame and line, VAT-at-risk counter, shutter, PDF upload |
| 3b | Camera blocked | Camera re-enable guidance; upload instead |
| 4 | Batch in progress | Progress bar, live counter, invoice states (ready, checking, waiting, needs review, failed + retry) |
| 5 | Invoice detail | Highlights, Saqr line + voice, findings, “How Saqr checked”, “not tax advice” note |
| 5b | Needs review | Explain why no conclusion was made; retake or check by hand |
| 6 | Batch results | Risk-sorted list, filters, at-risk total |
| 7 | Report to client | Client contact; problem invoices grouped by supplier |
| 8 | WhatsApp to client | Summary preview + forward-ready supplier notes; EN/AR; WhatsApp, Copy, email |

## 4. Frontend route/component changes

- Rename `batches/[batchId]/messages/page.tsx` to `batches/[batchId]/report/page.tsx`.
- Add `clients/new/page.tsx`.
- Replace `messages/SupplierMessageCard.tsx` with `report/ClientReport.tsx` and `report/SupplierNote.tsx`.

## 5. Saqr mood contract

The mood values are exactly:

`calm | thinking | suspicious | alarmed | talking | blink | celebrate | wave`

- `suspicious`: amber `?` bubble.
- `alarmed`: red `!` bubble and puffed red crest.
- `celebrate`: use when the whole batch is all clear.
- `wave`: use on the welcome screen.
- `blink`: idle animation every few seconds.
- `talking`: use while the checked line is spoken.

## 6. Client report generation contract

- One `ClientReport` per batch per language, `language` EN/AR, fields: `id, batch_id, language, body, status, created_at`.
- `ClientReport.status`: `DRAFT | OPENED | COPIED`.
- One `SupplierNote` per supplier that needs action, fields: `id, client_report_id, supplier_key, finding_ids, body`.
- Relationship: `Batch 1 ── * ClientReport 1 ── * SupplierNote`.
- Deterministic templates with placeholders from verified invoice/finding fields; final text passes the number guard.
- `wa.me` points to the client's finance contact and contains the URL-encoded client summary.
- User reviews and sends; Copy and `mailto:` are fallbacks. No automatic delivery.

## 7. Endpoint renames

| Old | New |
|---|---|
| `GET /batches/{id}/messages` | `GET /batches/{id}/report` |
| `POST /batches/{id}/messages/generate` | `POST /batches/{id}/report/generate` |

## 8. Delivery and build-plan adjustment

- Dec 5 teammate deliverable: **Report to client screen**, replacing “Supplier message screen”.
- The report must be generated in English and Arabic, grouped by supplier with forward-ready notes, and then opened in WhatsApp or copied.
- Deployment smoke test: generate both language versions, confirm each eligible supplier note is included, test the WhatsApp link to the client contact and Copy, without automatic sending.

## 9. Camera implementation decision

The prototype shows a live `getUserMedia` viewfinder and scan line. Use the live viewfinder for the demo, and fall back to a native camera picker (`<input type="file" accept="image/*" capture="environment">`) if mobile browser support is a problem.

## 10. Remaining details not settled by this addendum

This addendum does not define client-contact required/optional validation, the exact payload for report generation, the API mutation route for `OPENED`/`COPIED`, the report regeneration/versioning policy, or whether WhatsApp prefill should contain only `ClientReport.body` or concatenate supplier notes. Track these as open decisions; do not invent them silently.

The v0.2 technical design and client-report flow diagram illustrate a possible prefill that includes supplier-note text. Treat that composition as a proposal only; it does not resolve the open decision above.
