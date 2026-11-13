import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/lib/generated/prisma/client";

/**
 * One Prisma client per server process. Kept on globalThis so dev-mode hot
 * reload does not open a new connection pool on every change. The app uses
 * the pooled Neon address (DATABASE_URL); migrations use the direct one.
 */

const globals = globalThis as typeof globalThis & {
  __learningTftPrisma?: PrismaClient;
  /** The generated class the kept client was made from. */
  __learningTftPrismaClass?: typeof PrismaClient;
};

function createClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set.");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

export function getPrisma(): PrismaClient {
  // After `prisma generate` (a new table) dev mode reloads the generated
  // class; a client kept from the old class would lack the new table, so it
  // is closed and replaced. Ordinary hot reloads keep the same client.
  if (globals.__learningTftPrisma && globals.__learningTftPrismaClass !== PrismaClient) {
    void globals.__learningTftPrisma.$disconnect().catch(() => undefined);
    globals.__learningTftPrisma = undefined;
  }
  globals.__learningTftPrisma ??= createClient();
  globals.__learningTftPrismaClass = PrismaClient;
  return globals.__learningTftPrisma;
}
