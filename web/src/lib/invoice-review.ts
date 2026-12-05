import type { FieldBox, Finding, InvoiceDetail, InvoicePage } from "./api/contracts";

export function pageDimensionsMatch(page: InvoicePage, width: number, height: number) {
  return width === page.width_px && height === page.height_px && width > 0 && height > 0;
}

export function findingPage(finding: Finding): number | null {
  if (finding.status !== "OPEN") return null;
  const pages = finding.boxes.map(box => box.page);
  return pages.length ? Math.min(...pages) : null;
}

/** Coordinates are relative to the original full canonical raster; no guessed locations. */
export function overlaysForPage(invoice: InvoiceDetail, pageIndex: number): { finding: Finding; box: FieldBox }[] {
  if (!invoice.pages?.some(page => page.page_index === pageIndex)) return [];
  if (invoice.status !== "READY" && invoice.status !== "NEEDS_MANUAL_REVIEW") return [];
  return invoice.findings.filter(finding => finding.status === "OPEN"
    && (invoice.status === "READY" || finding.partial_verified === true)).flatMap(finding =>
    finding.boxes.filter(box => box.page === pageIndex && finding.field_key !== null
      && (box.field_key === undefined || box.field_key === finding.field_key))
      .map(box => ({ finding, box })));
}
