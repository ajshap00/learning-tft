import { RiotRateLimitedError } from "./errors";

export type LimitWindow = { readonly limit: number; readonly windowMs: number };

export type Clock = {
  now: () => number;
  sleep: (ms: number) => Promise<void>;
};

export const systemClock: Clock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

type RateLimiterOptions = {
  windows: readonly LimitWindow[];
  /** Longest one request may wait. Past this, acquire() throws instead of hanging. */
  maxWaitMs: number;
  clock?: Clock;
};

/**
 * Sliding-window rate limiter. Every Riot request calls acquire() first.
 * Requests are let through one at a time, in the order they asked, so a long
 * sync cannot be overtaken and starved by later requests.
 */
export class RateLimiter {
  private readonly windows: readonly LimitWindow[];
  private readonly maxWaitMs: number;
  private readonly clock: Clock;
  private readonly longestWindowMs: number;
  /** Times (ms) of requests let through, oldest first. */
  private granted: number[] = [];
  private pausedUntil = 0;
  private tail: Promise<void> = Promise.resolve();

  constructor({ windows, maxWaitMs, clock = systemClock }: RateLimiterOptions) {
    this.windows = windows;
    this.maxWaitMs = maxWaitMs;
    this.clock = clock;
    this.longestWindowMs = Math.max(0, ...windows.map((w) => w.windowMs));
  }

  /** Resolves when a request may be sent. Throws RiotRateLimitedError if the wait is too long. */
  acquire(): Promise<void> {
    const turn = this.tail.then(() => this.waitForSlot());
    // The next caller waits for this one, whether it succeeds or gives up.
    this.tail = turn.catch(() => undefined);
    return turn;
  }

  /** Hold every request for this long (used when Riot answers 429 with Retry-After). */
  pauseFor(ms: number): void {
    this.pausedUntil = Math.max(this.pausedUntil, this.clock.now() + ms);
  }

  private async waitForSlot(): Promise<void> {
    for (;;) {
      const now = this.clock.now();
      this.forgetOld(now);
      const wait = this.waitNeeded(now);
      if (wait <= 0) {
        this.granted.push(now);
        return;
      }
      if (wait > this.maxWaitMs) {
        throw new RiotRateLimitedError(Math.ceil(wait / 1000));
      }
      await this.clock.sleep(wait);
    }
  }

  private waitNeeded(now: number): number {
    let wait = this.pausedUntil - now;
    for (const { limit, windowMs } of this.windows) {
      const inWindow = this.granted.filter((t) => t > now - windowMs);
      if (inWindow.length >= limit) {
        // Wait until enough old requests leave the window to free one slot.
        const freeAt = inWindow[inWindow.length - limit] + windowMs;
        wait = Math.max(wait, freeAt - now);
      }
    }
    return wait;
  }

  private forgetOld(now: number): void {
    const cutoff = now - this.longestWindowMs;
    let drop = 0;
    while (drop < this.granted.length && this.granted[drop] <= cutoff) drop++;
    if (drop > 0) this.granted = this.granted.slice(drop);
  }
}
