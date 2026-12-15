// Render today's lyric Reel: a 1080x1920 card in the site's style, with the
// home page's sea lines drifting under the lyric, recorded for the length of
// the audio clip. Logo, fonts and colours come from scripts/brand.mjs.
//
// Usage: node scripts/reel_render.mjs DAY_JSON CLIP_SECONDS OUT.webm
//   DAY_JSON: {"line","song","album","year","day"}
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
import { installBrand } from "./brand.mjs";

const [dayFile, seconds, out] = process.argv.slice(2);
const day = JSON.parse(readFileSync(dayFile, "utf8"));
const ms = Math.round(parseFloat(seconds) * 1000) + 400;

const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
await installBrand(page);

const b64 = await page.evaluate(async ({ day, ms }) => {
  const W = 1080, H = 1920, P = day.day % 2 ? WCH.PAL.ivory : WCH.PAL.navy;   // alternate like the cards
  const mk = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c; };
  const bg = mk(); WCH.paper(bg.getContext("2d"), W, H, P);

  // Words on their own layer, inside the area Instagram keeps clear.
  const tx = mk(), w = WCH.words(tx.getContext("2d"), W, P, { top: 250, bottom: H - 360, logo: 58, from: 400, to: 1190, size: 124, maxLines: 6,
    kicker: "Lyric of the day", line: day.line, song: day.song, sub: `${day.album} · ${day.year}` });

  // The sea drifts slowly under the words.
  const sea = WCH.makeSea(W, H, P, WCH.hash("reel" + day.day), Math.min(Math.max(w.end + 230, H * .66), H * .74));
  const cv = mk(), ctx = cv.getContext("2d");
  function frame(t) { ctx.drawImage(bg, 0, 0); sea(ctx, t, ms / 1000); ctx.drawImage(tx, 0, 0); }

  frame(0);
  const stream = cv.captureStream(30);
  const rec = new MediaRecorder(stream, { mimeType: "video/webm;codecs=vp9", videoBitsPerSecond: 12e6 });
  const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  const done = new Promise(r => rec.onstop = r);
  rec.start(250);
  const t0 = performance.now();
  await new Promise(resolve => {
    (function loop() {
      const t = (performance.now() - t0) / 1000;
      frame(t);
      if (t * 1000 < ms) requestAnimationFrame(loop); else resolve();
    })();
  });
  rec.stop(); await done;
  const buf = await new Blob(chunks, { type: "video/webm" }).arrayBuffer();
  let s = ""; const u8 = new Uint8Array(buf);
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}, { day, ms });

await browser.close();
writeFileSync(out, Buffer.from(b64, "base64"));
console.log(`Rendered ${out} (${(b64.length * 0.75 / 1e6).toFixed(1)} MB) for day ${day.day}: ${day.line}`);
