// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Home from "@/app/page";
import { QueryProvider } from "@/components/providers/QueryProvider";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
function renderHome() { return render(<QueryProvider><Home /></QueryProvider>); }

describe("Welcome screen", () => {
  it("renders the approved welcome content and one main landmark", () => {
    renderHome();
    expect(screen.getByText("Saqr.", { exact: true })).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: "One wrong digit. Thousands lost." })).toBeVisible();
    expect(screen.getByText("Hi, I'm Saqr. I check your invoices before the tax office does.")).toBeVisible();
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.queryByText("The product experience is under development.")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Deploy Now" })).not.toBeInTheDocument();
  });

  it("links to client setup and enables the demo action", () => {
    renderHome();
    expect(screen.getByRole("link", { name: "Start scanning" })).toHaveAttribute("href", "/clients");
    const demo = screen.getByRole("button", { name: "Try demo batch" });
    expect(demo).toBeEnabled();
    expect(screen.queryByText(/coming next/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Try demo batch" })).not.toBeInTheDocument();
  });

  it("provides a skip link and hides decorative character art from assistive technology", () => {
    renderHome();
    const main = screen.getByRole("main");
    expect(main).toHaveAttribute("id", "main-content");
    expect(main).toHaveAttribute("tabindex", "-1");
    expect(screen.getByRole("link", { name: "Skip to main content" })).toHaveAttribute("href", "#main-content");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});

describe("Welcome visual composition", () => {
  it("highlights the approved keyword and keeps example verdicts decorative", () => {
    const { container } = renderHome();
    expect(screen.getByRole("heading", { level: 1 }).querySelector("em")).toHaveTextContent("digit.");
    const stage = container.querySelector("[data-saqr-stage]");
    expect(stage).toHaveAttribute("aria-hidden", "true");
    expect(stage?.querySelectorAll("[data-sticker]")).toHaveLength(3);
    expect(stage).toHaveTextContent("Example checks");
    expect(stage).toHaveTextContent("TRN valid");
    expect(stage).toHaveTextContent("VAT off by 1 AED");
    expect(stage).toHaveTextContent("Duplicate?");
  });

  it("does not pretend language switching is implemented", () => {
    renderHome();
    const language = screen.getByRole("button", { name: "Language: English" });
    expect(language).toBeDisabled();
    expect(language).toHaveAccessibleDescription("Language switching is not available");
  });
});
