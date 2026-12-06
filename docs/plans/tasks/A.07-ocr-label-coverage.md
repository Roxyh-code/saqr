# A.07 — Independent OCR label and layout coverage

Owner: Roxy (AI extraction). Status: In review; implementation CI passed (177 backend tests, reviewer-confirmed). Source: tested integration/live-demo at eecd203. Base: canonical main 08f65b2.

Scope: role-anchored amount aliases, explicit AED labels, unique geometrically aligned split OCR rows, ambiguity rejection, exact five/six-column header layouts. Preserve confidence thresholds and current R2 readiness semantics. Regression tests cover split currency labels and competing amounts. No changes to worker, VAT rule engine, persistence, API DTO, UI, or shared PLAN.md. Ibrahim's I.04/I.05 branch e98b6fe has no overlapping field_alignment changes. Partial R2 findings from #62 require joint contract review after I.04/I.05 land; do not transplant the local bridge. Full uploaded-invoice coverage and physical device validation remain pending.

## Review evidence
Fork implementation head `00b5fe2`: CI success; Collaboration Guard and Dependency Review passed. Ibrahim reviewed upstream #22 and reported 177 backend tests passing, no critical blocker. This documentation-only update requires fresh checks. Ambiguity guards unchanged. Merge #22 before #21, then revalidate golden OCR against updated main.
