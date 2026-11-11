import { afterEach, describe, expect, it, vi } from "vitest";
import { getRiotClient } from "@/lib/riot";
import { RiotKeyError } from "@/lib/riot/errors";

describe("getRiotClient", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("refuses to build a client without a key", () => {
    vi.stubEnv("RIOT_API_KEY", "");
    expect(() => getRiotClient()).toThrow(RiotKeyError);
  });

  it("builds a client when the key is set", () => {
    vi.stubEnv("RIOT_API_KEY", "RGAPI-test");
    const client = getRiotClient();
    expect(typeof client.getMatch).toBe("function");
  });
});
