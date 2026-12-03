import type { Page } from "@playwright/test";

/**
 * Layout audit for docs/25-visual-language.md §9.
 * Reports overlapping text/artwork, stickers covering the character's face, clipped boxes,
 * wrapped single-line labels and horizontal page overflow. Returns an empty list when clean.
 *
 * Markup conventions:
 * - `svg[data-mood]` or `[data-saqr-art]`: character artwork (face = central 50% × top 15–60%).
 * - `[data-sticker]`: verdict sticker; may tuck under the character's edge, never its face.
 * - `[data-floating]`: intentional overlay (floating dock, bottom sheet); excluded from overlap checks.
 * - `[data-stack]`: intentionally overlapping group (avatar stack); excluded.
 * - `[data-scroll-row]`: horizontally scrolling chip row; excluded from clipping checks.
 */
export async function auditLayout(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const issues: string[] = [];
    const visible = (el: Element) => {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none" && el.closest("[hidden]") === null;
    };
    const describe = (el: Element) => (el.textContent?.trim() || el.getAttribute("class") || el.tagName).slice(0, 30);
    const root = document.body;

    for (const el of root.querySelectorAll("*")) {
      if (!(el instanceof HTMLElement) || !visible(el) || el.closest("svg,[data-scroll-row],.sr-only")) continue;
      const overflowX = getComputedStyle(el).overflowX;
      if (overflowX !== "visible" && el.scrollWidth > el.clientWidth + 1) issues.push(`clipped: ${describe(el)}`);
    }

    const textLeaves = [...root.querySelectorAll("h1,h2,h3,p,span,b,strong,small,em,label,button,a,div,li,dd,dt")].filter((el) =>
      visible(el) &&
      !el.closest("svg,[data-sticker],[data-floating],[data-stack],.sr-only") &&
      [...el.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim()));
    const art = [...root.querySelectorAll("svg[data-mood],[data-saqr-art]")].filter(visible);
    const stickers = [...root.querySelectorAll("[data-sticker]")].filter(visible);
    const items = [...textLeaves, ...art, ...stickers];
    const intersects = (a: DOMRect, b: { left: number; right: number; top: number; bottom: number }) =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2;

    for (let i = 0; i < items.length; i += 1) {
      for (let j = i + 1; j < items.length; j += 1) {
        const a = items[i];
        const b = items[j];
        if (a.contains(b) || b.contains(a)) continue;
        const ra = a.getBoundingClientRect();
        const rb = b.getBoundingClientRect();
        if (!intersects(ra, rb)) continue;
        const sticker = stickers.includes(a) ? a : stickers.includes(b) ? b : null;
        const figure = art.includes(a) ? a : art.includes(b) ? b : null;
        if (sticker && figure) {
          const f = figure.getBoundingClientRect();
          const face = { left: f.left + f.width * 0.25, right: f.right - f.width * 0.25, top: f.top + f.height * 0.15, bottom: f.top + f.height * 0.6 };
          if (intersects(sticker.getBoundingClientRect(), face)) issues.push(`sticker covers character face: ${describe(sticker)}`);
          continue;
        }
        if (art.includes(a) && art.includes(b)) continue;
        issues.push(`overlap: "${describe(a)}" × "${describe(b)}"`);
      }
    }

    for (const el of root.querySelectorAll("button,[role=button],[data-sticker],[data-pill],[data-single-line]")) {
      if (!visible(el)) continue;
      const lines = new Set<number>();
      for (const node of el.childNodes) {
        if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const rect of range.getClientRects()) lines.add(Math.round(rect.top / 4));
      }
      if (lines.size > 1) issues.push(`label wraps: ${describe(el)}`);
    }

    const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    if (overflow > 1) issues.push(`page overflows horizontally by ${overflow}px`);
    return [...new Set(issues)];
  });
}

export const AUDIT_WIDTHS = [320, 360, 390, 430] as const;
