// Draw the still lyric cards (1080x1350) from posts.json.
// Usage: node scripts/lyric_cards.mjs OUT_DIR [FIRST] [LAST]
import { chromium } from "playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { installBrand } from "./brand.mjs";

const [out = "cards", first = "1", last = "365"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const posts = JSON.parse(readFileSync("posts.json", "utf8")).filter(p => p.day >= +first && p.day <= +last);
const browser = await chromium.launch(), page = await browser.newPage();
await installBrand(page);
let small = [];
for (const post of posts) {
  const r = await page.evaluate(d => {
    const W = 1080, H = 1350, p = d.day % 2 ? WCH.PAL.ivory : WCH.PAL.navy;
    const c = document.createElement("canvas"); c.width = W; c.height = H; const ctx = c.getContext("2d");
    WCH.paper(ctx, W, H, p);
    WCH.makeSea(W, H, p, WCH.hash("card" + d.day), 985, 14)(ctx);
    const w = WCH.words(ctx, W, p, { top: 92, bottom: H - 84, from: 250, to: 845, size: 112, maxLines: 5, anchor: "bottom", line: d.lyric, song: d.song, sub: `${d.album} · ${d.year}` });
    return { jpg: c.toDataURL("image/jpeg", .8), ...w };
  }, post);
  writeFileSync(join(out, String(post.day).padStart(3, "0") + ".jpg"), Buffer.from(r.jpg.split(",")[1], "base64"));
  if (r.size <= 62 || r.end > 860) small.push([post.day, r.size, r.lines, Math.round(r.end)]);
}
await browser.close();
console.log(`Drew ${posts.length} cards into ${out}/`, small.length ? "check: " + JSON.stringify(small) : "");
