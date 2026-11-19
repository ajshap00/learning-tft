#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node script run outside the app */
/**
 * Visual measurement script (rebuilt 2026-11-18 from the method paragraph in
 * docs/audits/visual-2026-11-16.md, replacing the lost shots.cjs).
 *
 * For every page, width and state: Playwright with reduced motion, the page is
 * scrolled through once so reveal animations finish, then every visible text
 * element's computed font family, size, weight and colour is read, the
 * background behind it is composited (rgba, oklab and oklch values resolved
 * through a canvas) and its WCAG contrast ratio computed. Text sitting on a
 * picture or gradient (background-image) cannot be measured this way, so it
 * is listed apart. Text colours are mapped to the nearest --color-* token so
 * colour roles can be compared before and after.
 *
 * Writes <out>/<page>-<state>-<w>.json plus <page>-<state>-<w>-top.png (first
 * screen) and -full.png (full page), and <out>/summary.json.
 *
 *   LD_LIBRARY_PATH=~/.local/share/pw-libs/usr/lib/x86_64-linux-gnu \
 *   LTFT_SESSION=<cookie> node scripts/audit/visual-measure.cjs <out dir> [base URL] [--only=home,boards]
 *
 * Playwright is not a project dependency: set PLAYWRIGHT_PATH or it uses the
 * playwright-skill plugin's copy.
 */
const fs = require("node:fs");
const path = require("node:path");

const PW =
  process.env.PLAYWRIGHT_PATH ||
  path.join(process.env.HOME, ".claude/plugins/cache/playwright-skill/playwright-skill/5.0.0/skills/playwright-skill/node_modules/playwright");
const { chromium } = require(PW);

const args = process.argv.slice(2);
const out = path.resolve(args.find((a) => !a.startsWith("--") && !/^https?:/.test(a)) || "visual-measure-out");
const base = (args.find((a) => /^https?:/.test(a)) || "http://localhost:3000").replace(/\/$/, "");
const only = (args.find((a) => a.startsWith("--only=")) || "").slice(7).split(",").filter(Boolean);
const noShots = args.includes("--no-shots");

const PAGES = [
  { name: "home", path: "/" },
  { name: "lessons", path: "/lessons" },
  { name: "lesson", path: "/lessons/quick-start/how-you-win" },
  { name: "quizzes", path: "/quizzes" },
  { name: "boards", path: "/boards" },
  { name: "boards-panel", path: "/boards", open: async (page) => {
    await page.locator("[data-tile]").first().click();
    await page.locator('[role="dialog"]').first().waitFor({ state: "visible", timeout: 15000 });
    // The panel's card streams in after the frame: wait for its text.
    await page.waitForFunction(() => (document.querySelector('[role="dialog"]')?.innerText.length ?? 0) > 400, null, { timeout: 30000 });
    await page.waitForTimeout(500);
  } },
  { name: "cheat-sheet", path: "/cheat-sheet" },
  { name: "my-progress", path: "/matches" },
  { name: "sign-in", path: "/sign-in" },
  { name: "your-data", path: "/your-data" },
  { name: "privacy", path: "/privacy" },
];
const WIDTHS = [
  { w: 1440, h: 900 },
  { w: 390, h: 844 },
];
const STATES = ["guest", ...(process.env.LTFT_SESSION ? ["signed-in"] : [])];

/** Runs in the page: measures every visible text element. */
function measure() {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 1;
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  const cache = new Map();
  function rgba(c) {
    if (cache.has(c)) return cache.get(c);
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "rgba(0,0,0,0)";
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    const v = [d[0], d[1], d[2], d[3] / 255];
    cache.set(c, v);
    return v;
  }
  const over = (top, bottom) => {
    const a = top[3] + bottom[3] * (1 - top[3]);
    if (a === 0) return [0, 0, 0, 0];
    return [0, 1, 2].map((i) => (top[i] * top[3] + bottom[i] * bottom[3] * (1 - top[3])) / a).concat(a);
  };
  const lum = ([r, g, b]) => {
    const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a, b) => {
    const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (l1 + 0.05) / (l2 + 0.05);
  };
  const hex = (c) => "#" + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

  // Colour tokens from :root, for role mapping.
  const tokens = [];
  const rootStyle = getComputedStyle(document.documentElement);
  for (const sheet of document.styleSheets) {
    let rules;
    try { rules = sheet.cssRules; } catch { continue; }
    const walk = (list) => {
      for (const r of list) {
        if (r.style) for (const p of r.style) if (p.startsWith("--color-")) tokens.push(p);
        if (r.cssRules) walk(r.cssRules);
      }
    };
    walk(rules);
  }
  const tokenColors = [...new Set(tokens)].map((t) => {
    const v = rootStyle.getPropertyValue(t).trim();
    return v ? { name: t.slice(8), c: rgba(v) } : null;
  }).filter((t) => t && t.c[3] === 1);
  const nearest = (c) => {
    let best = null, bd = Infinity;
    for (const t of tokenColors) {
      const d = Math.hypot(t.c[0] - c[0], t.c[1] - c[1], t.c[2] - c[2]);
      if (d < bd) { bd = d; best = t.name; }
    }
    return bd <= 6 ? best : `~${best}(${Math.round(bd)})`;
  };

  // Pictures painted under text (img, video, canvas, picture-like elements), in document coordinates.
  const pictures = [...document.querySelectorAll("img,video,canvas")]
    .filter((p) => p.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }))
    .map((p) => { const r = p.getBoundingClientRect(); return { p, x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; })
    .filter((p) => p.w > 8 && p.h > 8);

  function background(el) {
    const layers = [];
    let image = null;
    let stops = null;
    let opaque = null;
    for (let e = el; e; e = e.parentElement) {
      const s = getComputedStyle(e);
      // A picture or gradient under the text, except on the page ground (body/html carry the
      // faint graph-paper texture, which is read as the ground colour).
      if (!image && s.backgroundImage && s.backgroundImage !== "none" && e !== document.body && e !== document.documentElement) {
        image = s.backgroundImage.slice(0, 80);
        // Gradient washes (no url()): keep each colour stop so the worst one can be composited under the text.
        if (!/url\(/.test(s.backgroundImage)) {
          stops = (s.backgroundImage.match(/(?:rgba?|hsla?|oklab|oklch|lab|lch|color)\([^()]*\)|#[0-9a-f]{3,8}\b/gi) || []).map(rgba);
        }
      }
      const c = rgba(s.backgroundColor);
      if (c[3] > 0) layers.push(c);
      if (c[3] === 1) { opaque = e; break; }
    }
    let bg = [255, 255, 255, 1];
    for (let i = layers.length - 1; i >= 0; i--) bg = over(layers[i], bg);
    return { bg, image, stops, opaque };
  }

  const seen = new Set();
  const items = [];
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    if (!n.textContent.trim()) continue;
    const el = n.parentElement;
    if (!el || seen.has(el)) continue;
    seen.add(el);
    if (el.closest("script,style,noscript,template,nextjs-portal")) continue;
    if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    if (el.closest(".sr-only")) continue;
    const s = getComputedStyle(el);
    if (s.clip === "rect(0px, 0px, 0px, 0px)" || s.clipPath === "inset(50%)") continue;
    let opacity = 1;
    for (let e = el; e; e = e.parentElement) opacity *= parseFloat(getComputedStyle(e).opacity);
    const text = [...el.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join("").replace(/\s+/g, " ").trim();
    const fg0 = rgba(s.color);
    let { bg, image, stops, opaque } = background(el);
    if (!image) {
      // A picture counts only when it is painted above the opaque background found for the text
      // (inside that element); one outside it, e.g. a tile under an open panel, is covered.
      const cx = r.left + scrollX + r.width / 2, cy = r.top + scrollY + r.height / 2;
      const under = pictures.find((p) => !el.contains(p.p) && (!opaque || opaque.contains(p.p)) && cx >= p.x && cx <= p.x + p.w && cy >= p.y && cy <= p.y + p.h);
      if (under) image = `<${under.p.tagName.toLowerCase()}> ${(under.p.getAttribute("alt") || under.p.getAttribute("src") || "").slice(0, 60)}`;
    }
    const fg = over([fg0[0], fg0[1], fg0[2], fg0[3] * opacity], bg);
    const size = parseFloat(s.fontSize);
    const weight = parseInt(s.fontWeight, 10);
    const large = size >= 24 || (size >= 18.66 && weight >= 700);
    const cr = ratio(fg, bg);
    // On a gradient wash: the ratio against its worst stop composited over the background beneath it.
    let washRatio = null;
    if (stops && stops.length) {
      washRatio = Math.min(...stops.map((st) => { const b = over(st, bg); return ratio(over([fg0[0], fg0[1], fg0[2], fg0[3] * opacity], b), b); }));
    }
    items.push({
      tag: el.tagName.toLowerCase(),
      text: text.slice(0, 70),
      chars: text.length,
      family: s.fontFamily.split(",")[0].replace(/["']/g, "").trim(),
      size,
      weight,
      color: hex(fg0),
      alpha: +(fg0[3] * opacity).toFixed(2),
      token: nearest(fg0),
      bg: hex(bg),
      ratio: +cr.toFixed(2),
      need: large ? 3 : 4.5,
      pass: cr >= (large ? 3 : 4.5),
      onImage: image,
      washRatio: washRatio === null ? null : +washRatio.toFixed(2),
      washPass: washRatio === null ? null : washRatio >= (large ? 3 : 4.5),
      y: Math.round(r.top + scrollY),
    });
  }
  return {
    items,
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    height: document.documentElement.scrollHeight,
  };
}

function summarize(m) {
  const measured = m.items.filter((i) => !i.onImage);
  const count = (arr, key) => arr.reduce((o, i) => ((o[key(i)] = (o[key(i)] || 0) + 1), o), {});
  const bungee = m.items.filter((i) => /bungee/i.test(i.family));
  return {
    textElements: m.items.length,
    fontSizes: count(m.items, (i) => i.size),
    families: count(m.items, (i) => i.family),
    combos: Object.keys(count(m.items, (i) => `${i.family}/${i.size}/${i.weight}`)).length,
    bungee: { elements: bungee.length, chars: bungee.reduce((s, i) => s + i.chars, 0), samples: bungee.map((i) => `${i.text} (${i.size}px)`) },
    colorRoles: count(m.items, (i) => i.token),
    failures: measured.filter((i) => !i.pass).map(({ text, ratio, need, color, bg, size, weight }) => ({ text, ratio, need, color, bg, size, weight })),
    onImage: m.items.filter((i) => i.onImage).map(({ text, color, onImage, washRatio }) => ({ text, color, onImage, washRatio })),
    washFailures: m.items.filter((i) => i.washPass === false).map(({ text, washRatio, need, color, onImage }) => ({ text, washRatio, need, color, onImage })),
    washWorst: Math.min(...m.items.filter((i) => i.washRatio !== null).map((i) => i.washRatio / i.need), Infinity),
    horizontalScroll: m.scrollWidth > m.clientWidth,
  };
}

async function scrollThrough(page) {
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  const vh = page.viewportSize().height;
  for (let y = 0; y < h; y += Math.round(vh * 0.8)) {
    await page.evaluate((v) => window.scrollTo(0, v), y);
    await page.waitForTimeout(120);
  }
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ["--disable-dev-shm-usage", "--disable-gpu"] });
  const summary = [];
  try {
    for (const state of STATES) {
      for (const { w, h } of WIDTHS) {
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce", deviceScaleFactor: 1 });
        if (state === "signed-in") {
          await ctx.addCookies([{ name: "authjs.session-token", value: process.env.LTFT_SESSION, url: base }]);
        }
        const page = await ctx.newPage();
        for (const p of PAGES) {
          if (only.length && !only.includes(p.name)) continue;
          const id = `${p.name}-${state}-${w}`;
          try {
            await page.goto(base + p.path, { waitUntil: "load", timeout: 90000 });
            await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
            await page.evaluate(() => document.fonts.ready);
            await scrollThrough(page);
            if (p.open) await p.open(page);
            const m = await page.evaluate(measure);
            const s = summarize(m);
            fs.writeFileSync(path.join(out, `${id}.json`), JSON.stringify({ page: p.name, path: p.path, state, width: w, url: page.url(), summary: s, items: m.items }, null, 1));
            if (!noShots) {
              await page.screenshot({ path: path.join(out, `${id}-top.png`) });
              if (!p.open) await page.screenshot({ path: path.join(out, `${id}-full.png`), fullPage: true });
            }
            summary.push({ id, url: page.url(), sizes: Object.keys(s.fontSizes).map(Number).sort((a, b) => a - b), bungeeChars: s.bungee.chars, failures: s.failures.length, onImage: s.onImage.length, washFailures: s.washFailures.length, hscroll: s.horizontalScroll });
            console.log(`${id}: ${s.textElements} texts, ${s.failures.length} failures, ${s.washFailures.length} on washes (worst ${s.washWorst === Infinity ? "-" : s.washWorst.toFixed(2)}x need), bungee ${s.bungee.chars} chars, hscroll ${s.horizontalScroll}`);
          } catch (e) {
            console.log(`${id}: ERROR ${e.message.split("\n")[0]}`);
            summary.push({ id, error: e.message.split("\n")[0] });
          }
        }
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
  }
  fs.writeFileSync(path.join(out, "summary.json"), JSON.stringify(summary, null, 1));
})();
