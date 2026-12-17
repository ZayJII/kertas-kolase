#!/usr/bin/env node
// Layout check before render: computes boxes from content/<slug>/reel.json and the layout constants of the engine,
// so collisions that used to show up only in a rendered video are caught without rendering anything.
// Usage: npm run layout -- <slug>   |   node scripts/layout-check.mjs --reel=<path/to/reel.json>   |   --self-test
//
// Model (mirrors src/, keep in step when those files change):
//  captions   src/components/Captions.tsx: chunks of up to 3 words / 22 chars, Anton 97 px chips, rows of 940 px,
//             bottom edge y 1500, so one row is about y 1378 to 1500 and a wrapped row grows upward. Not in the camera.
//  camera     src/scenes/index.tsx Scene: push-in scale(1 + 0.07k) rotate translate around a seeded origin.
//  stamp      cutout stamp (CutoutScene): Anton, border size/8.4, padding 4/30, rotate, scale(2.2 - 1.2 st).
//             clipping stamp (Clipping.tsx): Anton 52 px, right 84, bottom 24, rotate -9, scale(1.9 - 0.9 st) around its bottom centre.
//             st is the same spring as fall(); the stamp is drawn once st > 0.02 (first visible frame stampAt + 2).
//             The hook title size is fitted by src/lib/hookFit.ts so the title block ends above the caption band.
//  hook       Hook: kicker (Oswald 700 64 px) + title lines (Anton size * 1.12, wrapped at 1040 px) + sub chip, centred
//             in y 260 to 1280; each title line has a full width backing from -4% to +9% of its height (coral strip).
//  stickers   Cutout.tsx: PNG aspect from the file header, seeded x jitter, depth drift, rotation.
//  subjects   assets/cutouts.json "subject": [x0, y0, x1, y1] as fractions of the sticker image, the part a stamp must
//             never cover (for example the @ glyph of at_keycap). Without it only a stamp hiding half the sticker counts.
// Text widths come from scripts/font-metrics.json (python3 scripts/make-font-metrics.py). Accuracy is a few px.
//
// Findings: "error" = a stamp or title under a caption, a stamp on a sticker subject, a hidden hook sticker or sub chip,
// a clipping stamp off its paper, or a sub chip that repeats the narration (npm run check and render.mjs refuse).
// "note" = a stamp border that tucks under a
// caption for the first slam pose only (2 frames), tolerated.
import fs from "node:fs";
import path from "node:path";
import { spring } from "remotion";
import { sceneFrames, SCENE_LEAD } from "../src/lib/durations.ts";
import { hookTitleSize } from "../src/lib/hookFit.ts";

const root = path.resolve(import.meta.dirname, "..");
const FM = JSON.parse(fs.readFileSync(path.join(root, "scripts", "font-metrics.json"), "utf8"));
const W = 1080, CAP_BOTTOM = 1500, CAP_SIDE = 70, CAP_SIZE = 97, CAP_ROW = CAP_SIZE * 1.05 + 20, CAP_GAP = 18;
const TOL = 150; // px² of overlap ignored (anti-aliasing, cut-edge jitter)

export const textW = (font, size, text, ls = 0) => [...String(text)].reduce((w, ch) => w + (FM[font].advance[ch] ?? FM[font].fallback) * size + ls, 0);
const lineH = (font, size) => FM[font].lineHeight * size;

// ---- engine helpers, copied from src/lib/motion.ts ----
const stepFrame = (frame, fps = 30, stepFps = 10) => { const hold = Math.max(1, Math.round(fps / stepFps)); return Math.floor(frame / hold) * hold; };
const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const fall = (frame, fps, delay, stepFps = 15) => spring({ frame: stepFrame(Math.max(0, frame - delay), fps, stepFps), fps, config: { damping: 11, stiffness: 140, mass: 0.7 } });
const norm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
const cueFrame = (words, match, fps, fallbackSec = 0.5) => { if (!match) return Math.round((fallbackSec + SCENE_LEAD) * fps); const m = norm(match); const hit = words.find((x) => norm(x.w).includes(m)); return Math.round(((hit ? hit.start : fallbackSec) + SCENE_LEAD) * fps); };

// ---- geometry ----
const rad = (d) => (d * Math.PI) / 180;
const rectPoly = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const rotScale = (poly, cx, cy, deg, s = 1) => { const c = Math.cos(rad(deg)), n = Math.sin(rad(deg)); return poly.map(([x, y]) => { const dx = (x - cx) * s, dy = (y - cy) * s; return [cx + dx * c - dy * n, cy + dx * n + dy * c]; }); };
const area = (p) => Math.abs(p.reduce((a, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return a + x * v - u * y; }, 0)) / 2;
// convex clip (Sutherland-Hodgman); both polygons convex, any winding
const clip = (subject, clipper) => {
  const sgn = Math.sign(clipper.reduce((a, [x, y], i) => { const [u, v] = clipper[(i + 1) % clipper.length]; return a + x * v - u * y; }, 0)) || 1;
  let out = subject;
  for (let i = 0; i < clipper.length && out.length; i++) {
    const a = clipper[i], b = clipper[(i + 1) % clipper.length];
    const side = (p) => sgn * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
    const inp = out; out = [];
    for (let j = 0; j < inp.length; j++) {
      const p = inp[j], q = inp[(j + 1) % inp.length], sp = side(p), sq = side(q);
      if (sp >= 0) out.push(p);
      if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
  }
  return out;
};
const overlap = (a, b) => { const c = clip(a, b); return c.length > 2 ? area(c) : 0; };
const ys = (p) => p.map((q) => q[1]);
const r0 = (v) => Math.round(v);

// camera of scene <index> at scene frame f (Scene in src/scenes/index.tsx)
const camera = (index, dur, f, fps) => {
  const k = stepFrame(f, fps, 15) / dur, r = rng(index * 7 + 3), dir = r() > 0.5 ? 1 : -1;
  const ox = ((35 + r() * 30) / 100) * 1080, oy = ((35 + r() * 30) / 100) * 1920;
  const s = 1 + 0.07 * k, a = rad(dir * 0.7 * k), tx = dir * -10 * k, ty = -8 * k, c = Math.cos(a), n = Math.sin(a);
  return (poly) => poly.map(([x, y]) => { const dx = x - ox + tx, dy = y - oy + ty; return [ox + s * (dx * c - dy * n), oy + s * (dx * n + dy * c)]; });
};

// ---- captions (src/components/Captions.tsx) ----
export const chunkWords = (words, maxWords = 3, maxChars = 22) => {
  const out = []; let cur = [];
  for (const w of words) {
    const len = [...cur, w].map((x) => x.w).join(" ").length;
    if (cur.length && (cur.length >= maxWords || len > maxChars)) { out.push(cur); cur = []; }
    cur.push(w);
    if (/[.,!?]$/.test(w.w)) { out.push(cur); cur = []; }
  }
  if (cur.length) out.push(cur);
  return out;
};
const captionAt = (chunks, f, fps) => {
  const t = f / fps - SCENE_LEAD;
  if (!chunks.length || t < chunks[0][0].start - 0.05) return null;
  const idx = chunks.findIndex((c, i) => t >= c[0].start - 0.05 && (i === chunks.length - 1 || t < chunks[i + 1][0].start - 0.05));
  if (idx < 0) return null;
  const chunk = chunks[idx];
  if (t > chunk[chunk.length - 1].end + 0.6) return null;
  return chunk;
};
// row rectangles of one caption chunk (flex-wrap, centred, gap 18, bottom edge at y 1500)
export const captionRows = (chunk) => {
  const max = W - 2 * CAP_SIDE, rows = [[]];
  let wsum = 0;
  for (const w of chunk) {
    const cw = textW("anton", CAP_SIZE, w.w.toUpperCase()) + 46;
    if (rows[rows.length - 1].length && wsum + CAP_GAP + cw > max) { rows.push([]); wsum = 0; }
    wsum += (rows[rows.length - 1].length ? CAP_GAP : 0) + cw;
    rows[rows.length - 1].push(cw);
  }
  return rows.map((r, i) => {
    const width = r.reduce((a, b) => a + b, 0) + CAP_GAP * (r.length - 1);
    const bottom = CAP_BOTTOM - (rows.length - 1 - i) * (CAP_ROW + CAP_GAP);
    return rectPoly(W / 2 - width / 2, bottom - CAP_ROW, width, CAP_ROW);
  });
};
const capText = (chunk) => chunk.map((w) => w.w).join(" ").toUpperCase();

// ---- stickers ----
const stickerInfo = (src) => {
  const file = path.join(root, "public", src.startsWith("cutouts/") ? "cutouts-cutpaper-art/" + src.slice(8) : src);
  if (!fs.existsSync(file)) return null;
  const hd = fs.readFileSync(file).subarray(16, 24);
  return { aspect: hd.readUInt32BE(4) / hd.readUInt32BE(0), name: path.basename(src, ".png") };
};
// settled sticker polygon (Cutout.tsx): x jitter from rng(seed), drift by depth, rotation about its centre
const stickerPoly = (c, seed, f, fps, sub = [0, 0, 1, 1]) => {
  const info = stickerInfo(c.src); if (!info) return null;
  const depth = c.depth ?? 1, dx = (rng(seed)() - 0.5) * 20 * depth, drift = (stepFrame(f, fps, 12) / fps) * 10 * (depth - 1);
  const x = c.x + dx + drift, y = c.y + drift * 0.5, w = c.w, h = c.w * info.aspect;
  let [s0, t0, s1, t1] = sub; if (c.flip) [s0, s1] = [1 - s1, 1 - s0];
  return rotScale(rectPoly(x + s0 * w, y + t0 * h, (s1 - s0) * w, (t1 - t0) * h), x + w / 2, y + h / 2, c.rot ?? 0);
};

// ---- the check ----
export function layoutCheck(reel, { registry } = {}) {
  const reg = registry ?? JSON.parse(fs.readFileSync(path.join(root, "assets", "cutouts.json"), "utf8"));
  const fps = reel.format?.fps ?? 30, out = [];
  const add = (level, scene, kind, msg) => out.push({ level, scene, kind, msg });
  if (!reel.scenes.every((s) => s.timing?.words)) { add("note", "-", "timing", "no word timing yet (npm run tts), layout not checked"); return out; }
  reel.scenes.forEach((sc, index) => {
    const p = sc.props ?? {}, dur = sceneFrames(sc.timing.voEnd, fps), chunks = chunkWords(sc.timing.words);
    const cam = (f) => camera(index, dur, f, fps);

    if (sc.type === "cutout" && p.stamp) {
      const size = p.stamp.size ?? 118, b = Math.round(size / 8.4);
      const sw = textW("anton", size, p.stamp.text) + 60 + 2 * b, sh = lineH("anton", size) + 8 + 2 * b;
      const sx = p.stamp.x ?? 160, sy = p.stamp.y ?? 1100, rot = p.stamp.rot ?? -12;
      const stampAt = cueFrame(sc.timing.words, p.stamp.cue, fps, 3);
      const poly = (f) => { const st = fall(f, fps, stampAt, 20); return st > 0.02 ? { st, scale: 2.2 - 1.2 * st, poly: cam(f)(rotScale(rectPoly(sx, sy, sw, sh), sx + sw / 2, sy + sh / 2, rot, 2.2 - 1.2 * st)) } : null; };
      // 1. stamp over a caption, from the first visible slam frame until it settles. The letters (ink box: cap height
      // above the baseline) must stay off the caption chips; the outer border may tuck under a chip during the slam only.
      const ix = sx + b + 30, iy = sy + b + 4 + (FM.anton.ascent - FM.anton.capHeight) * size, iw = textW("anton", size, p.stamp.text), ih = FM.anton.capHeight * size;
      const ink = (f) => { const st = fall(f, fps, stampAt, 20); return cam(f)(rotScale(rectPoly(ix, iy, iw, ih), sx + sw / 2, sy + sh / 2, rot, 2.2 - 1.2 * st)); };
      let worst = null;
      for (let f = stampAt + 2; f <= Math.min(stampAt + 20, dur - 1); f++) {
        const s = poly(f), cap = captionAt(chunks, f, fps); if (!s || !cap) continue;
        const rows = captionRows(cap), top = Math.min(...rows.flatMap(ys));
        const measure = (poly) => { const hit = rows.map((r) => clip(poly, r)).filter((c) => c.length > 2); return { ov: hit.reduce((a, c) => a + area(c), 0), depth: Math.max(0, ...hit.map((c) => Math.max(...ys(c)) - Math.min(...ys(c)))) }; };
        const box = measure(s.poly), letters = measure(ink(f));
        if (process.env.LAYOUT_DEBUG) console.log("dbg", sc.id, f, s.scale.toFixed(2), "letters", r0(letters.ov), "box", r0(box.ov), "depth", r0(box.depth));
        // blocking: the letters reach a caption, or the box still overlaps after the first slam pose (frames stampAt+2, +3)
        const firstPose = f < stampAt + 4, hits = letters.ov > TOL && letters.depth >= 12 ? "letters" : box.ov > TOL && box.depth >= 12 ? (firstPose ? "border" : "box") : null;
        if (!hits) continue;
        const rec = { f, ov: hits === "letters" ? letters.ov : box.ov, s, cap, top, hits };
        const rank = (x) => ({ border: 0, box: 1, letters: 2 })[x.hits] * 1e9 + x.ov;
        if (!worst || rank(rec) > rank(worst)) worst = rec;
      }
      if (worst) add(worst.hits === "border" ? "note" : "error", sc.id, "stamp-caption", "stamp \"" + p.stamp.text + "\" " + (worst.hits === "letters" ? "letters cover" : worst.hits === "box" ? "covers" : "border tucks under (first slam pose only, 2 frames, tolerated)") + " the caption \"" + capText(worst.cap) + "\" at scene frame " + worst.f + " (stampAt " + stampAt + ", scale " + worst.s.scale.toFixed(2) + "): stamp bottom y " + r0(Math.max(...ys(worst.s.poly))) + ", caption top y " + r0(worst.top) + ", overlap " + r0(worst.ov) + " px²");
      // 2. stamp over a sticker subject, from the slam peak to the end of the scene (the camera keeps pushing in)
      const settleF = Math.min(stampAt + 16, dur - 1);
      (p.figures ?? []).forEach((fig, i) => {
        const info = stickerInfo(fig.src); if (!info) return;
        const subj = reg[info.name]?.subject, seed = fig.seed ?? i + 1;
        let peak = { cov: 0 }, settled = 0;
        for (let f = stampAt + 2; f <= dur - 1; f++) {
          const s = poly(f); if (!s) continue;
          const target = cam(f)(stickerPoly(fig, seed, f, fps, subj ?? [0, 0, 1, 1])), cov = overlap(s.poly, target) / area(target);
          if (cov > peak.cov) peak = { cov, f, scale: s.scale };
          if (f >= settleF) settled = Math.max(settled, cov);
        }
        if (process.env.LAYOUT_DEBUG) console.log("dbg subject", sc.id, info.name, "peak", peak.cov.toFixed(3), "at", peak.f, "settled", settled.toFixed(3));
        if (subj ? peak.cov > 0.05 : settled > 0.5) add("error", sc.id, "stamp-subject", "stamp \"" + p.stamp.text + "\" covers " + Math.round(peak.cov * 100) + "% of " + (subj ? "the subject of " : "") + "sticker " + info.name + " at scene frame " + peak.f + " (scale " + peak.scale.toFixed(2) + "), " + Math.round(settled * 100) + "% once settled");
      });
    }

    if (sc.type === "clipping" && p.stamp) {
      // in the clipping's own box: card width 940 rotated -3 deg (height barely matters near the bottom edge, 640 assumed).
      // stamp: Anton 52 px, right 84, bottom 24, rotate -9, scale(1.9 - 0.9 st) around its bottom centre (transformOrigin 50% 100%).
      const cw = 940, ch = 640, text = String(p.stamp).toUpperCase();
      const sw = textW("anton", 52, text) + 48 + 20, sh = lineH("anton", 52) + 12 + 20;
      const stampAt = cueFrame(sc.timing.words, p.stampCue ?? String(p.stamp).split(" ").pop(), fps, 5);
      const x = cw - 84 - sw, y = ch - 24 - sh;
      const paper = rotScale(rectPoly(0, 0, cw, ch), cw / 2, ch / 2, -3);
      let worstOff = null;
      for (let f = stampAt + 2; f <= Math.min(stampAt + 20, dur - 1); f++) {
        const st = fall(f, fps, stampAt, 20); if (st <= 0.02) continue;
        const scale = 1.9 - 0.9 * st;
        const stamp = rotScale(rectPoly(x, y, sw, sh), x + sw / 2, y + sh, -9, scale);
        const off = 1 - overlap(stamp, paper) / area(stamp);
        // how far the lowest stamp corner sits below the paper's bottom edge
        const [a, b] = [paper[2], paper[3]], below = Math.max(...stamp.map(([px, py]) => ((b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1]))) * -1;
        if (off > 0.02 && (!worstOff || off > worstOff.off)) worstOff = { off, f, scale, below };
      }
      if (worstOff) add("error", sc.id, "stamp-paper", "clipping stamp \"" + text + "\" hangs off its paper: " + Math.round(worstOff.off * 100) + "% of the stamp is outside, up to " + r0(-worstOff.below) + " px below the bottom edge (scene frame " + worstOff.f + ", scale " + worstOff.scale.toFixed(2) + "). Fix in src/components/Clipping.tsx");
    }

    if (sc.type === "hook") {
      const F = hookTitleSize(p.lines ?? [], p.kicker, p.sub, p.size ?? 330) * 1.12, lines = p.lines ?? [];
      const kh = p.kicker ? lineH("oswald700", 64) + 20 : 0, kw = p.kicker ? textW("oswald700", 64, p.kicker, 6) + 68 : 0;
      const wrapped = lines.map((l) => { const rows = []; let cur = ""; for (const w of l.split(" ")) { const t = cur ? cur + " " + w : w; if (cur && textW("anton", F, t) > W - 40) { rows.push(cur); cur = w; } else cur = t; } if (cur) rows.push(cur); return rows; });
      const subH = p.sub ? 50 + lineH("specialelite", 52) + 16 : 0;
      const total = (p.kicker ? kh + 40 : 0) + wrapped.reduce((a, r) => a + r.length * F, 0) + subH;
      let y = 260 + (1020 - total) / 2;
      const parts = [];
      if (p.kicker) { parts.push({ what: "kicker", poly: rotScale(rectPoly(W / 2 - kw / 2, y, kw, kh), W / 2, y + kh / 2, -3) }); y += kh + 40; }
      wrapped.forEach((rows, i) => {
        const h = rows.length * F, wdt = Math.max(...rows.map((r) => textW("anton", F, r))) + 40;
        // full width backing (-600 px each side), -4% to +9% of the line height, rotated -2 deg about the line box
        parts.push({ what: "title line \"" + lines[i] + "\"", title: true, poly: rotScale(rectPoly(W / 2 - wdt / 2 - 600, y - 0.04 * h, wdt + 1200, h * 1.13), W / 2, y + h / 2, -2) });
        y += h;
      });
      let subPoly = null;
      if (p.sub) { const sw = textW("specialelite", 52, p.sub) + 48, shh = lineH("specialelite", 52) + 16; subPoly = rotScale(rectPoly(W / 2 - sw / 2, y + 50, sw, shh), W / 2, y + 50 + shh / 2, 2); }
      // 1. title (with backing) or sub chip under a caption: every caption chunk of the hook, at its first frame
      const titleHits = [], subHits = [];
      for (const cap of chunks) {
        const f = Math.max(0, Math.round((cap[0].start - 0.05 + SCENE_LEAD) * fps)), rows = captionRows(cap), c = cam(f);
        for (const part of parts.filter((x) => x.title)) { const tp = c(part.poly), ov = rows.reduce((a, r) => a + overlap(tp, r), 0); if (ov > TOL) titleHits.push({ cap, part, ov, bottom: Math.max(...ys(tp)), top: Math.min(...rows.flatMap(ys)) }); }
        if (subPoly) { const sp = c(subPoly), ov = rows.reduce((a, r) => a + overlap(sp, r), 0); if (ov > TOL) subHits.push(capText(cap)); }
      }
      if (titleHits.length) { const h = titleHits.reduce((a, b) => (b.ov > a.ov ? b : a)); add("error", sc.id, "title-caption", "captions cover the " + h.part.what + " (with its paper backing): title bottom y " + r0(h.bottom) + ", caption top y " + r0(h.top) + " for \"" + capText(h.cap) + "\" (" + titleHits.length + " caption moments). End the last title line above the caption band: fewer or shorter lines, or a smaller size"); }
      if (subPoly) {
        const sy = ys(subPoly);
        if (subHits.length) add("error", sc.id, "sub-caption", "sub chip \"" + p.sub + "\" (y " + r0(Math.min(...sy)) + " to " + r0(Math.max(...sy)) + ") sits under the captions (" + subHits.join(" / ") + ")");
        const said = (sc.vo ?? "").split(/\s+/).map(norm).filter(Boolean).join(" "), sub = String(p.sub).split(/\s+/).map(norm).filter(Boolean).join(" ");
        if (sub && (" " + said + " ").includes(" " + sub + " ")) add("error", sc.id, "sub-repeat", "sub chip \"" + p.sub + "\" repeats the narration, so it repeats a caption. Leave it out");
      }
      // 2. hook sticker hidden by (or lying on) the title, kicker or sub
      (p.cutouts ?? []).forEach((c, i) => {
        const f = Math.min(dur - 1, Math.round(dur * 0.68)), sp = stickerPoly(c, c.seed ?? i + 20, f, fps); if (!sp) return;
        const cm = cam(f), s = cm(sp), a = area(s);
        const hid = [...parts.map((x) => x.poly), ...(subPoly ? [subPoly] : [])].reduce((acc, q) => acc + overlap(s, cm(q)), 0) / a;
        if (hid > 0.25) add("error", sc.id, "sticker-title", "hook sticker " + stickerInfo(c.src).name + " (x " + c.x + ", y " + c.y + ") is " + Math.round(Math.min(1, hid) * 100) + "% " + ((c.depth ?? 1) > 1 ? "on top of" : "hidden behind") + " the title area. Keep a hook sticker fully visible and off the title");
      });
    }
  });
  return out;
}

export const formatLayout = (findings) => findings.map((x) => "  " + x.level.toUpperCase().padEnd(5) + "  " + x.scene.padEnd(11) + " " + x.msg).join("\n");

// ---- CLI ----
if (import.meta.url === "file://" + process.argv[1] || process.argv[1]?.endsWith("layout-check.mjs")) {
  const arg = process.argv[2];
  if (arg === "--self-test") {
    // fixtures: test/layout/<name>.reel.json + expected kinds in test/layout/expected.json; real reels at and ok2
    const exp = JSON.parse(fs.readFileSync(path.join(root, "test", "layout", "expected.json"), "utf8"));
    let bad = 0;
    for (const [name, want] of Object.entries(exp)) {
      const file = fs.existsSync(path.join(root, "test", "layout", name + ".reel.json")) ? path.join(root, "test", "layout", name + ".reel.json") : path.join(root, "content", name, "reel.json");
      const got = layoutCheck(JSON.parse(fs.readFileSync(file, "utf8"))).filter((x) => x.level !== "note").map((x) => x.scene + ":" + x.kind).sort();
      const ok = JSON.stringify(got) === JSON.stringify([...want].sort());
      if (!ok) bad++;
      console.log((ok ? "ok   " : "FAIL ") + name + "  " + (ok ? got.length + " findings as expected" : "got [" + got.join(", ") + "], want [" + want.join(", ") + "]"));
    }
    console.log(bad ? bad + " layout fixture(s) failed" : "layout self-test ok");
    process.exit(bad ? 1 : 0);
  }
  const reelArg = process.argv.find((a) => a.startsWith("--reel="));
  if (!arg) { console.error("usage: layout-check.mjs <slug> | --reel=<reel.json> | --self-test"); process.exit(1); }
  const file = reelArg ? reelArg.split("=")[1] : path.join(root, "content", arg, "reel.json");
  if (!fs.existsSync(file)) { console.error("no " + file + " (run npm run tts -- <slug>, or --silent for a layout pass)"); process.exit(1); }
  const f = layoutCheck(JSON.parse(fs.readFileSync(file, "utf8")));
  const errors = f.filter((x) => x.level === "error").length, warns = f.filter((x) => x.level === "warn").length;
  console.log("layout " + (reelArg ? file : arg) + "  " + errors + " error(s), " + warns + " warning(s)");
  if (f.length) console.log(formatLayout(f));
  process.exit(errors ? 1 : 0);
}
