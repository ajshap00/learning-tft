/**
 * Lets Node run the app's TypeScript files directly (no tsx, no build step):
 *
 *   node --experimental-transform-types --import ./scripts/ts-hooks.mjs <file.ts>
 *
 * Node already understands TypeScript syntax with that flag. What it lacks is
 * the app's import style, so this hook adds four things:
 * - "@/x" resolves from the repository root (tsconfig "paths");
 * - imports without a file ending try .ts, .tsx and /index.ts (bundler style);
 * - "server-only" resolves to the empty stub the tests use, because a script
 *   is server code already;
 * - JSON files load without an import attribute (bundler style).
 */
import { existsSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = new URL("../", import.meta.url);
const STUB = new URL("tests/stubs/server-only.ts", ROOT).href;
const ENDINGS = [".ts", ".tsx", ".mts", "/index.ts"];

function isFile(url) {
  const path = fileURLToPath(url);
  return existsSync(path) && statSync(path).isFile();
}

function withEnding(url) {
  if (isFile(url)) return url;
  for (const ending of ENDINGS) {
    const candidate = new URL(url.href + ending);
    if (isFile(candidate)) return candidate;
  }
  return null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") return { url: STUB, shortCircuit: true };
    let target = null;
    if (specifier.startsWith("@/")) {
      target = withEnding(new URL(specifier.slice(2), ROOT));
    } else if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:")) {
      const url = new URL(specifier, context.parentURL);
      if (!fileURLToPath(url).includes("/node_modules/")) target = withEnding(url);
    }
    if (target) return { url: pathToFileURL(fileURLToPath(target)).href, shortCircuit: true };
    return nextResolve(specifier, context);
  },
  // JSON imported the bundler way (no `with { type: "json" }`), as the app's data files are.
  load(url, context, nextLoad) {
    if (url.startsWith("file:") && url.endsWith(".json") && !context.importAttributes?.type) {
      return nextLoad(url, { ...context, importAttributes: { ...context.importAttributes, type: "json" } });
    }
    return nextLoad(url, context);
  },
});
