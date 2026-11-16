// The home page's step 3 (components/home/Steps.tsx): a signed-in invited
// tester (on RIOT_TESTERS) gets "Play and improve" with the example report
// card and the Riot ID link; everyone else gets "Plan your first game". The
// session is mocked at its module boundary, so no database is touched.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TesterStepThree } from "@/components/home/Steps";
import { getLesson, TRACK_IDS } from "@/lib/lessons";

const mocks = vi.hoisted(() => ({ getSessionUser: vi.fn() }));

vi.mock("@/lib/player/session", () => ({ getSessionUser: mocks.getSessionUser }));

const TESTER = "tester@example.invalid";
const lesson = getLesson(TRACK_IDS[0], "first-game-plan");

/** Runs the async server part, then renders what it returned. */
async function renderStepThree() {
  const element = await TesterStepThree({ lesson });
  return renderToStaticMarkup(createElement("div", null, element));
}

describe("home step 3", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    mocks.getSessionUser.mockReset();
  });

  it("finds the plan lesson it links to", () => {
    expect(lesson).toBeDefined();
  });

  it("shows a signed-in tester the coaching step and the example report card", async () => {
    vi.stubEnv("RIOT_TESTERS", `someone@example.invalid, ${TESTER.toUpperCase()}`);
    mocks.getSessionUser.mockResolvedValue({ id: "u1", email: TESTER });
    const html = await renderStepThree();
    expect(html).toContain("Play and improve");
    expect(html).toContain("Link your Riot ID");
    expect(html).toContain('href="/link"');
    expect(html).toContain("Test results");
    expect(html).toContain("Coaching grade");
    expect(html).not.toContain("Plan your first game");
  });

  it.each([
    ["a signed-in non-tester", { id: "u2", email: "other@example.invalid" }],
    ["a guest", null],
  ])("shows %s the first-game plan", async (_who, user) => {
    vi.stubEnv("RIOT_TESTERS", TESTER);
    mocks.getSessionUser.mockResolvedValue(user);
    const html = await renderStepThree();
    expect(html).toContain("Plan your first game");
    expect(html).toContain("Open the game plan");
    expect(html).not.toContain("Play and improve");
    expect(html).not.toContain("Link your Riot ID");
    expect(html).not.toContain("Test results");
  });

  it("shows nobody the coaching step when RIOT_TESTERS is empty", async () => {
    vi.stubEnv("RIOT_TESTERS", "");
    mocks.getSessionUser.mockResolvedValue({ id: "u1", email: TESTER });
    expect(await renderStepThree()).toContain("Plan your first game");
  });
});
