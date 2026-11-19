import type { NextConfig } from "next";
import { unknownLessonRewrites } from "./config/lesson-routes";

const nextConfig: NextConfig = {
  // Extra hosts allowed to open the dev server, such as a private Tailscale
  // address for checking the site from another device. Comma-separated, set in
  // .env.local (DEV_ORIGINS). Development only; production ignores it.
  allowedDevOrigins: (process.env.DEV_ORIGINS ?? "")
    .split(",")
    .map((host) => host.trim())
    .filter(Boolean),
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Pictures are served as they are, never through Vercel's image
    // optimizer: the free plan's monthly optimization quota ran out
    // (2026-11-19) and every new picture answered 402. The game pictures are
    // already small (Data Dragon PNGs, every file in public/ under 200 KB).
    unoptimized: true,
    // Unit and item pictures in match history come only from Riot's Data
    // Dragon (see config/riot.ts DATA_DRAGON_BASE_URL). The one other host is
    // CommunityDragon, for the player's own tactician picture on the games
    // list, limited to the companions folder (lib/player/companion.ts).
    // Every other host is blocked.
    remotePatterns: [
      { protocol: "https", hostname: "ddragon.leagueoflegends.com", port: "", pathname: "/cdn/**", search: "" },
      {
        protocol: "https",
        hostname: "raw.communitydragon.org",
        port: "",
        pathname: "/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/**",
        search: "",
      },
    ],
    // Data Dragon may redirect; never follow it to an unchecked host.
    maximumRedirects: 0,
    // 90 for unit and item pictures so game art stays crisp.
    qualities: [75, 90],
  },
  // Unknown lesson and track ids answer 404 before any page renders (config/lesson-routes.ts).
  async rewrites() {
    return unknownLessonRewrites();
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
