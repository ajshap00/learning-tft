import { describe, expect, it } from "vitest";
import { parseRiotId } from "@/lib/riot/riotId";

describe("parseRiotId", () => {
  it("splits name and tag", () => {
    expect(parseRiotId("Player#NA1")).toEqual({ ok: true, gameName: "Player", tagLine: "NA1" });
  });

  it("keeps spaces inside the name and trims spaces around #", () => {
    expect(parseRiotId("  nice at pingpong  #  alex ")).toEqual({
      ok: true,
      gameName: "nice at pingpong",
      tagLine: "alex",
    });
  });

  it("accepts letters outside English", () => {
    expect(parseRiotId("Gömböc#ÉÜ1")).toMatchObject({ ok: true, gameName: "Gömböc" });
    expect(parseRiotId("플레이어#KR1")).toMatchObject({ ok: true, tagLine: "KR1" });
  });

  it.each([
    ["", "empty"],
    ["   ", "empty"],
    ["Player", "missing-tag"],
    ["Player#", "missing-tag"],
    ["#NA1", "missing-name"],
    ["a#b#c", "too-many-hashes"],
    ["ThisNameIsWayTooLong#NA1", "name-too-long"],
    ["Player#TOOLONG", "tag-too-long"],
    ["Player#N A", "tag-has-space"],
  ])("rejects %j as %s", (input, error) => {
    expect(parseRiotId(input)).toEqual({ ok: false, error, message: expect.any(String) });
  });
});
