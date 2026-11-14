// Riot access (docs/technical-spec.md, "Riot access"): only the emails on the
// server-only RIOT_TESTERS list may use the features powered by the Riot API
// key. canUseRiot's matching, then every Riot route answering a guest and a
// signed-in non-tester with 403 before it touches Riot or the database, then
// a scan that every app file reaching Riot code or Riot data goes through the gate.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { canUseRiot, riotTesterEmails } from "@/lib/access/riot-testers";
import { logKeyProblem } from "@/lib/riot/errors";

const mocks = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  getCurrentPlayer: vi.fn(),
  getRiotClient: vi.fn(),
  getPrisma: vi.fn(),
}));

vi.mock("@/lib/player/session", () => ({
  getSessionUser: mocks.getSessionUser,
  getCurrentPlayer: mocks.getCurrentPlayer,
}));
vi.mock("@/lib/riot", () => ({
  getRiotClient: mocks.getRiotClient,
  getNameCache: vi.fn(),
  publicRiotError: vi.fn(),
  isRiotError: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ getPrisma: mocks.getPrisma }));

describe("canUseRiot", () => {
  it("matches an email on the list in any case, with spaces around entries", () => {
    const list = " Owner@Example.com , tester@example.org";
    expect(canUseRiot({ email: "owner@example.com" }, list)).toBe(true);
    expect(canUseRiot({ email: "OWNER@EXAMPLE.COM" }, list)).toBe(true);
    expect(canUseRiot({ email: "  tester@example.org " }, list)).toBe(true);
  });

  it("refuses an email that is not on the list, or only part of one", () => {
    const list = "owner@example.com";
    expect(canUseRiot({ email: "other@example.com" }, list)).toBe(false);
    expect(canUseRiot({ email: "owner@example" }, list)).toBe(false);
    expect(canUseRiot({ email: "xowner@example.com" }, list)).toBe(false);
  });

  it("fails closed when the list is missing, empty or only commas and spaces", () => {
    for (const list of [undefined, "", "   ", ",", " , ,, "]) {
      expect(canUseRiot({ email: "owner@example.com" }, list), String(list)).toBe(false);
      expect(riotTesterEmails(list).size, String(list)).toBe(0);
    }
  });

  it("refuses guests and users without an email, even with empty entries on the list", () => {
    const list = "owner@example.com,,";
    expect(canUseRiot(null, list)).toBe(false);
    expect(canUseRiot(undefined, list)).toBe(false);
    expect(canUseRiot({ email: null }, list)).toBe(false);
    expect(canUseRiot({ email: "" }, list)).toBe(false);
    expect(canUseRiot({ email: "   " }, list)).toBe(false);
  });

  it("reads RIOT_TESTERS from the environment at call time", () => {
    vi.stubEnv("RIOT_TESTERS", "");
    expect(canUseRiot({ email: "owner@example.com" })).toBe(false);
    vi.stubEnv("RIOT_TESTERS", "owner@example.com");
    expect(canUseRiot({ email: "Owner@example.com" })).toBe(true);
    vi.unstubAllEnvs();
  });
});

describe("Riot routes refuse guests and non-testers", () => {
  const TESTER = "tester@example.com";
  const params = (id: string) => ({ params: Promise.resolve({ id }) });
  const jsonPost = (body: unknown) =>
    new Request("http://localhost/api/riot/link", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });

  /** Every route that calls Riot or returns Riot data, called the way Next calls it. */
  const routes: { name: string; call: () => Promise<Response> }[] = [
    {
      name: "POST /api/riot/link (lookup)",
      call: async () => (await import("@/app/api/riot/link/route")).POST(jsonPost({ riotId: "Name#NA1", action: "lookup" })),
    },
    {
      name: "POST /api/riot/link (save)",
      call: async () => (await import("@/app/api/riot/link/route")).POST(jsonPost({ riotId: "Name#NA1", action: "save" })),
    },
    { name: "POST /api/matches/sync", call: async () => (await import("@/app/api/matches/sync/route")).POST() },
    { name: "GET /api/matches", call: async () => (await import("@/app/api/matches/route")).GET() },
    {
      name: "GET /api/matches/[id]",
      call: async () =>
        (await import("@/app/api/matches/[id]/route")).GET(new Request("http://localhost"), params("NA1_5412345678") as never),
    },
    {
      name: "GET /api/matches/[id]/lobby",
      call: async () =>
        (await import("@/app/api/matches/[id]/lobby/route")).GET(
          new Request("http://localhost"),
          params("NA1_5412345678") as never,
        ),
    },
  ];

  beforeEach(() => {
    vi.stubEnv("RIOT_TESTERS", TESTER);
    vi.clearAllMocks();
    // A linked player, so a missing gate would go on to Riot or the database.
    const player = {
      userId: "11111111-1111-4111-8111-111111111111",
      signedIn: false,
      riotAccount: { puuid: "p", gameName: "Name", tagLine: "NA1", region: "americas", lastSyncAt: null },
    };
    mocks.getCurrentPlayer.mockResolvedValue(player);
    mocks.getRiotClient.mockImplementation(() => {
      throw new Error("Riot must not be called");
    });
    mocks.getPrisma.mockImplementation(() => {
      throw new Error("The database must not be read");
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  for (const route of routes) {
    it(`${route.name}: a guest gets 403 and nothing is looked up`, async () => {
      mocks.getSessionUser.mockResolvedValue(null);
      const response = await route.call();
      expect(response.status).toBe(403);
      expect((await response.json()).error.code).toBe("riot-private-test");
      expect(mocks.getRiotClient).not.toHaveBeenCalled();
      expect(mocks.getPrisma).not.toHaveBeenCalled();
      expect(mocks.getCurrentPlayer).not.toHaveBeenCalled();
    });

    it(`${route.name}: a signed-in non-tester gets 403 and nothing is looked up`, async () => {
      mocks.getSessionUser.mockResolvedValue({ id: "22222222-2222-4222-8222-222222222222", email: "someone@example.com" });
      const response = await route.call();
      expect(response.status).toBe(403);
      expect((await response.json()).error.code).toBe("riot-private-test");
      expect(mocks.getRiotClient).not.toHaveBeenCalled();
      expect(mocks.getPrisma).not.toHaveBeenCalled();
      expect(mocks.getCurrentPlayer).not.toHaveBeenCalled();
    });
  }

  it("a signed-in non-tester gets 403 when RIOT_TESTERS is unset", async () => {
    vi.stubEnv("RIOT_TESTERS", undefined);
    mocks.getSessionUser.mockResolvedValue({ id: "22222222-2222-4222-8222-222222222222", email: TESTER });
    const response = await routes[0].call();
    expect(response.status).toBe(403);
  });

  it("a tester passes the gate (a bad body then answers 400, not 403)", async () => {
    mocks.getSessionUser.mockResolvedValue({ id: "33333333-3333-4333-8333-333333333333", email: "Tester@Example.com" });
    const { POST } = await import("@/app/api/riot/link/route");
    const response = await POST(jsonPost({ riotId: "Name#NA1", action: "nope" }));
    expect(response.status).toBe(400);
  });
});

describe("every app file that reaches Riot goes through the gate", () => {
  const root = path.resolve(__dirname, "..");
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return files(full);
      return /\.(ts|tsx)$/.test(entry.name) ? [full] : [];
    });
  /** Riot client, Riot-derived match data, or the player's stored Riot account. */
  const REACHES_RIOT = /@\/lib\/riot["/]|@\/lib\/matches\/|riotAccount/;
  const GATED = /@\/lib\/access\/riot-(gate|testers)/;
  /**
   * Allowed without the gate, and why:
   * - DELETE /api/account deletes data and returns only whether it did (decision: deletion works for everyone).
   */
  const EXEMPT = new Set(["app/api/account/route.ts"]);

  it("finds the Riot routes and pages it is meant to guard", () => {
    const reaching = files(path.join(root, "app"))
      .map((f) => path.relative(root, f).split(path.sep).join("/"))
      .filter((f) => REACHES_RIOT.test(readFileSync(path.join(root, f), "utf8")));
    expect(reaching).toEqual(
      expect.arrayContaining([
        "app/api/riot/link/route.ts",
        "app/api/matches/sync/route.ts",
        "app/(app)/(player)/matches/page.tsx",
        "app/(app)/(player)/matches/[id]/page.tsx",
      ]),
    );
    const ungated = reaching.filter((f) => !EXEMPT.has(f) && !GATED.test(readFileSync(path.join(root, f), "utf8")));
    expect(ungated).toEqual([]);
  });
});

describe("logKeyProblem", () => {
  it("logs at most once per interval and never more than the reason", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const start = 10 ** 15;
    expect(logKeyProblem("Riot answered 401.", 60_000, start)).toBe(true);
    expect(logKeyProblem("Riot answered 401.", 60_000, start + 1_000)).toBe(false);
    expect(logKeyProblem("Riot answered 403.", 60_000, start + 61_000)).toBe(true);
    expect(spy).toHaveBeenCalledTimes(2);
    for (const [line] of spy.mock.calls) expect(String(line)).not.toMatch(/RGAPI-/);
    spy.mockRestore();
  });
});
