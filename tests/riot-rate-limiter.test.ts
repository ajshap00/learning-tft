import { describe, expect, it } from "vitest";
import { RATE_LIMIT_WINDOWS } from "@/config/riot";
import { RiotRateLimitedError } from "@/lib/riot/errors";
import { RateLimiter } from "@/lib/riot/rateLimiter";
import { createFakeClock } from "./helpers/fakeClock";

function setup(maxWaitMs = 10_000) {
  const clock = createFakeClock();
  const limiter = new RateLimiter({ windows: RATE_LIMIT_WINDOWS, maxWaitMs, clock });
  return { clock, limiter };
}

describe("RateLimiter", () => {
  it("lets a burst of 20 through at once, then waits for the 1-second window", async () => {
    const { clock, limiter } = setup();
    const grantedAt: number[] = [];
    await Promise.all(
      Array.from({ length: 25 }, () => limiter.acquire().then(() => grantedAt.push(clock.now()))),
    );
    expect(grantedAt.slice(0, 20).every((t) => t === 0)).toBe(true);
    expect(grantedAt.slice(20).every((t) => t === 1_000)).toBe(true);
  });

  it("allows at most 100 requests in any 2 minutes", async () => {
    const { clock, limiter } = setup(200_000);
    const grantedAt: number[] = [];
    for (let i = 0; i < 101; i++) {
      await limiter.acquire();
      grantedAt.push(clock.now());
    }
    expect(grantedAt[99]).toBe(4_000);
    // The 101st must wait until the first request leaves the 2-minute window.
    expect(grantedAt[100]).toBe(120_000);
    const inFirstWindow = grantedAt.filter((t) => t < 120_000).length;
    expect(inFirstWindow).toBe(100);
  });

  it("keeps the order requests were made in", async () => {
    const { limiter } = setup();
    const order: number[] = [];
    await Promise.all(
      Array.from({ length: 45 }, (_, i) => limiter.acquire().then(() => order.push(i))),
    );
    expect(order).toEqual(Array.from({ length: 45 }, (_, i) => i));
  });

  it("gives up with a rate-limited error instead of waiting past the maximum", async () => {
    const { clock, limiter } = setup(10_000);
    for (let i = 0; i < 100; i++) await limiter.acquire();
    expect(clock.now()).toBe(4_000);

    const error = await limiter.acquire().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RiotRateLimitedError);
    expect((error as RiotRateLimitedError).retryAfterSeconds).toBe(116);
    // It did not sleep for the long wait.
    expect(clock.now()).toBe(4_000);
  });

  it("keeps working after a request gave up", async () => {
    const { clock, limiter } = setup(10_000);
    for (let i = 0; i < 100; i++) await limiter.acquire();
    await expect(limiter.acquire()).rejects.toBeInstanceOf(RiotRateLimitedError);
    clock.advance(120_000);
    await expect(limiter.acquire()).resolves.toBeUndefined();
  });

  it("pauses every request after pauseFor (used for Retry-After)", async () => {
    const { clock, limiter } = setup();
    await limiter.acquire();
    limiter.pauseFor(3_000);
    await limiter.acquire();
    expect(clock.now()).toBe(3_000);
  });

  it("gives up at once when a pause is longer than the maximum wait", async () => {
    const { limiter } = setup(10_000);
    limiter.pauseFor(30_000);
    const error = await limiter.acquire().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RiotRateLimitedError);
    expect((error as RiotRateLimitedError).retryAfterSeconds).toBe(30);
  });
});
