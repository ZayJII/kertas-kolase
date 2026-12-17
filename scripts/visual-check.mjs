#!/usr/bin/env node
// Pixel pass: npm run visual -- <slug>   (or npm run validate -- <slug> --pixels)   |   --reel=<reel.json>   |   --self-test
// Renders stills (never a video) from one Remotion bundle and reads the real pixels where the layout model can only
// guess: what lies under each settled cutout stamp just before it lands (backdrop texture, stickers, chips, all layers).
// The model (scripts/layout-check.mjs stamp-dark, stamp-busy) only sees sticker PNGs; a stamp over a busy backdrop or
// over two stickers at once needs this pass.
// When to run: after the layout is final and before a render, for any reel with a cutout stamp; and whenever a stamp
// or the sticker or backdrop under it moves. Cost: 2 stills per stamp plus one bundle (about 15 to 30 s).
// Findings (warnings, like their model twins):
//   stamp-busy-px  share of dark pixels (luminance under 0.45) under the stamp letters at or above BUSY_PX
//   stamp-dark-px  mean luminance under the stamp letters below DARK_PX
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { layoutCheck, stampBoxes, readPng } from "./layout-check.mjs";
import { sceneFrames } from "../src/lib/durations.ts";

const root = path.resolve(import.meta.dirname, "..");
// Thresholds, measured 17 Dec 2026 with --debug (fixtures in test/visual/expected.json). Dark share under the letters:
// clean stamps 0.00 to 0.21 (hello girls 0.00, at first 0.19, hello bell 0.21); hard to read 0.49 (hello girls before its
// fix), 0.51 (checks-bad stamp-busy), 0.63 (at pick, the cream screen bars cut "@ = AT"). at-bad first measures 0.35 because
// captions sit under it (already the error stamp-caption). 0.40 sits in the gap with room on both sides.
const BUSY_PX = 0.40;
// mean luminance: clean 0.50 and up (at pick 0.50 is caught as busy instead); hello-bad girls on the dark cords 0.44.
// Same line as the model's STAMP_DARK.
const DARK_PX = 0.45;

const lum = (px, i) => (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255;
export function regionStats(img, box) {
  const x0 = Math.max(0, Math.floor(box.x0)), x1 = Math.min(img.w, Math.ceil(box.x1)), y0 = Math.max(0, Math.floor(box.y0)), y1 = Math.min(img.h, Math.ceil(box.y1));
  let n = 0, sum = 0, dark = 0;
  for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { const l = lum(img.px, (y * img.w + x) * img.ch); n++; sum += l; if (l < 0.45) dark++; }
  return n ? { luma: sum / n, dark: dark / n, n } : null;
}

let bundled = null;
async function renderer() {
  if (bundled) return bundled;
  const { bundle } = await import("@remotion/bundler");
  const { renderStill, selectComposition } = await import("@remotion/renderer");
  const serveUrl = await bundle({ entryPoint: path.join(root, "src", "index.ts") });
  bundled = { serveUrl, renderStill, selectComposition };
  return bundled;
}

export async function visualCheck(reel, { slug = "reel", debug = false } = {}) {
  layoutCheck(reel);
  const targets = stampBoxes.map((b) => ({ ...b }));
  const out = [];
  if (!targets.length) return out;
  const fps = reel.format?.fps ?? 30, starts = []; let at = 0;
  for (const s of reel.scenes) { starts.push(at); at += sceneFrames(s.timing.voEnd, fps); }
  const { serveUrl, renderStill, selectComposition } = await renderer();
  const composition = await selectComposition({ serveUrl, id: "Reel", inputProps: reel });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kk-visual-"));
  for (const t of targets) {
    // the frame before the stamp is drawn (it appears from stampAt + 2), camera close to the settled pose
    const frame = starts[t.index] + t.stampAt + 1, file = path.join(dir, t.scene + ".png");
    await renderStill({ composition, serveUrl, output: file, frame, inputProps: reel });
    const st = regionStats(readPng(file), t.ink);
    if (!st) continue;
    if (debug) console.log("dbg " + slug + " " + t.scene + " \"" + t.text + "\" luma " + st.luma.toFixed(2) + " dark " + st.dark.toFixed(2));
    if (st.dark >= BUSY_PX && st.luma >= DARK_PX) out.push({ level: "warn", code: "stamp-busy-px", scene: t.scene, f: t.stampAt + 1, got: Math.round(st.dark * 100) + "% dark pixels under the letters", limit: "under " + Math.round(BUSY_PX * 100) + "%", msg: "stamp \"" + t.text + "\" lands on a busy mix of light and dark pixels (rendered still)", fix: "put the stamp on one plain light area or on the backdrop" });
    if (st.luma < DARK_PX) out.push({ level: "warn", code: "stamp-dark-px", scene: t.scene, f: t.stampAt + 1, got: "mean luminance " + st.luma.toFixed(2), limit: "min " + DARK_PX, msg: "stamp \"" + t.text + "\" lands on dark pixels (rendered still); a multiply stamp disappears there", fix: "put the stamp on light paper or on the backdrop" });
  }
  fs.rmSync(dir, { recursive: true, force: true });
  return out;
}

if (process.argv[1]?.endsWith("visual-check.mjs")) {
  const a = process.argv.slice(2), debug = a.includes("--debug");
  if (a[0] === "--self-test") {
    const exp = JSON.parse(fs.readFileSync(path.join(root, "test", "visual", "expected.json"), "utf8"));
    let bad = 0;
    for (const [name, want] of Object.entries(exp)) {
      const file = fs.existsSync(path.join(root, "test", "layout", name + ".reel.json")) ? path.join(root, "test", "layout", name + ".reel.json") : path.join(root, "content", name, "reel.json");
      const got = (await visualCheck(JSON.parse(fs.readFileSync(file, "utf8")), { slug: name, debug })).map((x) => x.scene + ":" + x.code).sort();
      const ok = JSON.stringify(got) === JSON.stringify([...want].sort()); if (!ok) bad++;
      console.log((ok ? "ok   " : "FAIL ") + name + "  " + (ok ? got.length + " findings as expected" : "got [" + got.join(", ") + "], want [" + want.join(", ") + "]"));
    }
    console.log(bad ? bad + " visual fixture(s) failed" : "visual self-test ok");
    process.exit(bad ? 1 : 0);
  }
  const reelArg = a.find((x) => x.startsWith("--reel=")), slug = a.find((x) => !x.startsWith("--"));
  if (!reelArg && !slug) { console.error("usage: visual-check.mjs <slug> | --reel=<reel.json> | --self-test  [--debug]"); process.exit(1); }
  const file = reelArg ? reelArg.split("=")[1] : path.join(root, "content", slug, "reel.json");
  const f = await visualCheck(JSON.parse(fs.readFileSync(file, "utf8")), { slug: slug ?? file, debug });
  for (const x of f) console.log("WARN " + x.code + " " + x.scene + " f" + x.f + " got " + x.got + " vs " + x.limit + " > " + x.fix);
  console.log("visual " + (slug ?? file) + ": " + f.length + " warning(s)");
}
