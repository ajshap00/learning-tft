#!/usr/bin/env node
/**
 * DEV ONLY. Signs a made-up test user in on the dev database, so signed-in
 * pages can be checked without Google or Discord keys.
 *
 *   node scripts/dev-session.mjs                 create a test user, print its session cookie value
 *   node scripts/dev-session.mjs --same-as <v>   another session ("device") for the same test user
 *   node scripts/dev-session.mjs --cleanup       delete every test user and everything tied to them
 *
 * A test user has an email like dev-test+<random>@example.invalid (a domain
 * that can never receive mail), one Account row with provider "dev" and one
 * Session row starting at a day (Auth.js rolls it to 30 days on first use, so
 * run --cleanup when done). Only the cookie value is printed to stdout; use
 * it as the browser's `authjs.session-token` cookie (plain http on localhost),
 * or as LTFT_SESSION for `npm run check-pages`.
 *
 * Cleanup deletes only users with that email pattern. Their Riot link, games,
 * grades, progress, quiz answers, sign-in rows and sessions go with them
 * (database cascades); then, as lib/player/forget.ts does, matches nobody
 * has a game for any more are deleted, their Riot ID is removed from
 * matches other players keep (unless someone else links it), and the cached
 * ranks for their PUUID are deleted. Refuses to run with NODE_ENV=production.
 */
import { randomBytes, randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

if (process.env.NODE_ENV === "production") {
  console.error("dev-session: refusing to run with NODE_ENV=production.");
  process.exit(1);
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
try {
  process.loadEnvFile(path.join(root, ".env.local"));
} catch {
  // Fall back to the environment as it is.
}
const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!connectionString) {
  console.error("dev-session: DATABASE_URL is not set.");
  process.exit(1);
}

const EMAIL_LIKE = "dev-test+%@example.invalid";
const SESSION_HOURS = 24;
const args = process.argv.slice(2);

const client = new pg.Client({ connectionString });
await client.connect();
try {
  if (args[0] === "--cleanup") await cleanup();
  else if (args[0] === "--same-as") await anotherSession(args[1]);
  else if (args.length === 0) await createUser();
  else {
    console.error("Usage: node scripts/dev-session.mjs [--same-as <cookie value> | --cleanup]");
    process.exitCode = 1;
  }
} finally {
  await client.end();
}

async function newSession(userId) {
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_HOURS * 60 * 60 * 1000);
  await client.query(`INSERT INTO "Session" ("id", "sessionToken", "userId", "expires") VALUES ($1, $2, $3, $4)`, [
    randomUUID(),
    token,
    userId,
    expires,
  ]);
  return token;
}

async function createUser() {
  const userId = randomUUID();
  const email = `dev-test+${randomBytes(6).toString("hex")}@example.invalid`;
  await client.query("BEGIN");
  await client.query(`INSERT INTO "User" ("id", "email", "emailVerified") VALUES ($1, $2, now())`, [userId, email]);
  await client.query(
    `INSERT INTO "Account" ("id", "userId", "type", "provider", "providerAccountId") VALUES ($1, $2, 'oauth', 'dev', $3)`,
    [randomUUID(), userId, randomUUID()],
  );
  const token = await newSession(userId);
  await client.query("COMMIT");
  process.stdout.write(`${token}\n`);
}

async function anotherSession(cookie) {
  if (!cookie) throw new Error("--same-as needs a session cookie value from this script.");
  const { rows } = await client.query(
    `SELECT u."id" FROM "Session" s JOIN "User" u ON u."id" = s."userId" WHERE s."sessionToken" = $1 AND u."email" LIKE $2`,
    [cookie, EMAIL_LIKE],
  );
  if (rows.length !== 1) throw new Error("That cookie is not a live dev-test session.");
  process.stdout.write(`${await newSession(rows[0].id)}\n`);
}

/** The same rule as removePlayerName in lib/matches/extract.ts. */
function withoutName(raw, puuid) {
  const participants = raw?.info?.participants;
  if (!Array.isArray(participants)) return null;
  let changed = false;
  const next = participants.map((p) => {
    if (p?.puuid !== puuid || !("riotIdGameName" in p || "riotIdTagline" in p)) return p;
    changed = true;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { riotIdGameName, riotIdTagline, ...rest } = p;
    return rest;
  });
  return changed ? { ...raw, info: { ...raw.info, participants: next } } : null;
}

async function cleanup() {
  const users = (await client.query(`SELECT "id" FROM "User" WHERE "email" LIKE $1`, [EMAIL_LIKE])).rows.map((r) => r.id);
  let matchesDeleted = 0;
  let namesRemoved = 0;
  let ranksDeleted = 0;
  for (const userId of users) {
    await client.query("BEGIN");
    const riot = (await client.query(`SELECT "puuid" FROM "RiotAccount" WHERE "userId" = $1`, [userId])).rows[0];
    const matchIds = (await client.query(`SELECT "matchId" FROM "PlayerMatch" WHERE "userId" = $1`, [userId])).rows.map(
      (r) => r.matchId,
    );
    await client.query(`DELETE FROM "User" WHERE "id" = $1`, [userId]);
    if (matchIds.length > 0) {
      const deleted = await client.query(
        `DELETE FROM "Match" m WHERE m."id" = ANY($1) AND NOT EXISTS (SELECT 1 FROM "PlayerMatch" pm WHERE pm."matchId" = m."id")`,
        [matchIds],
      );
      matchesDeleted += deleted.rowCount;
    }
    if (riot) {
      const linked = (await client.query(`SELECT count(*)::int AS n FROM "RiotAccount" WHERE "puuid" = $1`, [riot.puuid]))
        .rows[0].n;
      if (linked === 0 && matchIds.length > 0) {
        const kept = (await client.query(`SELECT "id", "raw" FROM "Match" WHERE "id" = ANY($1)`, [matchIds])).rows;
        for (const row of kept) {
          const raw = withoutName(row.raw, riot.puuid);
          if (!raw) continue;
          await client.query(`UPDATE "Match" SET "raw" = $2 WHERE "id" = $1`, [row.id, JSON.stringify(raw)]);
          namesRemoved += 1;
        }
      }
      ranksDeleted += (await client.query(`DELETE FROM "LeagueEntries" WHERE "puuid" = $1`, [riot.puuid])).rowCount;
    }
    await client.query("COMMIT");
  }
  console.log(
    `dev-session cleanup: ${users.length} test users deleted, ${matchesDeleted} unshared matches deleted, ` +
      `${namesRemoved} names removed from shared matches, ${ranksDeleted} cached rank rows deleted.`,
  );
}
