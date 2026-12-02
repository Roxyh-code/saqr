# 03 — Frontend and product experience

> Source: Saqr Technical Design Document v0.1, §5, pp.8–9; PRD/concept visual guidance.

## Screen responsibilities

| Screen | Primary UI | Data needed |
|---|---|---|
| Welcome | Start scanning; Try demo batch | Client context/name and create-batch response |
| Scan | Camera, PDF upload, upload queue, invoice progress, optional animated scan line | Batch ID, upload status, processing status |
| Invoice detail | Original invoice, field boxes, risk label, issue summary, rule/source detail, “How Saqr checked” trace and Saqr line | Invoice DTO, findings, boxes, facts, trace, locale and mood |
| Batch results | Risk-sorted list, filters, progress, at-risk total | Batch summary, invoice statuses, severities and totals |
| Supplier message | One draft per supplier, EN/AR choice, WhatsApp/copy/email actions | Verified supplier grouping and approved templates |

## Suggested frontend structure

This is a proposed structure from the design document, not a requirement to restructure an existing codebase.

```text
web/src/
  app/
    page.tsx
    batches/[batchId]/page.tsx
    invoices/[invoiceId]/page.tsx
    batches/[batchId]/messages/page.tsx
  components/
    saqr/Saqr.tsx
    invoice/InvoiceViewer.tsx
    invoice/FieldOverlay.tsx
    batch/RiskCounter.tsx
    batch/ProcessingStatus.tsx
    messages/SupplierMessageCard.tsx
  lib/
    api-client.ts
    types.ts
    format-money.ts
    locale.ts
```

## Client-state and refresh behaviour

- **Server state:** batches, invoices, findings and traces belong in a query cache. TanStack Query is suggested but not mandated by the PRD.
- Invalidate/refetch after upload, finding acceptance or message edits.
- **Transient local state:** camera permission, selected files, active invoice, language choice, expanded trace group and animation state.
- Poll batch summary only while at least one invoice is non-terminal. Stop after all invoices are `READY`, `NEEDS_MANUAL_REVIEW` or `FAILED`.
- The VAT-at-risk counter displays the API-computed amount. The browser may animate the value transition but must not calculate legal/risk totals.

## Saqr component contract

Example usage:

```tsx
<Saqr mood="alarmed" talking size={128} />
```

Conceptual props:

```ts
type SaqrMood = "calm" | "thinking" | "suspicious" | "alarmed";

interface SaqrProps {
  mood: SaqrMood;
  talking?: boolean;
  size?: number;
  line: string; // checked, localized line supplied by trusted API/UI state
}
```

| Mood | Trigger | Motion/presentation |
|---|---|---|
| Calm | Welcome screen or invoice passes all rules | Slow breathing bob; nod on pass; green check |
| Thinking | Extraction or agent is running | Head tilt; three bouncing dots |
| Suspicious | Worst finding is MEDIUM | Leans in; eyes narrow; amber field marker |
| Alarmed | Any HIGH finding | Feathers up; quick shake; short swoop toward a confirmed box |
| Talking overlay | While checked voice line plays | Mouth-open/mouth-closed frame synchronized with audio |

### Character artwork and animation

- Use one approved original 3D clay-style falcon base image.
- Mood variants should be transparent PNGs aligned to the same body position; include mouth-open frame for talking.
- Mood changes cross-fade in approximately 200 ms.
- The drawn falcon in the prototype is a placeholder, not final artwork.
- Saqr's mood visualizes deterministic invoice status; it is not an independent tax judgement.

## Field-overlay coordinate contract

- Store boxes in normalized page coordinates: `x`, `y`, `width`, `height` each relative to the page, in the 0.0–1.0 range.
- Include `page` index and `field_key` with each box.
- For PDFs, use one consistent page-rendering strategy; OCR and UI overlay must use matching page dimensions.
- Normalize candidate text before matching: Unicode normalization, digit conversion, whitespace collapse and punctuation cleanup. Preserve the original displayed value.
- If the match is partial, ambiguous, multiple, or below configured confidence, return no box. The textual finding remains visible.

## Visual system and copy

- Background: sand `#F7EEDF`.
- Soft teal surfaces: `#BFE3DC`.
- Dark teal pill buttons: `#123B3A`.
- Font: Plus Jakarta Sans.
- Generous whitespace; avoid heavy borders.
- Risk colours: red HIGH, amber MEDIUM, green CLEAR, always paired with an explicit label.
- WhatsApp actions use WhatsApp green.
- Saqr lines: plain language, under 20 words, explain the problem and the next action.
- Include a persistent disclaimer that findings are flags for review, not tax advice.

## Accessibility requirements

- Never convey risk by colour alone; include text labels.
- Label camera and upload controls.
- Saqr's spoken text remains visible and readable.
- Make Arabic/English language selection explicit; preserve RTL behaviour for Arabic screens and content.

## Data ownership reminders

- UI does not calculate or override VAT amounts, risk totals, rule outcomes or numeric claims.
- UI only renders confirmed OCR boxes returned by the API.
- UI only displays the final checked Saqr sentence; it must not render rejected raw model output.
