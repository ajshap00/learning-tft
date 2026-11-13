/**
 * Shapes of Riot API responses, as confirmed against the live API on
 * 2026-11-11. Only the fields the app reads are typed; everything else is
 * kept as-is inside the raw match.
 */

/** GET /riot/account/v1/accounts/by-riot-id/{gameName}/{tagLine} */
export type RiotAccountDto = {
  puuid: string;
  gameName: string;
  tagLine: string;
};

/** GET /riot/account/v1/accounts/by-puuid/{puuid}: the current Riot ID. Fields can be missing. */
export type RiotAccountNameDto = {
  puuid: string;
  gameName: string | null;
  tagLine: string | null;
};

export type RiotUnitDto = {
  character_id: string;
  /** Star level, 1 to 3. */
  tier: number;
  /** Not the unit cost. In the current set it is cost minus 1; read cost from set data. */
  rarity: number;
  itemNames?: string[];
  /** Always empty in live data. Names come from set data. */
  name?: string;
};

export type RiotTraitDto = {
  name: string;
  num_units: number;
  /** 0 none, 1 bronze, 2 silver, 3 gold, 4 chromatic. Other values (6 seen) also occur. */
  style: number;
  tier_current: number;
  tier_total: number;
};

export type RiotParticipantDto = {
  puuid: string;
  riotIdGameName?: string;
  riotIdTagline?: string;
  placement: number;
  level: number;
  last_round: number;
  gold_left: number;
  /** Always 0 in live data (2026-11). Stored, not displayed. */
  players_eliminated: number;
  /** Always 0 in live data (2026-11). Stored, not displayed. */
  total_damage_to_players: number;
  time_eliminated?: number;
  units: RiotUnitDto[];
  traits: RiotTraitDto[];
  win?: boolean;
  [extra: string]: unknown;
};

/** GET /tft/match/v1/matches/{matchId} */
export type RiotMatchDto = {
  metadata: {
    data_version?: string;
    match_id: string;
    participants: string[];
    [extra: string]: unknown;
  };
  info: {
    /** Milliseconds since 1970. */
    game_datetime: number;
    game_length?: number;
    /** Currently the literal text "TFT Unreal Version ?.?.?.?" — no patch inside. */
    game_version?: string;
    queue_id: number;
    tft_set_number: number;
    participants: RiotParticipantDto[];
    [extra: string]: unknown;
  };
};

/**
 * GET https://{platform}.api.riotgames.com/tft/league/v1/by-puuid/{puuid}
 * returns an array of these, one per ranked queue the player has played this
 * set (Riot documents an empty array when unranked; not seen live). Checked live 2026-11-13: a RANKED_TFT entry had
 * puuid, queueType, tier, rank, leaguePoints, wins, losses, veteran, inactive,
 * freshBlood, hotStreak (no leagueId or miniSeries, which Riot's page lists).
 * Only the fields the app reads are kept. Riot's page says `wins` is first
 * places and `losses` second to eighth, but live numbers look like top 4s, so
 * the app uses only their sum (ranked games played).
 */
export type RiotLeagueEntryDto = {
  queueType: string;
  /** IRON ... CHALLENGER. Missing for RANKED_TFT_TURBO. */
  tier: string | null;
  /** Division I to IV. Missing for RANKED_TFT_TURBO. */
  rank: string | null;
  leaguePoints: number | null;
  wins: number | null;
  losses: number | null;
};

/** Apex ladders, each read whole: GET /tft/league/v1/{challenger|grandmaster|master}?queue= */
export type ApexTier = "CHALLENGER" | "GRANDMASTER" | "MASTER";

/** Tiers below Master that the sample reads page by page. */
export type LadderTier = "DIAMOND" | "EMERALD";

export type LadderDivision = "I" | "II" | "III" | "IV";

/**
 * One player on a ladder list or entries page, slimmed to what the sample
 * collector needs. Checked live 2026-11-13: apex list entries have puuid,
 * rank, leaguePoints, wins, losses, veteran, inactive, freshBlood, hotStreak
 * (tier is on the list); entries pages add queueType and tier. Neither has
 * leagueId, summonerId or miniSeries. Held in memory during a run only.
 */
export type RiotLadderEntryDto = {
  puuid: string;
  tier: string;
  /** Division; "I" for apex tiers, which have none. */
  rank: string | null;
  leaguePoints: number;
};
