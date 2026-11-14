#!/usr/bin/env node
/**
 * After a patch: lists every lesson, replay, quiz bank, cheat-sheet data file
 * and board file that was last checked on an older patch (or never), grouped
 * by type with ids, so nothing out of date stays on the site unnoticed.
 *
 *   npm run review-content
 *
 * The current patch comes from data/sets/current.json; each file's "last
 * checked" metadata is described in lib/sets/verified.ts. It only reads
 * files and always exits 0: it is a to-do list, not a gate. After checking a
 * file, update its `_verified` block (or a lesson's `verified` field).
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { reportLines } from "./lib/content-review.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
console.log(reportLines(root).join("\n"));
