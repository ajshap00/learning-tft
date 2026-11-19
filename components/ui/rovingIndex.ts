/**
 * The tab a tab-list key moves to: ArrowRight and ArrowLeft step and wrap
 * around, Home and End jump to the ends. Null for any other key.
 */
export function rovingIndex(key: string, at: number, last: number): number | null {
  if (key === "ArrowRight") return at === last ? 0 : at + 1;
  if (key === "ArrowLeft") return at === 0 ? last : at - 1;
  if (key === "Home") return 0;
  if (key === "End") return last;
  return null;
}
