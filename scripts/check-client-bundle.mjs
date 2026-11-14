#!/usr/bin/env node
/**
 * Checks that nothing secret reached the browser's JavaScript: no client chunk
 * may contain the names RIOT_API_KEY or RIOT_TESTERS, anything shaped like a
 * Riot key (RGAPI-...), or the actual key value from the environment or
 * .env.local. Scans only the client output (.next/static); server chunks are
 * meant to read the key. Prints file names only, never the key.
 *
 *   npx next build                              (a real build: dev output is not the shipped bundle)
 *   node scripts/check-client-bundle.mjs        [folder, default .next/static]
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = path.resolve(root, process.argv[2] ?? ".next/static");

try {
  process.loadEnvFile(path.join(root, ".env.local"));
} catch {
  // No .env.local: check the names and the key shape only.
}

if (!existsSync(dir) || !statSync(dir).isDirectory()) {
  console.error(`check-client-bundle: ${path.relative(root, dir)} not found. Run a build first.`);
  process.exit(2);
}

const key = process.env.RIOT_API_KEY?.trim();
const checks = [
  { name: "the name RIOT_API_KEY", test: (text) => text.includes("RIOT_API_KEY") },
  { name: "the name RIOT_TESTERS", test: (text) => text.includes("RIOT_TESTERS") },
  { name: "a Riot key shape (RGAPI-...)", test: (text) => /RGAPI-[0-9a-f]{8}/i.test(text) },
  ...(key ? [{ name: "the RIOT_API_KEY value", test: (text) => text.includes(key) }] : []),
];

function files(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(folder, entry.name);
    return entry.isDirectory() ? files(full) : /\.(js|mjs|cjs|json|html|map)$/.test(entry.name) ? [full] : [];
  });
}

const scanned = files(dir);
let found = 0;
for (const file of scanned) {
  const text = readFileSync(file, "utf8");
  for (const check of checks) {
    if (check.test(text)) {
      found++;
      console.log(`FAIL ${path.relative(root, file)} contains ${check.name}`);
    }
  }
}
console.log(
  found
    ? `\n${found} problem(s) in ${scanned.length} client files.`
    : `ok   ${scanned.length} client files, none contain ${checks.map((c) => c.name).join(", ")}.`,
);
process.exit(found ? 1 : 0);
