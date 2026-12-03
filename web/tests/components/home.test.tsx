// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Home from "@/app/page";

describe("Welcome screen", () => {
  it("renders the approved welcome content and one main landmark", () => {
    render(<Home />);
    expect(screen.getByText("Saqr.", { exact: true })).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: "One wrong digit. Thousands lost." })).toBeVisible();
    expect(screen.getByText("Hi, I'm Saqr. I check your invoices before the tax office does.")).toBeVisible();
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.queryByText("The product experience is under development.")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Deploy Now" })).not.toBeInTheDocument();
  });

  it("explains unavailable entry points without dead links or fake success", () => {
    render(<Home />);
    const scan = screen.getByRole("button", { name: "Start scanning" });
    const demo = screen.getByRole("button", { name: "Try demo batch" });
    for (const control of [scan, demo]) {
      expect(control).toBeDisabled();
      expect(control).toHaveAccessibleDescription(/coming next/i);
    }
    expect(screen.queryByRole("link", { name: "Start scanning" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Try demo batch" })).not.toBeInTheDocument();
  });

  it("provides a skip link and hides decorative character art from assistive technology", () => {
    render(<Home />);
    const main = screen.getByRole("main");
    expect(main).toHaveAttribute("id", "main-content");
    expect(main).toHaveAttribute("tabindex", "-1");
    expect(screen.getByRole("link", { name: "Skip to main content" })).toHaveAttribute("href", "#main-content");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});
