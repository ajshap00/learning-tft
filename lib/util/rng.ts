/** A shuffled copy of the list (Fisher-Yates), driven by a seeded source so it repeats. */
export function shuffle<T>(rng: () => number, list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** A fresh attempt id: the start time plus a random part, both base 36. */
export function attemptId(now: number, rng: () => number): string {
  return `${now.toString(36)}-${Math.floor(rng() * 2 ** 31).toString(36)}`;
}
