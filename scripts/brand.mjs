// The West Coast Hearts look, shared by the still cards, the Reels and the
// horoscope Stories: the heart logo, the lettering (Josefin Sans, with the open A
// in "WCH Display"), the navy and ivory papers, and the sea lines.
// Everything is loaded from this repository, so a change to the website's
// fonts can't change the posts.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "fonts");
const b64 = f => readFileSync(join(dir, f)).toString("base64");

/** Adds window.WCH to a page. Call it once, before drawing. */
export async function installBrand(page) {
  const fonts = [["WCH Text", "300", b64("josefin-sans-300.woff2")], ["WCH Text", "400", b64("josefin-sans-400.woff2")],
    ["WCH Text", "600", b64("josefin-sans-600.woff2")], ["WCH Display", "600", b64("wch-display.woff2")]];
  const logo = JSON.parse(readFileSync(join(dir, "logo.json"), "utf8"));
  await page.evaluate(async ({ fonts, logo }) => {
    for (const [family, weight, data] of fonts) {
      const f = new FontFace(family, `url(data:font/woff2;base64,${data})`, { weight });
      document.fonts.add(await f.load());
    }
    const PAL = {
      ivory: { bg: "#efe9de", text: "#1d2540", sub: "#3a4552", line: "#7f8c97", lineA: .42, grain: [.45, .42, .38, .045] },
      navy: { bg: "#1d2540", text: "#fff6ea", sub: "#c3c8d6", line: "#8f9ab8", lineA: .40, grain: [.60, .62, .70, .05] },
    };
    const TEXT = '"WCH Text"', DISPLAY = '"WCH Display"';
    const heart = new Path2D(logo.heart), word = new Path2D(logo.word);
    // The heart and "WEST COAST HEARTS", drawn h pixels tall from its top left corner.
    function drawLogo(ctx, x, y, h, color) {
      const k = h / logo.h; ctx.save(); ctx.fillStyle = color; ctx.translate(x, y); ctx.scale(k, k);
      ctx.fill(heart, "evenodd");
      ctx.translate(logo.wordX, logo.wordY); ctx.scale(logo.wordScale, logo.wordScale); ctx.fill(word); ctx.restore();
    }
    const spaced = (ctx, px) => { ctx.letterSpacing = px ? px + "px" : "0px"; };
    function wrap(ctx, text, maxW) {
      const out = []; let line = "";
      for (const w of text.split(" ")) { const t = line ? line + " " + w : w; if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; }
      if (line) out.push(line); return out;
    }
    function balance(ctx, text, maxW) {
      let lines = wrap(ctx, text, maxW), w = maxW;
      while (w > maxW * .55) { const t = wrap(ctx, text, w - 20); if (t.length > lines.length) break; w -= 20; lines = t; }
      return lines;
    }
    const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
    function makeNoise(seed) {
      let s = seed >>> 0; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
      const P = Array.from({ length: 512 }, rnd), f = t => t * t * (3 - 2 * t);
      return v => { const i = Math.floor(v), fr = v - i, a = P[i & 511], b = P[(i + 1) & 511]; return a + (b - a) * f(fr); };
    }
    function grain(ctx, g) {
      const c = document.createElement("canvas"); c.width = c.height = 360;
      const x = c.getContext("2d"), d = x.createImageData(360, 360);
      for (let i = 0; i < d.data.length; i += 4) { const v = Math.random(); d.data[i] = g[0] * 255 * v; d.data[i + 1] = g[1] * 255 * v; d.data[i + 2] = g[2] * 255 * v; d.data[i + 3] = 255 * g[3] * Math.random(); }
      x.putImageData(d, 0, 0); return ctx.createPattern(c, "repeat");
    }
    function paper(ctx, W, H, p) { ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H); ctx.fillStyle = grain(ctx, p.grain); ctx.fillRect(0, 0, W, H); }
    // The sea lines from the home page. t moves them (seconds); ms is the whole length.
    function makeSea(W, H, p, seed, horizon, N = 18) {
      const terrain = makeNoise(seed), hand = Array.from({ length: N }, (_, i) => makeNoise(seed + 11 + i)), weight = makeNoise(seed + 5);
      const g = (v, c, w) => Math.exp(-(((v - c) / w) ** 2)), swellH = Math.min(H * .1, 190), swellW = W * .3, span = H - horizon;
      const start = .3 + (seed % 40) / 100;
      return (ctx, t = 0, secs = 1) => {
        const c1 = W * (start + .35 * t / secs) + Math.sin(t * .9) * W * .05, c2 = W * (start > .5 ? .12 : .9) + Math.cos(t * .7) * W * .04;
        ctx.save(); ctx.globalAlpha = p.lineA; ctx.strokeStyle = p.line; ctx.lineCap = ctx.lineJoin = "round";
        for (let i = 0; i < N; i++) {
          const k = i / (N - 1), base = horizon + span * (k * 1.04) + (terrain(k * 6 + 3) - .5) * span * .02, lift = (1 - k) ** 1.15;
          ctx.beginPath();
          for (let s = 0; s <= 160; s++) {
            const x = s / 160 * W, u = x / W;
            const y = base - swellH * lift * g(x, c1, swellW * (.8 + .5 * k)) - swellH * .45 * lift * g(x, c2, swellW * .7)
              + (terrain(u * 2.4 + t * .35 + k * .5) - .5) * H * .02 * (.4 + k) + (hand[i](u * 18 + i * 3) - .5) * 1.8;
            s ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
          }
          ctx.lineWidth = 1.6 + weight(i * .6) * 1.2; ctx.stroke();
        }
        ctx.restore();
      };
    }
    // Logo, optional kicker, the lyric, the song and album, and the web address.
    // Returns the y where the words end.
    function words(ctx, W, p, o) {
      const M = 96, maxW = W - M * 2, LH = 1.17;
      ctx.textBaseline = "alphabetic";
      drawLogo(ctx, M, o.top, o.logo || 50, p.text);
      ctx.fillStyle = p.sub; ctx.font = `600 22px ${TEXT}`; spaced(ctx, 5); ctx.fillText("WESTCOASTHEARTS.COM", M, o.bottom); spaced(ctx, 0);
      let y = o.from;
      if (o.kicker) { ctx.font = `600 32px ${DISPLAY}`; spaced(ctx, 6); ctx.fillText(o.kicker.toUpperCase(), M, y + 26); spaced(ctx, 0); y += 74; }
      const tail = 132, room = o.to - y - tail;
      let size = o.size, lines;
      for (;; size -= 3) {
        ctx.font = `300 ${size}px ${TEXT}`; lines = balance(ctx, "“" + o.line + "”", maxW);
        if ((lines.length <= o.maxLines && lines.length * size * LH <= room && lines.every(l => ctx.measureText(l).width <= maxW)) || size <= 50) break;
      }
      if (o.anchor === "bottom") y += Math.max(0, room - lines.length * size * LH);
      const hang = ctx.measureText("“").width;
      ctx.fillStyle = p.text;
      lines.forEach((l, i) => ctx.fillText(l, i ? M : M - hang, y + size * .78 + i * size * LH));
      y += size * .78 + (lines.length - 1) * size * LH + 88;
      ctx.font = `600 40px ${TEXT}`; ctx.fillText(o.song, M, y);
      ctx.fillStyle = p.sub; ctx.font = `400 30px ${TEXT}`; ctx.fillText(o.sub, M, y + 46);
      return { end: y + 60, size, lines: lines.length };
    }
    window.WCH = { PAL, TEXT, DISPLAY, drawLogo, paper, makeSea, words, hash };
  }, { fonts, logo });
}
