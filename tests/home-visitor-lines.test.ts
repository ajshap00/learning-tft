// The home page's "Free, no account needed." lines (components/home/VisitorLines.tsx):
// guests see them in the hero and the closing card; a signed-in visitor sees
// "saved to your account" in the hero and no line in the closing card. The
// session is mocked at its module boundary, so no database is touched.
import { createElement, Fragment, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ClosingNoteContent, HeroLineContent } from "@/components/home/VisitorLines";

const mocks = vi.hoisted(() => ({ getSessionUser: vi.fn() }));

vi.mock("@/lib/player/session", () => ({ getSessionUser: mocks.getSessionUser }));

const FREE = "Free, no account needed.";

/** Runs an async server part, then renders what it returned. */
async function render(part: () => Promise<ReactNode>) {
  return renderToStaticMarkup(createElement(Fragment, null, await part()));
}

describe("home visitor lines", () => {
  afterEach(() => mocks.getSessionUser.mockReset());

  it("shows a guest the free line in the hero and the closing card", async () => {
    mocks.getSessionUser.mockResolvedValue(null);
    const hero = await render(HeroLineContent);
    expect(hero).toContain(FREE);
    expect(hero).not.toContain("saved to your account");
    expect(await render(ClosingNoteContent)).toContain(FREE);
  });

  it("hides the free line from a signed-in visitor", async () => {
    mocks.getSessionUser.mockResolvedValue({ id: "u1", email: "someone@example.invalid" });
    const hero = await render(HeroLineContent);
    expect(hero).toContain("Your progress is saved to your account.");
    // The guest text stays only as an invisible, aria-hidden spacer that keeps the hero's height.
    // (the inline tick comes first, then the text)
    expect(hero).toMatch(/aria-hidden="true" class="invisible[^"]*">(<svg[\s\S]*?<\/svg>)?Free, no account needed\./);
    expect(await render(ClosingNoteContent)).toBe("");
  });

  it("keeps the guest lines when the session cannot be read", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.getSessionUser.mockRejectedValue(new Error("db down"));
    expect(await render(HeroLineContent)).not.toContain("saved to your account");
    expect(await render(ClosingNoteContent)).toContain(FREE);
    quiet.mockRestore();
  });
});
