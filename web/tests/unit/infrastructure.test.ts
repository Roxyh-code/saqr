import { describe, expect, it } from "vitest";

describe("test runner", () => {
  it("runs in the Node environment", () => {
    expect(typeof document).toBe("undefined");
  });
});
