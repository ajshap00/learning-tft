/**
 * A version's tab label, matching the name its panel shows: the version's own name without the words it shares
 * at the end with its main board's (the carry), so "Blossom Master Yi" on "Adaptor Master Yi" reads "Blossom".
 * Falls back to `fallback` when the names share no ending or nothing is left. Pure.
 */
export function versionLabel(mainName: string, versionName: string, fallback: string): string {
  const main = mainName.split(" ");
  const own = versionName.split(" ");
  let shared = 0;
  while (shared < Math.min(main.length, own.length) && main[main.length - 1 - shared] === own[own.length - 1 - shared]) shared++;
  const label = shared > 0 ? own.slice(0, own.length - shared).join(" ") : "";
  const text = label || fallback;
  return text.charAt(0).toUpperCase() + text.slice(1);
}
