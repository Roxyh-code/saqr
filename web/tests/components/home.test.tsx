// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import Home from "@/app/page";

it("renders the branded placeholder without misleading business actions", () => {
  render(<Home />);
  expect(screen.getByRole("heading", { name: "Saqr" })).toBeVisible();
  expect(screen.getByRole("main")).toHaveTextContent("under development");
  expect(screen.queryByRole("link", { name: "Deploy Now" })).not.toBeInTheDocument();
});
