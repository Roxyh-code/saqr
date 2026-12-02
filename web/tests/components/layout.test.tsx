// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppShell } from "@/components/layout/AppShell";
import { AppHeader } from "@/components/layout/AppHeader";
import { LocaleBoundary, type UiLocale } from "@/components/layout/LocaleBoundary";
import { SkipLink } from "@/components/layout/SkipLink";

describe("layout and accessibility", () => {
  it("exposes a single main landmark and matching skip target", () => {
    render(<AppShell header={<><SkipLink label="Skip to content" /><AppHeader actions={<button>Settings</button>} /></>} footer="Footer"><h1>Invoices</h1></AppShell>);
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
    expect(screen.getByRole("main")).toHaveAttribute("tabindex", "-1");
    expect(screen.getByRole("link", { name: "Skip to content" })).toHaveAttribute("href", "#main-content");
    expect(screen.getByRole("banner")).toHaveTextContent("Saqr.");
    expect(screen.getByRole("button", { name: "Settings" })).toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toHaveTextContent("Footer");
  });
  it("omits optional landmarks when no content is supplied", () => {
    render(<AppShell>Content</AppShell>);
    expect(screen.queryByRole("banner")).not.toBeInTheDocument();
    expect(screen.queryByRole("contentinfo")).not.toBeInTheDocument();
  });
  const locales: [UiLocale, string][] = [["en", "ltr"], ["ar", "rtl"]];
  it.each(locales)("sets %s language and %s direction", (locale, direction) => {
    render(<LocaleBoundary locale={locale}><span>Content</span></LocaleBoundary>);
    const region = screen.getByText("Content").parentElement;
    expect(region).toHaveAttribute("lang", locale);
    expect(region).toHaveAttribute("dir", direction);
  });
});
