import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";
import type { CompanionsFile } from "./companion";

let companions: CompanionsFile | null | undefined;

/** data/companions.json, read once per server process; null when it was never downloaded. */
export function companionsFile(): CompanionsFile | null {
  if (companions === undefined) {
    try {
      companions = JSON.parse(readFileSync(path.join(process.cwd(), "data", "companions.json"), "utf8")) as CompanionsFile;
    } catch {
      companions = null;
    }
  }
  return companions;
}
