/** 1 → "1st", 2 → "2nd", 3 → "3rd", 4 → "4th" … */
export function ordinal(n: number): string {
  const lastTwo = n % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

/** "just now", "5 minutes ago", "3 hours ago", "2 days ago". */
export function timeAgo(then: Date, now: Date): string {
  const seconds = Math.max(0, Math.round((now.getTime() - then.getTime()) / 1000));
  if (seconds < 45) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return minutes === 1 ? "a minute ago" : `${minutes} minutes ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return hours === 1 ? "an hour ago" : `${hours} hours ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

/**
 * A saved day ("2026-11-12") or a moment as "November 12, 2026", the site's
 * date style (docs/editorial-style-guide.md), read in UTC. A string that is
 * not a day comes back unchanged.
 */
export function longDate(day: string | Date): string {
  const date = typeof day === "string" ? new Date(`${day}T00:00:00Z`) : day;
  if (Number.isNaN(date.getTime())) return typeof day === "string" ? day : "";
  return date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

const COUNT_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];

/** 3 → "three", 3 with capital → "Three"; above ten the digits ("12"). For counts read from data, never typed by hand. */
export function countWord(n: number, capital = false): string {
  const word = COUNT_WORDS[n] ?? String(n);
  return capital ? capitalize(word) : word;
}

/** "gold" → "Gold". */
export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** plural(1, "game", "games") → "1 game", plural(3, …) → "3 games". */
export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** 1 → "1 unit", 3 → "3 units". */
export function unitCount(n: number): string {
  return `${n} ${n === 1 ? "unit" : "units"}`;
}

/** ["A", "B", "C"] → "A, B and C" (no Oxford comma); `joiner` "or" gives "A, B or C". */
export function listWords(items: readonly string[], joiner: "and" | "or" = "and"): string {
  return items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} ${joiner} ${items[items.length - 1]}`;
}

/** Words in a line as the content limits count them: split on runs of spaces after trimming. */
export function wordCount(text: string): number {
  return text.trim().split(/\s+/).length;
}

/** Text with every regular-expression special character escaped, for use inside a RegExp. */
export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
