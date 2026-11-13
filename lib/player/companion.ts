/**
 * The player's tactician (Little Legend, "chibi") for their player card.
 * Pure: reads only the player's OWN participant in a stored match (found by
 * PUUID) and maps its companion content ID to a name and picture from
 * data/companions.json (saved by `npm run fetch-set-data`). The lobby view
 * (lib/matches/lobby.ts) uses `companionPicture` for every player's tactician
 * in a game's record.
 */

/** Where the site's own small copies of tactician pictures live (public/companions/, saved by fetch-set-data). */
export const COMPANION_LOCAL_BASE = "/companions/";
/** Where a tactician picture without a saved copy is fetched from (next.config.ts allows only this path on this host). */
export const COMPANION_ASSET_BASE = "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/";
/** Only pictures under this folder are used. */
export const COMPANION_ICON_FOLDER = "assets/loadouts/companions/";

export type CompanionsFile = {
  /** `local`: a small copy of the picture is saved in public/companions/ as <icon file name>.webp. */
  companions: Record<string, { name: string; icon: string; local?: boolean }>;
};

export type CompanionPicture = { name: string; imageUrl: string };

/** The content ID of the companion the player brought to this match, or null. */
export function ownCompanionId(raw: unknown, puuid: string): string | null {
  const participants = (raw as { info?: { participants?: unknown } } | null)?.info?.participants;
  if (!Array.isArray(participants) || !puuid) return null;
  const own = participants.find((p) => (p as { puuid?: unknown })?.puuid === puuid) as
    | { companion?: { content_ID?: unknown } }
    | undefined;
  const id = own?.companion?.content_ID;
  return typeof id === "string" && id.length > 0 ? id : null;
}

/**
 * Generic tactician pictures for the made-up players in the game pictures:
 * the first usable entries of the companions file, one per kind of tactician
 * (the word after "tooltip_" in the file name), so the eight look different.
 * Deterministic: the same file always gives the same pictures. Empty when
 * there is no file.
 */
export function tacticianPictures(file: CompanionsFile | null, count: number): CompanionPicture[] {
  if (!file) return [];
  const seen = new Set<string>();
  const pictures: CompanionPicture[] = [];
  for (const id of Object.keys(file.companions)) {
    if (pictures.length >= count) break;
    const picture = companionPicture(id, file);
    if (!picture) continue;
    const kind = (file.companions[id].icon.toLowerCase().split("/").pop() ?? "").replace(/^tooltip_/, "").split("_")[0];
    if (seen.has(kind)) continue;
    seen.add(kind);
    pictures.push(picture);
  }
  return pictures;
}

/**
 * Name and picture address for a companion (the site's saved copy when there is
 * one, else CommunityDragon's), or null when unknown or outside the allowed folder.
 */
export function companionPicture(contentId: string | null, file: CompanionsFile | null): CompanionPicture | null {
  if (!contentId || !file) return null;
  const entry = file.companions[contentId];
  if (!entry || typeof entry.icon !== "string") return null;
  const icon = entry.icon.toLowerCase();
  if (!icon.startsWith(COMPANION_ICON_FOLDER) || icon.includes("..") || !/^[a-z0-9_/.-]+\.png$/.test(icon)) return null;
  if (entry.local === true) {
    return { name: entry.name, imageUrl: `${COMPANION_LOCAL_BASE}${icon.slice(icon.lastIndexOf("/") + 1).replace(/\.png$/, ".webp")}` };
  }
  return { name: entry.name, imageUrl: `${COMPANION_ASSET_BASE}${icon}` };
}
