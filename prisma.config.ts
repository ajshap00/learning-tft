import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// Prisma's command-line tool does not read .env.local on its own. Node's
// built-in loader does, without adding a package. Hosting providers set the
// variables directly, so a missing file is fine.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Migrations need a direct connection; the app itself uses the pooled DATABASE_URL.
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "",
  },
});
