// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button, IconButton } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";

describe("shared controls", () => {
  it("uses button type by default and invokes the handler on activation", async () => {
    const user = userEvent.setup();
    const click = vi.fn();
    render(<Button onClick={click}>Scan</Button>);
    const button = screen.getByRole("button", { name: "Scan" });
    expect(button).toHaveAttribute("type", "button");
    await user.click(button);
    expect(click).toHaveBeenCalledTimes(1);
  });
  it("does not invoke a disabled button", async () => {
    const user = userEvent.setup();
    const click = vi.fn();
    render(<Button disabled onClick={click}>Scan</Button>);
    const button = screen.getByRole("button", { name: "Scan" });
    expect(button).toBeDisabled();
    await user.click(button);
    expect(click).not.toHaveBeenCalled();
  });
  it("supports explicit submit and keyboard activation", async () => {
    const user = userEvent.setup();
    const click = vi.fn();
    render(<Button type="submit" onClick={click}>Continue</Button>);
    const button = screen.getByRole("button", { name: "Continue" });
    expect(button).toHaveAttribute("type", "submit");
    await user.tab();
    expect(button).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(click).toHaveBeenCalledTimes(1);
  });
  it("labels icon-only controls", () => {
    render(<IconButton aria-label="Close"><span aria-hidden="true">×</span></IconButton>);
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  });
  it("associates a label and supports typing", async () => {
    const user = userEvent.setup();
    render(<TextField id="client" label="Client name" hint="Example only" />);
    const input = screen.getByRole("textbox", { name: "Client name" });
    await user.type(input, "Example LLC");
    expect(input).toHaveValue("Example LLC");
    expect(input).toHaveAccessibleDescription("Example only");
  });
  it("exposes errors and preserves additional descriptions", () => {
    render(<><p id="external">Required field</p><TextField id="email" label="Email" hint="Work address" error="Invalid email" aria-describedby="external" /></>);
    const input = screen.getByRole("textbox", { name: "Email" });
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Required field Work address Invalid email");
  });
  it("does not accept input while disabled", async () => {
    const user = userEvent.setup();
    render(<TextField id="client" label="Client name" disabled defaultValue="Existing" />);
    const input = screen.getByRole("textbox", { name: "Client name" });
    expect(input).toBeDisabled();
    await user.type(input, "More");
    expect(input).toHaveValue("Existing");
  });
});
