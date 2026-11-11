import { describe, expect, it } from "vitest";
import pkg from "@/package.json";

describe("smoke", () => {
  it("resolves the @/ alias and JSON imports", () => {
    expect(pkg.name).toBe("learning-tft");
  });
});
