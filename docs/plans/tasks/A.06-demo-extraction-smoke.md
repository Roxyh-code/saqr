# A.06 — Demo extraction smoke (narrow golden slice)

Owner Roxy · P0 demo · Status: Implementing

Goal: prove the extraction → independent OCR → reliability gate → confirmed VAT geometry on two generated single-page synthetic invoices (AED 150.00 subtotal, 5% VAT; correct 7.50 vs deliberately printed 7.00). Actual printed amounts must be retained; a faithful wrong amount is eligible for R2, not repaired. The CLI compares only explicit golden expectations, not production tax rules. No DB/API/worker changes, no real invoice upload, no user data, no automatic sharing. Ibrahim owns I.04/I.05 production VAT rules and worker, currently not implemented on canonical main. Do not duplicate or bypass them.

Acceptance: reproducible PNG fixtures, generate-only mode, local Tesseract gate using known fixture values explicitly labelled oracle (not AI), opt-in live OpenAI transport with configured model and credential, bounded reads, strict financial/line comparisons, confirmed VAT box, sanitized JSON and nonzero failure exit. Unit tests use injected fakes; actual model test and final app integration separate. Live mode sends synthetic generated image only; no arbitrary input path. No secret committed or printed. Do not claim actual provider verification from mocked tests.

Preflight: latest canonical/fork main d3d7883; no planned overlaps with upstream #16 and fork #58/#59; independent fork-only PR, no upstream handoff until approved. Local container Tesseract observed same header/data/subtotal paragraph on tuned fixture, exact final implementation CI and live provider run pending.
