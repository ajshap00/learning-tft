import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/lib/generated/prisma/client";

/**
 * One Prisma client per server process. Kept on globalThis so dev-mode hot
 * reload does not open a new connection pool on every change. The app uses
 * the pooled Neon address (DATABASE_URL); migrations use the direct one.
 */

const globals = globalThis as typeof globalThis & { __learningTftPrisma?: PrismaClient };

function createClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set.");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

export function getPrisma(): PrismaClient {
  globals.__learningTftPrisma ??= createClient();
  return globals.__learningTftPrisma;
}
