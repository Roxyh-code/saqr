// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Card } from "@/components/ui/Card";
import { RiskBadge, StatusBadge, type RiskTone, type StatusTone } from "@/components/ui/StatusBadge";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Skeleton, Spinner } from "@/components/ui/Loading";

describe("surfaces and status", () => {
  it("renders both surface tones and preserves content", () => {
    render(<><Card>Default</Card><Card tone="accent">Accent</Card></>);
    expect(screen.getByText("Default")).toHaveClass("bg-surface");
    expect(screen.getByText("Accent")).toHaveClass("bg-surface-accent");
  });
  const risks: [RiskTone, string, string][] = [
    ["high", "High risk", "text-risk-high"],
    ["medium", "Medium risk", "text-risk-medium"],
    ["clear", "Clear", "text-risk-clear"],
  ];
  it.each(risks)("renders %s with visible label and semantic tone", (risk, label, token) => {
    render(<RiskBadge risk={risk} label={label} />);
    expect(screen.getByText(label)).toBeVisible();
    expect(screen.getByText(label)).toHaveClass(token);
  });
  const statuses: [StatusTone, string][] = [["processing", "Checking"], ["neutral", "Waiting"], ["failed", "Failed"], ["review", "Needs review"]];
  it.each(statuses)("renders %s with explicit visible label", (tone, label) => {
    render(<StatusBadge tone={tone} label={label} />);
    expect(screen.getByText(label)).toBeVisible();
  });
  it("exposes determinate progress and descriptive text", () => {
    render(<ProgressBar label="Processing" value={3} max={8} valueText="3 of 8" />);
    const progress = screen.getByRole("progressbar", { name: "Processing" });
    expect(progress).toHaveAttribute("value", "3");
    expect(progress).toHaveAttribute("max", "8");
    expect(progress).toHaveAttribute("aria-valuetext", "3 of 8");
    expect(screen.getByText("3 of 8")).toBeVisible();
  });
  it.each([[-1, 0], [101, 100]])("clamps %s to %s", (value, expected) => {
    render(<ProgressBar label="Processing" value={value} />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("value", String(expected));
  });
  it.each([NaN, Infinity])("renders invalid value %s as indeterminate", value => {
    render(<ProgressBar label="Processing" value={value} valueText="Unknown" />);
    expect(screen.getByRole("progressbar")).not.toHaveAttribute("value");
    expect(screen.getByRole("progressbar")).not.toHaveAttribute("aria-valuetext");
    expect(screen.queryByText("Unknown")).not.toBeInTheDocument();
  });
  it("renders invalid maximum as indeterminate", () => {
    render(<ProgressBar label="Processing" value={3} max={0} />);
    expect(screen.getByRole("progressbar")).not.toHaveAttribute("value");
  });
  it("exposes a visible loading status and hides decorative skeleton", () => {
    const { container } = render(<><Spinner label="Checking invoices" /><Skeleton className="test-skeleton" /></>);
    expect(screen.getByRole("status")).toHaveTextContent("Checking invoices");
    expect(container.querySelector(".test-skeleton")).toHaveAttribute("aria-hidden", "true");
  });
});
