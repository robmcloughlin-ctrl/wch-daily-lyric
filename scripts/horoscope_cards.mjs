// Render today's 12 lyric-horoscope Story cards (1080x1920). The lines come
// from the site's own code, so Instagram always shows the same line as
// westcoasthearts.com/horoscope for each sign. The look comes from scripts/brand.mjs.
//
// Usage: node scripts/horoscope_cards.mjs OUT_DIR
// Writes OUT_DIR/<date>-NN-<sign>.jpg and OUT_DIR/<date>.json
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { installBrand } from "./brand.mjs";

const out = process.argv[2] || "stories-out";
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ timezoneId: "America/Los_Angeles", viewport: { width: 1200, height: 900 } });
await page.goto(`${process.env.SITE_URL || "https://westcoasthearts.com"}/horoscope`, { waitUntil: "networkidle" });
await installBrand(page);

const cards = await page.evaluate(async () => {
  const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const md = now.toLocaleDateString("en-US", { month: "long", day: "numeric" });
  // Room for Instagram's header (top) and reply bar (bottom).
  function story(ctx, W, H, p, seed, o) {
    WCH.paper(ctx, W, H, p); WCH.makeSea(W, H, p, seed, H * .755)(ctx);
    WCH.words(ctx, W, p, { top: 250, bottom: H - 260, logo: 58, from: 410, to: 1270, size: 128, maxLines: 7, ...o });
  }
  return SIGNS.map(([sign], i) => {
    const [line, song, album, year] = POOL[hashStr(dayKey + "|" + sign) % POOL.length];
    const c = document.createElement("canvas"); c.width = 1080; c.height = 1920;
    story(c.getContext("2d"), 1080, 1920, i % 2 ? WCH.PAL.navy : WCH.PAL.ivory, hashStr(dayKey + sign),
      { kicker: `${sign}, ${md}`, line, song, sub: `${album} · ${year}` });
    return { date, n: i + 1, sign, line, song, album, year, jpg: c.toDataURL("image/jpeg", 0.92) };
  });
});
await browser.close();

const date = cards[0].date;
const index = cards.map(({ jpg, ...rest }) => {
  const file = `${date}-${String(rest.n).padStart(2, "0")}-${rest.sign.toLowerCase()}.jpg`;
  writeFileSync(join(out, file), Buffer.from(jpg.split(",")[1], "base64"));
  return { ...rest, file };
});
writeFileSync(join(out, `${date}.json`), JSON.stringify(index, null, 1) + "\n");
console.log(`Rendered ${index.length} horoscope cards for ${date}.`);
for (const c of index) console.log(`  ${c.sign}: ${c.line} (${c.song})`);
