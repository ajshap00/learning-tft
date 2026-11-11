import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Unit and item pictures in match history come only from Riot's Data
    // Dragon (see config/riot.ts DATA_DRAGON_BASE_URL). Every other host is blocked.
    remotePatterns: [
      { protocol: "https", hostname: "ddragon.leagueoflegends.com", port: "", pathname: "/cdn/**", search: "" },
    ],
    // Data Dragon may redirect; never follow it to an unchecked host.
    maximumRedirects: 0,
    // 90 for unit and item pictures so game art stays crisp.
    qualities: [75, 90],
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
