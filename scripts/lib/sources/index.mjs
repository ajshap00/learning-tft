/**
 * Every source the meta database reads, one entry each (the "config entry"
 * for a site; its reader turns the site's raw input into ./record.mjs
 * records). To add a site: write its reader, add an entry here, and, for a
 * fetched site, add where its page and data live to `SOURCES` in
 * scripts/fetch-meta-boards.mjs. A pasted site needs only a file named
 * `<paste><date>.txt` in .cache/reference/sources/.
 *
 * - `id`: the reader id saved on every record.
 * - `site`: the site's name (several readers can read one site: MetaTFT's API and its pasted page).
 * - `kind`: "stats" (play numbers), "guide" (a curated list: boards, style, difficulty) or
 *   "annotation" (extra facts about comps a site shows; never counted as one more site agreeing).
 * - `how`: "fetched" by `npm run fetch-meta-boards`, or "pasted" by the owner.
 * - `paste`: for a pasted source, the file name start in .cache/reference/sources/.
 */
import { readMetaTft, readTacticsTools, readTftAcademy } from "./fetched.mjs";
import { readMetaTftPagePaste, readMobalyticsPaste, readTacticsTagsPaste } from "./pasted.mjs";

export { makeResolver } from "./record.mjs";

/**
 * @typedef {{ id: string, site: string, kind: "stats" | "guide" | "annotation", how: "fetched" | "pasted", paste?: string,
 *   read: (input: any, ctx: any) => import("./record.mjs").SourceResult }} SourceReader
 */

/** @type {SourceReader[]} */
export const SOURCE_READERS = [
  { id: "tftacademy", site: "TFT Academy", kind: "guide", how: "fetched", read: ([page]) => readTftAcademy(page) },
  { id: "metatft", site: "MetaTFT", kind: "stats", how: "fetched", read: ([comps, numbers], ctx) => readMetaTft(JSON.parse(comps), JSON.parse(numbers), ctx) },
  {
    id: "tactics",
    site: "tactics.tools",
    kind: "stats",
    how: "fetched",
    read: ([text]) => {
      const match = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(text);
      if (!match) throw new Error("the page no longer carries its data inline");
      return readTacticsTools(JSON.parse(match[1]));
    },
  },
  { id: "mobalytics", site: "Mobalytics", kind: "guide", how: "pasted", paste: "mobalytics-", read: (text, ctx) => readMobalyticsPaste(text, ctx) },
  { id: "metatft-page", site: "MetaTFT", kind: "annotation", how: "pasted", paste: "paste-extras-", read: (text, ctx) => readMetaTftPagePaste(text, ctx) },
  { id: "tactics-tags", site: "tactics.tools", kind: "annotation", how: "pasted", paste: "paste-extras-", read: (text, ctx) => readTacticsTagsPaste(text, ctx) },
];

export const readerById = (id) => SOURCE_READERS.find((r) => r.id === id);
