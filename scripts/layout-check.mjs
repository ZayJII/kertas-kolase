#!/usr/bin/env node
// Layout check before render: computes boxes from content/<slug>/reel.json and the layout constants of the engine,
// so collisions that used to show up only in a rendered video are caught without rendering anything.
// Usage: npm run layout -- <slug> (also part of npm run validate)   |   node scripts/layout-check.mjs --reel=<path/to/reel.json>   |   --self-test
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
//  maps       src/scenes map and world: d3-geo projections (US Albers, Natural Earth), map box at y 250, camera easing;
//             labels, years and tags judged once the camera has stopped. Lists, charts, clipping card, footers and
//             headline rows are measured with the same font metrics. Dead air: empty-stage and static (activity intervals).
// Text widths come from scripts/font-metrics.json (python3 scripts/make-font-metrics.py). Accuracy is a few px.
//
// Findings: "error" = a stamp or title under a caption, a stamp on a sticker subject, a hidden hook sticker or sub chip,
// a clipping stamp off its paper, or a sub chip that repeats the narration (npm run check and render.mjs refuse).
// "note" = a stamp border that tucks under a
// caption for the first slam pose only (2 frames), tolerated.
import fs from "node:fs";
import zlib from "node:zlib";
import path from "node:path";
import { spring } from "remotion";
import { sceneFrames, SCENE_LEAD } from "../src/lib/durations.ts";
import { hookTitleSize, HOOK_WRAP } from "../src/lib/hookFit.ts";
import { geoAlbersUsa, geoNaturalEarth1 } from "d3-geo";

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
// first and last frame each chunk is on screen (Captions.tsx: from start - 0.05 s until the next chunk, hidden after end + 0.6 s)
export const captionMoments = (chunks, dur, fps) => {
  const out = [];
  chunks.forEach((c, k) => {
    let first = -1, last = -1;
    for (let f = 0; f < dur; f++) { if (captionAt(chunks, f, fps) === c) { if (first < 0) first = f; last = f; } else if (first >= 0) break; }
    if (first >= 0) { out.push({ cap: c, f: first }); if (last !== first) out.push({ cap: c, f: last }); }
  });
  return out;
};

// ---- headlines (KineticText chips, src/components/KineticText.tsx) ----
// chips: Anton <size>, line height 1, padding 0.06 size / 0.14 size, gap 0.1 size, wrapped at the frame width.
// Each line sits in a wrapper with margin-bottom <mb>; the block is centred in the region [top, bottom].
const headlineBoxes = (lines, size, mb, top, bottom, extra = []) => {
  const chipH = size * 1.12, gap = size * 0.1, rowsOf = (l) => {
    const ws = l.split(" ").map((w) => textW("anton", size, w.toUpperCase()) + size * 0.28), rows = [[]]; let sum = 0;
    for (const cw of ws) { if (rows[rows.length - 1].length && sum + gap + cw > W) { rows.push([]); sum = 0; } sum += (rows[rows.length - 1].length ? gap : 0) + cw; rows[rows.length - 1].push(cw); }
    return rows.map((r) => r.reduce((a, b) => a + b, 0) + gap * (r.length - 1));
  };
  const blocks = lines.map(rowsOf), H = blocks.reduce((a, r) => a + r.length * chipH + (r.length - 1) * gap + mb, 0) + extra.reduce((a, e) => a + e.h + e.mt, 0);
  let y = (top + bottom) / 2 - H / 2; const out = [];
  blocks.forEach((rows, i) => { rows.forEach((wd) => { out.push({ what: "headline \"" + lines[i] + "\"", poly: rectPoly(W / 2 - wd / 2, y, wd, chipH) }); y += chipH + gap; }); y += mb - gap; });
  for (const e of extra) { y += e.mt; out.push({ what: e.what, poly: rotScale(rectPoly(W / 2 - e.w / 2, y, e.w, e.h), W / 2, y + e.h / 2, e.rot ?? 0) }); y += e.h; }
  return out;
};
// a cue-driven visual that lands less than LATE_MIN frames before the scene ends is barely seen
const LATE_MIN = 20;
// share of a sticker that the cutout headline may cover before it counts as hiding it
const HEADLINE_COVER = 0.04;
// share of a sticker (its image box) that a caption may cover before it is reported
const STICKER_UNDER_CAPTION = 0.15;
// mean luminance of sticker paper below which a multiply stamp is hard to read (slate teal is about 0.36, khaki 0.57)
const STAMP_DARK = 0.45;

// ---- thresholds of the checks added 17 Dec 2026 (pass 2). Evidence: measured on at, ok2, hello, layout-test, ok and test/layout ----
// empty stage: frames from the scene start until the first real content lands (a sticker, a headline word, a list card,
// a chart bar; a hook, clipping or map counts from frame 0). Clean scenes measured 6 to 75 (ok2 outro 75, ok2 rivals 72,
// hello spread 72 after its fix). Known dead air: hello spread before its fix 110 (empty chart, FIX-RULES 13), at theories
// 104 and ok2 guesses 134 (empty backdrop, no list card yet; true findings, seen on stills). 90 sits in the gap.
const EMPTY_MAX = 90;
// static picture: longest stretch inside a scene in which nothing new lands and nothing moves except the ambient camera
// push and sticker wobble. LAYOUT_DEBUG on 17 Dec 2026: clean scenes up to 203 (hello older, 6.8 s on one held picture with
// the voice carrying it; hello rivals 202); the empty-list fixture with nothing landing for 8 s reaches 240. 210 sits above every clean scene.
const STATIC_MAX = 210;
// side safe zone tolerance for cut-paper chips (ragged edges, chip tilt up to 3.5 deg): ok2 lost "BUTTONS EVERYWHERE."-style
// rows measure up to 948 px against 940 and read fine on the stills, so a row may reach 960 (10 px each side) before it warns.
const SIDE_TOL = 10;
// busy mixed paper under a stamp (sticker pixels, settled pose, mean luminance above STAMP_DARK): share of dark pixels
// (luminance under 0.45). LAYOUT_DEBUG "stamp-luma" on 17 Dec 2026: clean stamps 0.01 (hello girls on the cream panel,
// at-bad typewriter on the keycap) to 0.22 (hello bell on the tan body); hard to read 0.43 (hello girls on the cords,
// before its fix) and 0.47 (at pick "@ = AT" across the terminal screen, cream bars cut its letters, seen on the still).
// Luminance spread (sd 0.10 to 0.16 on both sides) does not separate them, the dark share does.
const STAMP_BUSY_DARK = 0.35;
const SAFE_TOP = 220, SAFE_SIDE = 70;

// wrap a text into lines no wider than maxW (CSS normal wrapping on spaces)
const wrapText = (font, size, text, maxW, ls = 0) => { const out = []; let cur = ""; for (const w of String(text).split(/\s+/).filter(Boolean)) { const t = cur ? cur + " " + w : w; if (cur && textW(font, size, t, ls) > maxW) { out.push(cur); cur = w; } else cur = t; } if (cur) out.push(cur); return out.length ? out : [""]; };
const bbox = (poly) => { const x = poly.map((q) => q[0]), y = ys(poly); return { x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...y), y1: Math.max(...y) }; };

// ---- map model (MapScene and WorldScene in src/scenes/index.tsx, src/components/MapZoom.tsx) ----
// The map box is 1080x1000 plus a 10 px border, centred in the region y 220 to 1280, so its content starts at (0, 250);
// it is rotated 1 deg about (540, 750) and sits inside the scene camera. Content outside the box is cut off (overflow hidden).
const MAP_W = 1080, MAP_H = 1000, MAP_TOP = 250;
const usProj = geoAlbersUsa().scale(1350).translate([MAP_W / 2, MAP_H / 2]);
const worldProj = geoNaturalEarth1().fitExtent([[10, 120], [MAP_W - 10, MAP_H - 120]], { type: "Sphere" });
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const mapModel = (sc, fps, dur) => {
  const p = sc.props ?? {}, words = sc.timing.words, world = sc.type === "world", proj = world ? worldProj : usProj;
  let pins, camFrom, camTo, camFrames, midpoint = false, tag = null, tagAt = 0;
  if (world) {
    pins = (p.pins ?? []).map((x, i) => ({ ...x, at: cueFrame(words, x.cue ?? x.label, fps, 1 + i), side: x.side ?? "r" }));
    camFrom = p.camFrom ?? { lat: 20, lon: 10, zoom: 1 }; camTo = p.camTo ?? camFrom; camFrames = [cueFrame(words, p.camCue, fps, 3.5), dur - 4];
  } else {
    const fo = p.focus ?? { lat: 39.5, lon: -98.35 }, from = p.from, z = p.zoom ?? 5.5;
    const pinAt = cueFrame(words, p.pinCue ?? String(fo.label ?? "").split(",")[0].toLowerCase().replace(/\s/g, ""), fps, 2.2);
    pins = from ? [{ ...from, at: from.at ?? 6, side: from.side ?? "r" }, { ...fo, at: pinAt, side: fo.side ?? "b" }] : [{ ...fo, at: pinAt, side: fo.side ?? "r" }];
    camFrom = from ? { ...from, zoom: z * 0.8 } : { lat: 39.5, lon: -98.35, zoom: 1 }; camTo = { lat: fo.lat, lon: fo.lon, zoom: z };
    camFrames = [6, Math.min(dur - 10, pinAt + 40)]; midpoint = !!from; tag = p.tag ?? null; tagAt = pinAt + 20;
  }
  const P = (c) => proj([c.lon, c.lat]) ?? [MAP_W / 2, MAP_H / 2];
  const a = P(camFrom), b = P(camTo);
  const bEnd = midpoint && pins.length > 1 ? [(P(pins[0])[0] + P(pins[1])[0]) / 2, (P(pins[0])[1] + P(pins[1])[1]) / 2] : b;
  const view = (f) => {
    const sf = stepFrame(f, fps, 12), [c0, c1] = camFrames, t = easeInOutCubic(c1 > c0 ? Math.min(1, Math.max(0, (sf - c0) / (c1 - c0))) : sf >= c1 ? 1 : 0);
    const cx = a[0] + (bEnd[0] - a[0]) * t, cy = a[1] + (bEnd[1] - a[1]) * t, s = camFrom.zoom + (camTo.zoom - camFrom.zoom) * t;
    return { s, tx: MAP_W / 2 - cx * s, ty: MAP_H / 2 - cy * s };
  };
  const labelW = (l) => l.length * 29 + 40;
  // boxes of one pin in map content coordinates at frame f: the pin, its label chip and its year (MapZoom.tsx)
  const pinParts = (pl, i, f) => {
    const { s, tx, ty } = view(f), p0 = P(pl), x = p0[0] * s + tx, y = p0[1] * s + ty, big = i === pins.length - 1 || pins.length === 1;
    const sxEnd = p0[0] * camTo.zoom + (MAP_W / 2 - bEnd[0] * camTo.zoom), lw = labelW(pl.label ?? ""), room = lw + 40 + 80, want = pl.side ?? "r";
    const side = want === "l" && sxEnd - room < 0 ? "r" : want === "r" && sxEnd + room > MAP_W ? "l" : want;
    const r = big ? 22 : 15, parts = [{ pin: i, what: "pin" + (pl.label ? " " + pl.label : ""), poly: rectPoly(x - r - 3, y - r - 3, 2 * r + 6, 2 * r + 6) }];
    if (pl.label) {
      const gx = x + (side === "b" ? lw / 2 : side === "r" ? 40 : -40), gy = y + (side === "b" ? 110 : big ? -50 : -30), rx = side === "r" ? 0 : -lw;
      parts.push({ pin: i, what: "label " + pl.label, poly: rotScale(rectPoly(gx + rx, gy - 46, lw, 68), gx, gy, -2), text: rotScale(rectPoly(gx + rx + 20, gy - 46 + 10, textW("anton", 42, pl.label), 50), gx, gy, -2) });
      if (pl.year) { const yx = side === "r" ? 20 : -lw + 20, yb = side === "b" ? 104 : 94, capH = FM.anton.capHeight * 74; parts.push({ pin: i, what: "year " + pl.year, poly: rotScale(rectPoly(gx + yx - 4, gy + yb - capH - 4, textW("anton", 74, String(pl.year)) + 8, capH + 8), gx, gy, -2) }); }
    }
    return parts;
  };
  const tagW = tag ? textW("anton", 40, tag) + 40 : 0, tagH = lineH("anton", 40) + 16;
  const tagPoly = tag ? rotScale(rectPoly(MAP_W / 2 - tagW / 2, MAP_H - 34 - tagH, tagW, tagH), MAP_W / 2, MAP_H - 34 - tagH / 2, -2) : null;
  const toFrame = (poly) => rotScale(poly.map(([x, y]) => [x, y + MAP_TOP]), MAP_W / 2, MAP_TOP + MAP_H / 2, 1);
  return { pins, camFrames, tag, tagAt, tagW, tagPoly, pinParts, toFrame };
};

// ---- clipping card model (Clipping.tsx in ClippingScene, region y 220 to 1320): card 940 wide, padding 46, rotated -3 deg ----
export const clippingModel = (p) => {
  const inner = 940 - 92, head = wrapText("playfair900", 108, String(p.headline ?? "").toUpperCase(), inner);
  const body = wrapText("specialelite", 56, (p.body ?? "") + "▌", inner), note = p.note ? wrapText("specialelite", 28, p.note, inner * (p.stamp ? 0.56 : 1)) : [];
  const h = 46 + lineH("specialelite", 36) + 10 + 4 + 30 + head.length * 108 + 26 + body.length * 56 * 1.36 + (note.length ? 18 + note.length * 28 * 1.3 : 0) + 46;
  const top = 770 - h / 2;
  return { h, top, head, body, note, poly: rotScale(rectPoly(W / 2 - 470, top, 940, h), W / 2, 770, -3) };
};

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


// ---- sticker pixels (minimal PNG reader: 8 bit RGB or RGBA, not interlaced), for stamp contrast ----
const pngCache = new Map();
export const readPng = (file) => {
  if (pngCache.has(file)) return pngCache.get(file);
  const buf = fs.readFileSync(file); let off = 8, w = 0, h = 0, ct = 0, bd = 0, il = 0; const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off), type = buf.toString("ascii", off + 4, off + 8), d = buf.subarray(off + 8, off + 8 + len);
    if (type === "IHDR") { w = d.readUInt32BE(0); h = d.readUInt32BE(4); bd = d[8]; ct = d[9]; il = d[12]; }
    if (type === "IDAT") idat.push(d);
    if (type === "IEND") break;
    off += 12 + len;
  }
  const ch = ct === 6 ? 4 : ct === 2 ? 3 : 0;
  if (!ch || bd !== 8 || il) { pngCache.set(file, null); return null; }
  const raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * ch, px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), row = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? px[row + x - ch] : 0, b = y ? px[row - stride + x] : 0, c = x >= ch && y ? px[row - stride + x - ch] : 0;
      let v = src[x];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      px[row + x] = v & 255;
    }
  }
  const out = { w, h, ch, px }; pngCache.set(file, out); return out;
};
// mean luminance (0 to 1) of the sticker paper under a polygon, and the share of the polygon that lies on the sticker
const stickerLuma = (c, seed, f, fps, poly) => {
  const info = stickerInfo(c.src); if (!info) return null;
  const img = readPng(path.join(root, "public", "cutouts-cutpaper-art", info.name + ".png")); if (!img) return null;
  const depth = c.depth ?? 1, dx = (rng(seed)() - 0.5) * 20 * depth, drift = (stepFrame(f, fps, 12) / fps) * 10 * (depth - 1);
  const x0 = c.x + dx + drift, y0 = c.y + drift * 0.5, sw = c.w, sh = c.w * info.aspect, cx = x0 + sw / 2, cy = y0 + sh / 2, a = rad(-(c.rot ?? 0));
  const xs = poly.map((q) => q[0]), yv = poly.map((q) => q[1]), inside = (x, y) => { let s = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) s = !s; } return s; };
  let n = 0, on = 0, sum = 0, sq = 0, dark = 0;
  for (let y = Math.min(...yv); y <= Math.max(...yv); y += 6) for (let x = Math.min(...xs); x <= Math.max(...xs); x += 6) {
    if (!inside(x, y)) continue; n++;
    const u = cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), v = cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a);
    let ix = Math.floor(((u - x0) / sw) * img.w); const iy = Math.floor(((v - y0) / sh) * img.h);
    if (c.flip) ix = img.w - 1 - ix;
    if (ix < 0 || iy < 0 || ix >= img.w || iy >= img.h) continue;
    const k = (iy * img.w + ix) * img.ch; if (img.ch === 4 && img.px[k + 3] < 128) continue;
    on++; const l = (0.2126 * img.px[k] + 0.7152 * img.px[k + 1] + 0.0722 * img.px[k + 2]) / 255; sum += l; sq += l * l; if (l < STAMP_DARK) dark++;
  }
  return n ? { share: on / n, luma: on ? sum / on : 1, dark: on ? dark / on : 0, sd: on ? Math.sqrt(Math.max(0, sq / on - (sum / on) ** 2)) : 0 } : null;
};

// ---- the check ----
// settled cutout stamps of the last layoutCheck run (scene, frames, ink box), for the pixel pass in scripts/visual-check.mjs
export const stampBoxes = [];
export function layoutCheck(reel, { registry } = {}) {
  stampBoxes.length = 0;
  const reg = registry ?? JSON.parse(fs.readFileSync(path.join(root, "assets", "cutouts.json"), "utf8"));
  const fps = reel.format?.fps ?? 30, out = [];
  // meta: f (scene frame), got (measured), limit, fix (one short hint), for the compact one-line output of npm run validate
  const add = (level, scene, kind, msg, meta = {}) => out.push({ level, scene, kind, msg, ...meta });
  if (!reel.scenes.every((s) => s.timing?.words)) { add("note", "-", "timing", "no word timing yet (npm run tts), layout not checked"); return out; }
  reel.scenes.forEach((sc, index) => {
    const p = sc.props ?? {}, dur = sceneFrames(sc.timing.voEnd, fps), chunks = chunkWords(sc.timing.words);
    const cam = (f) => camera(index, dur, f, fps);
    const figAt = (c, i) => (c.cue ? cueFrame(sc.timing.words, c.cue, fps, 1 + i) : c.at ?? 4 + i * 6); // CutoutScene figures
    const lineCueOf = (l, i) => p.cues?.[i] ?? l.split(" ")[0].replace(/[^a-z0-9]/gi, ""); // TextScene and CutoutScene lines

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
      if (worst) add(worst.hits === "border" ? "note" : "error", sc.id, "stamp-caption", "stamp \"" + p.stamp.text + "\" " + (worst.hits === "letters" ? "letters cover" : worst.hits === "box" ? "covers" : "border tucks under (first slam pose only, 2 frames, tolerated)") + " the caption \"" + capText(worst.cap) + "\" at scene frame " + worst.f + " (stampAt " + stampAt + ", scale " + worst.s.scale.toFixed(2) + "): stamp bottom y " + r0(Math.max(...ys(worst.s.poly))) + ", caption top y " + r0(worst.top) + ", overlap " + r0(worst.ov) + " px²", { f: worst.f, got: (worst.hits === "letters" ? "letters" : "stamp") + " bottom y " + r0(Math.max(...ys(worst.s.poly))), limit: "caption top y " + r0(worst.top), fix: "raise stamp.y or use a smaller stamp.size (the slam starts at 2.2x)" });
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
        if (subj ? peak.cov > 0.05 : settled > 0.5) add("error", sc.id, "stamp-subject", "stamp \"" + p.stamp.text + "\" covers " + Math.round(peak.cov * 100) + "% of " + (subj ? "the subject of " : "") + "sticker " + info.name + " at scene frame " + peak.f + " (scale " + peak.scale.toFixed(2) + "), " + Math.round(settled * 100) + "% once settled", { f: peak.f, got: Math.round(peak.cov * 100) + "% of the " + (subj ? "subject" : "sticker") + " covered", limit: subj ? "5%" : "50% settled", fix: "move the stamp beside or above the sticker subject" });
      });
      // 3. stamp contrast: the stamp blends with multiply, so on dark paper (teal, ink, dusty blue) it nearly disappears
      (p.figures ?? []).forEach((fig, i) => {
        const s = poly(settleF); if (!s) return;
        const lu = stickerLuma(fig, fig.seed ?? i + 1, settleF, fps, rotScale(rectPoly(sx, sy, sw, sh), sx + sw / 2, sy + sh / 2, rot, 1));
        if (process.env.LAYOUT_DEBUG && lu) console.log("dbg stamp-luma", sc.id, stickerInfo(fig.src)?.name, "share", lu.share.toFixed(2), "luma", lu.luma.toFixed(2), "dark", lu.dark.toFixed(2), "sd", lu.sd.toFixed(3));
        if (lu && lu.share > 0.3 && lu.luma < STAMP_DARK) add("warn", sc.id, "stamp-dark", "stamp \"" + p.stamp.text + "\" sits on dark paper of sticker " + stickerInfo(fig.src).name + " (mean luminance " + lu.luma.toFixed(2) + " under " + Math.round(lu.share * 100) + "% of the stamp). It blends with multiply and is hard to read there; put it on light paper (cream, khaki) or on the backdrop", { f: settleF, got: "mean luminance " + lu.luma.toFixed(2), limit: "min " + STAMP_DARK, fix: "put the stamp on light paper (cream, khaki) or on the backdrop" });
      });
      // 4. stamp under the cutout headline: the headline chips are drawn over the stamp. From the second slam pose on,
      // against every headline line once that line has landed (FIX-RULES 6: a first fix put "LATE 1800s" where "KEY." lands later).
      if ((p.lines ?? []).length) {
        const boxes = headlineBoxes(p.lines, p.size ?? 140, 18, 240, 920), lineAt = p.lines.map((l, i) => cueFrame(sc.timing.words, lineCueOf(l, i), fps, 0.4 + i * 1.4));
        let worst = null;
        for (let f = stampAt + 4; f < dur; f += 2) {
          const s = poly(f); if (!s) continue; const cm = cam(f);
          for (const bx of boxes) {
            const li = p.lines.findIndex((l) => bx.what === "headline \"" + l + "\""); if (li < 0 || f < lineAt[li]) continue;
            const ov = overlap(s.poly, cm(bx.poly)); if (ov > TOL && (!worst || ov > worst.ov)) worst = { ov, f, what: bx.what, scale: s.scale };
          }
        }
        if (worst) add("error", sc.id, "stamp-headline", "stamp \"" + p.stamp.text + "\" lies under the " + worst.what + " at scene frame " + worst.f + " (scale " + worst.scale.toFixed(2) + ", overlap " + r0(worst.ov) + " px²); the headline chips are drawn over the stamp", { f: worst.f, got: "overlap " + r0(worst.ov) + " px²", limit: TOL + " px²", fix: "move the stamp off the headline block (y 240 to 920 holds the headline) or shorten the headline" });
      }
      // 5. settled stamp inside the frame and the safe zone (220 px top, 70 px sides)
      {
        const s = poly(settleF);
        if (s) stampBoxes.push({ scene: sc.id, index, stampAt, settleF, ink: bbox(ink(settleF)), text: p.stamp.text });
        if (s) {
          const bb = bbox(s.poly), off = Math.max(-bb.x0, bb.x1 - W, -bb.y0, bb.y1 - 1920);
          if (off > 4) add("error", sc.id, "stamp-frame", "stamp \"" + p.stamp.text + "\" runs " + r0(off) + " px off the frame once settled (x " + r0(bb.x0) + " to " + r0(bb.x1) + ", y " + r0(bb.y0) + " to " + r0(bb.y1) + ")", { f: settleF, got: r0(off) + " px off the frame", limit: "0 px", fix: "move the stamp inside the frame" });
          else { const lb = bbox(ink(settleF)), into = Math.max(SAFE_SIDE - lb.x0, lb.x1 - (W - SAFE_SIDE), SAFE_TOP - lb.y0); if (into > SIDE_TOL) add("warn", sc.id, "stamp-safe", "the letters of stamp \"" + p.stamp.text + "\" reach " + r0(into) + " px into the safe zone once settled (x " + r0(lb.x0) + " to " + r0(lb.x1) + ", y from " + r0(lb.y0) + "); the app UI can cover them", { f: settleF, got: "letters x " + r0(lb.x0) + " to " + r0(lb.x1) + ", top y " + r0(lb.y0), limit: "x 70 to 1010, top y 220", fix: "move the stamp inside the safe zone" }); }
        }
      }
      // 6. stamp on busy mixed paper (sticker pixels under the settled stamp): stamp-dark covers clearly dark paper only
      (p.figures ?? []).forEach((fig, i) => {
        const lu = stickerLuma(fig, fig.seed ?? i + 1, settleF, fps, rotScale(rectPoly(sx, sy, sw, sh), sx + sw / 2, sy + sh / 2, rot, 1));
        if (!lu || lu.share <= 0.3 || lu.luma < STAMP_DARK) return;
        if (lu.dark >= STAMP_BUSY_DARK) add("warn", sc.id, "stamp-busy", "stamp \"" + p.stamp.text + "\" sits on busy mixed paper of sticker " + stickerInfo(fig.src).name + " (luminance sd " + lu.sd.toFixed(2) + ", " + Math.round(lu.dark * 100) + "% dark pixels under " + Math.round(lu.share * 100) + "% of the stamp). A multiply stamp breaks up there", { f: settleF, got: Math.round(lu.dark * 100) + "% dark under the stamp", limit: "under " + Math.round(STAMP_BUSY_DARK * 100) + "%", fix: "put the stamp on one plain light area (cream, khaki) or on the backdrop" });
      });
    }

    if (sc.type === "clipping" && p.stamp) {
      // in the clipping's own box: card width 940 rotated -3 deg (height barely matters near the bottom edge, 640 assumed).
      // stamp: Anton 52 px, right 84, bottom 24, rotate -9, scale(1.9 - 0.9 st) around its bottom centre (transformOrigin 50% 100%).
      const cw = 940, ch = clippingModel(p).h, text = String(p.stamp).toUpperCase();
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
      if (worstOff) add("error", sc.id, "stamp-paper", "clipping stamp \"" + text + "\" hangs off its paper: " + Math.round(worstOff.off * 100) + "% of the stamp is outside, up to " + r0(-worstOff.below) + " px below the bottom edge (scene frame " + worstOff.f + ", scale " + worstOff.scale.toFixed(2) + "). Fix in src/components/Clipping.tsx", { f: worstOff.f, got: Math.round(worstOff.off * 100) + "% off the paper", limit: "2%", fix: "engine: stamp position in src/components/Clipping.tsx" });
      // stamp over the note or the last body line (card content x 46 to 894; the note is the last block, its bottom at
      // ch - 46, max width 56% when there is a stamp; the body above it is Special Elite 56 px, line height 1.36). From the
      // second slam pose on (first pose tolerated, like the cutout stamp border).
      const wrapW = (font, size, text, maxW) => { const out = []; let cur = ""; for (const w of String(text).split(/\s+/)) { const t = cur ? cur + " " + w : w; if (cur && textW(font, size, t) > maxW) { out.push(cur); cur = w; } else cur = t; } if (cur) out.push(cur); return out; };
      const texts = [];
      let bottomY = ch - 46;
      if (p.note) {
        const nl = wrapW("specialelite", 28, p.note, 848 * 0.56), nh = nl.length * 28 * 1.3;
        texts.push({ what: "note", poly: rotScale(rectPoly(46, bottomY - nh, Math.max(...nl.map((l) => textW("specialelite", 28, l))), nh), cw / 2, ch / 2, -3) });
        bottomY -= nh + 18;
      }
      // the caret span (▌) always takes room after the last word, so it can push that word to a new line
      const bl = wrapW("specialelite", 56, (p.body ?? "") + "▌", 848).map((l) => l.replace("▌", "")), lastW = textW("specialelite", 56, bl[bl.length - 1] ?? "");
      texts.push({ what: "last body line \"" + (bl[bl.length - 1] ?? "") + "\"", poly: rotScale(rectPoly(46, bottomY - 56 * 1.36 + 10, lastW, 56 * 1.36 - 14), cw / 2, ch / 2, -3) });
      for (const tx of texts) {
        let worst = null;
        for (let f = stampAt + 4; f <= Math.min(stampAt + 20, dur - 1); f++) {
          const st = fall(f, fps, stampAt, 20); if (st <= 0.02) continue;
          const ov = overlap(rotScale(rectPoly(x, y, sw, sh), x + sw / 2, y + sh, -9, 1.9 - 0.9 * st), tx.poly);
          if (ov > TOL && (!worst || ov > worst.ov)) worst = { ov, f };
        }
        if (worst) add("error", sc.id, "stamp-text", "clipping stamp \"" + text + "\" covers the " + tx.what + " (scene frame " + worst.f + ", overlap " + r0(worst.ov) + " px²). Use a shorter stamp, a shorter last line or a note", { f: worst.f, got: "overlap " + r0(worst.ov) + " px²", limit: TOL + " px²", fix: "shorter stamp, shorter last body line or shorter note" });
      }
    }



    // ---- stickers under the captions (captions are drawn over everything): figures of a cutout scene and scene cutouts ----
    {
      const stickers = [...(sc.type === "cutout" ? (p.figures ?? []).map((c, i) => ({ c, seed: c.seed ?? i + 1, at: figAt(c, i) })) : []), ...(p.cutouts ?? []).map((c, i) => ({ c, seed: c.seed ?? i + 20, at: c.at ?? 6 + i * 5 }))];
      for (const { c, seed, at } of stickers) {
        const info = stickerInfo(c.src); if (!info) continue;
        const subj = reg[info.name]?.subject;
        let worst = null;
        for (const { cap, f } of captionMoments(chunks, dur, fps)) {
          if (f < at + 10) continue;
          const cm = cam(f), sp = cm(stickerPoly(c, seed, f, fps)), rows = captionRows(cap);
          const cov = rows.reduce((a, r) => a + overlap(sp, r), 0) / area(sp);
          const sj = subj ? cm(stickerPoly(c, seed, f, fps, subj)) : null, covS = sj ? rows.reduce((a, r) => a + overlap(sj, r), 0) / area(sj) : 0;
          if (!worst || covS * 10 + cov > worst.covS * 10 + worst.cov) worst = { cov, covS, f, cap, top: Math.min(...ys(sp)), bottom: Math.max(...ys(sp)) };
        }
        if (!worst) continue;
        if (process.env.LAYOUT_DEBUG) console.log("dbg sticker-caption", sc.id, info.name, "cov", worst.cov.toFixed(3), "subject", worst.covS.toFixed(3));
        if (worst.covS > 0.02) add("error", sc.id, "sticker-caption", "the caption \"" + capText(worst.cap) + "\" covers " + Math.round(worst.covS * 100) + "% of the subject of sticker " + info.name + " at scene frame " + worst.f + " (sticker y " + r0(worst.top) + " to " + r0(worst.bottom) + "). Keep the sticker subject above y 1238 or below the captions", { f: worst.f, got: Math.round(worst.covS * 100) + "% of the subject covered", limit: "2%", fix: "keep the sticker subject above y 1238 or below y 1500" });
        else if (worst.cov > STICKER_UNDER_CAPTION) add("warn", sc.id, "sticker-caption", "the caption \"" + capText(worst.cap) + "\" covers " + Math.round(worst.cov * 100) + "% of sticker " + info.name + " at scene frame " + worst.f + " (sticker y " + r0(worst.top) + " to " + r0(worst.bottom) + "; a wrapped caption reaches y 1238)", { f: worst.f, got: Math.round(worst.cov * 100) + "% of the sticker covered", limit: Math.round(STICKER_UNDER_CAPTION * 100) + "%", fix: "move the sticker out of the caption band (y 1238 to 1500)" });
      }
    }

    // ---- late cue-driven visuals: barely on screen when they land just before the scene ends ----
    const late = (what, land) => { if (dur - land < LATE_MIN) add("warn", sc.id, "late-cue", what + " lands at scene frame " + land + ", " + (land > dur ? "after the scene ends at " + dur + " (never settles on screen)." : (dur - land) + " frame(s) before the scene ends at " + dur + ".") + " Cue it on an earlier word, or let the narration run on after it, so it stays up at least " + LATE_MIN + " frames", { f: land, got: (dur - land) + " frames before the cut", limit: LATE_MIN + " frames", fix: "cue an earlier word, or let the narration run on after it" }); };
    const words = sc.timing.words;
    if (sc.type === "cutout" && p.stamp) late("stamp \"" + p.stamp.text + "\" (settled)", cueFrame(words, p.stamp.cue, fps, 3) + 16);
    if (sc.type === "clipping" && p.stamp) late("clipping stamp \"" + p.stamp + "\" (settled)", cueFrame(words, p.stampCue ?? String(p.stamp).split(" ").pop(), fps, 5) + 16);
    if (sc.type === "list") (p.items ?? []).forEach((it, i) => { if (it.fate) late("fate \"" + it.fate + "\" of card " + it.big, cueFrame(words, it.fateCue, fps, 3) + (it.winner ? 0 : i * 5) + 6); });
    if (sc.type === "map") late("map tag", cueFrame(words, p.pinCue ?? String(p.focus?.label ?? "").split(",")[0].toLowerCase().replace(/\s/g, ""), fps, 2.2) + 20 + 10);
    if (sc.type === "chart") (p.bars ?? []).forEach((b, i) => late("bar " + b.label, Math.round(cueFrame(words, p.barCues?.[i] ?? b.label, fps, 1 + i * 1.2) / 2) * 2 - 8 + 16 + (b.highlight ? 14 : 0)));
    // headline words are left out on purpose: they land on their spoken word, and the last one often closes the scene

    // ---- cutout headline over its stickers (the headline chips are drawn on top of the figures) ----
    if (sc.type === "cutout" && (p.lines ?? []).length) {
      const boxes = headlineBoxes(p.lines, p.size ?? 140, 18, 240, 920), f = dur - 1, cm = cam(f);
      (p.figures ?? []).forEach((fig, i) => {
        const info = stickerInfo(fig.src); if (!info) return;
        const seed = fig.seed ?? i + 1, sp = cm(stickerPoly(fig, seed, f, fps)), subj = reg[info.name]?.subject;
        const cov = boxes.reduce((acc, b) => acc + overlap(cm(b.poly), sp), 0) / area(sp);
        const sj = subj ? cm(stickerPoly(fig, seed, f, fps, subj)) : null, covS = sj ? boxes.reduce((acc, b) => acc + overlap(cm(b.poly), sj), 0) / area(sj) : 0;
        const bottom = r0(Math.max(...boxes.flatMap((b) => ys(cm(b.poly))))), top = r0(Math.min(...ys(sp)));
        if (process.env.LAYOUT_DEBUG) console.log("dbg headline", sc.id, info.name, "cov", cov.toFixed(3), "subject", covS.toFixed(3), "headline bottom", bottom, "sticker top", top);
        if (covS > 0.02 || cov > HEADLINE_COVER) add("error", sc.id, "headline-sticker", "the headline covers " + Math.round((covS > 0.02 ? covS : cov) * 100) + "% of " + (covS > 0.02 ? "the subject of " : "") + "sticker " + info.name + ": headline bottom y " + bottom + ", sticker top y " + top + ". Move the sticker down (headline block is centred in y 240 to 920), or use a smaller size or fewer words", { f, got: "headline bottom y " + bottom + " (" + Math.round((covS > 0.02 ? covS : cov) * 100) + "% covered)", limit: "sticker top y " + top, fix: "move the sticker down, or a smaller size or fewer words" });
      });
    }

    // ---- text scene headline and footer against the captions ----
    if (sc.type === "text" && (p.lines ?? []).length) {
      const extra = p.footer ? [{ what: "footer \"" + p.footer + "\"", w: textW("specialelite", 46, p.footer) + 52, h: lineH("specialelite", 46) + 16, mt: 40, rot: -2 }] : [];
      const boxes = headlineBoxes(p.lines, 170, 30, 280, 1320, extra);
      // when each box shows: line i on its cue word (TextScene), the footer once the last headline word has landed
      const starts = p.lines.map((l, i) => cueFrame(words, p.cues?.[i] ?? l.split(" ")[0].replace(/[^a-z0-9]/gi, ""), fps, 0.5 + i * 1.5));
      const lastWord = starts[starts.length - 1] + (p.lines[p.lines.length - 1].split(" ").length - 1) * 6, footerAt = Math.max(12, Math.min(lastWord + 10, dur - 30));
      let li = 0; boxes.forEach((b) => { b.from = b.what.startsWith("footer") ? footerAt : starts[Math.min(li, starts.length - 1)]; if (!b.what.startsWith("footer")) { const next = boxes[boxes.indexOf(b) + 1]; if (!next || next.what !== b.what) li++; } });
      for (const { cap, f } of captionMoments(chunks, dur, fps)) {
        const rows = captionRows(cap), cm = cam(f), hit = boxes.find((b) => f >= b.from && rows.reduce((a, r) => a + overlap(cm(b.poly), r), 0) > TOL);
        if (hit) { add("error", sc.id, "text-caption", "the caption \"" + capText(cap) + "\" covers the " + hit.what + " at scene frame " + f + " (bottom y " + r0(Math.max(...ys(cm(hit.poly)))) + ", caption top y " + r0(Math.min(...rows.flatMap(ys))) + "). Use fewer or shorter lines", { f, got: hit.what.split(" ")[0] + " bottom y " + r0(Math.max(...ys(cm(hit.poly)))), limit: "caption top y " + r0(Math.min(...rows.flatMap(ys))), fix: "fewer or shorter lines, or a shorter footer" }); break; }
      }
    }

    // ---- chart card and list stack against the captions (both centred in y 220 to 1260, CAPTION_CLEAR in src/scenes/index.tsx) ----
    if (sc.type === "chart" || sc.type === "list") {
      let card;
      if (sc.type === "chart") {
        // BarChart.tsx: CutCard padding 44, title Anton 56 + 20, bars 640 + 8 px axis, labels 16 + Oswald 38, note 16 + Special Elite 28; rotate -1.2
        const nb = Math.max(1, (p.bars ?? []).length), bw = Math.min(230, (900 - 120) / nb - 30);
        const tRows = wrapText("anton", 56, String(p.title ?? ""), 812).length, lRows = Math.max(1, ...(p.bars ?? []).map((b) => wrapText("oswald700", 38, String(b.label), bw).length));
        const h = 88 + tRows * lineH("anton", 56) + 20 + 640 + 8 + 16 + lRows * lineH("oswald700", 38) + (p.note ? 16 + lineH("specialelite", 28) : 0);
        card = { what: "chart card", poly: rotScale(rectPoly(W / 2 - 450, 740 - h / 2, 900, h), W / 2, 740, -1.2) };
      } else {
        // ListScene: cards 900 wide, CutCard padding 30, big Anton bigSize, fate line 4 + Oswald 40 once shown, gap; tilted up to 2.5 deg
        const items = p.items ?? [], gap = p.gap ?? 28;
        const h = items.reduce((a, it) => a + 60 + lineH("anton", p.bigSize ?? 150) + (it.fate ? 4 + lineH("oswald700", 40) : 0), 0) + gap * Math.max(0, items.length - 1);
        card = { what: "list stack", poly: rectPoly(W / 2 - 450, 740 - h / 2, 900, h + 450 * Math.sin(rad(2.5))) };
      }
      { // first text line (card top + padding + the empty room above the cap height) at the last frame, camera push included
        const pad = sc.type === "chart" ? 44 + (FM.anton.ascent - FM.anton.capHeight) * 56 : 30 + (FM.anton.ascent - FM.anton.capHeight) * (p.bigSize ?? 150);
        const cp = cam(dur - 1)(card.poly), top = Math.min(...ys(cp)), textTop = top + pad * 1.07;
        if (textTop < SAFE_TOP - SIDE_TOL) add("warn", sc.id, "card-top", "the first text of the " + card.what + " starts at about y " + r0(textTop) + " (card top y " + r0(top) + " at the last frame), inside the top safe zone (220)", { f: dur - 1, got: "text top y " + r0(textTop), limit: "y 220", fix: "fewer bars or items, or a smaller bigSize" }); }
      // the list stack is complete once its last card has fallen in (about 12 frames after its cue)
      const ready = sc.type === "list" ? Math.max(0, ...(p.items ?? []).map((it, i) => cueFrame(words, it.cue ?? it.big, fps, 0.6 + i * 1.5))) + 12 : 6;
      for (const { cap, f } of captionMoments(chunks, dur, fps).filter((m) => m.f >= ready)) {
        const rows = captionRows(cap), cm = cam(f), cp = cm(card.poly), hit = rows.map((r) => clip(cp, r)).filter((c) => c.length > 2);
        const ov = hit.reduce((a, c) => a + area(c), 0), depth = Math.max(0, ...hit.map((c) => Math.max(...ys(c)) - Math.min(...ys(c))));
        if (ov > TOL && depth >= 6) { add("error", sc.id, "card-caption", "the caption \"" + capText(cap) + "\" overlaps the " + card.what + " at scene frame " + f + ": card bottom y " + r0(Math.max(...ys(cp))) + ", caption top y " + r0(Math.min(...rows.flatMap(ys))) + ". Make it shorter (fewer bars or items, smaller bigSize) or keep that caption on one row", { f, got: "card bottom y " + r0(Math.max(...ys(cp))), limit: "caption top y " + r0(Math.min(...rows.flatMap(ys))), fix: "fewer bars or items, smaller bigSize, or a one-row caption" }); break; }
      }
    }

    if (sc.type === "hook") {
      const F = hookTitleSize(p.lines ?? [], p.kicker, p.sub, p.size ?? 330, { index, dur, fps, words: sc.timing.words }) * 1.12, lines = p.lines ?? [];
      const kh = p.kicker ? lineH("oswald700", 64) + 20 : 0, kw = p.kicker ? textW("oswald700", 64, p.kicker, 6) + 68 : 0;
      const wrapped = lines.map((l) => { const rows = []; let cur = ""; for (const w of l.split(" ")) { const t = cur ? cur + " " + w : w; if (cur && textW("anton", F, t) > HOOK_WRAP) { rows.push(cur); cur = w; } else cur = t; } if (cur) rows.push(cur); return rows; });
      // 0. a title row (with its 20 px padding each side) inside the 70 px side safe zone
      const wide = wrapped.flat().map((r) => ({ r, w: textW("anton", F, r) + 40 })).filter((x) => x.w > W - 2 * CAP_SIDE + 4);
      if (kw > W - 2 * CAP_SIDE + 4) wide.unshift({ r: p.kicker, w: kw, kicker: true });
      if (wide.length) add("error", sc.id, "title-side", (wide[0].kicker ? "kicker" : "title row") + " \"" + wide[0].r + "\" is " + r0(wide[0].w) + " px wide with its padding, more than the " + (W - 2 * CAP_SIDE) + " px inside the side safe zone (src/lib/hookFit.ts)", { got: r0(wide[0].w) + " px wide", limit: (W - 2 * CAP_SIDE) + " px", fix: "shorter kicker or title word" });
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
      // 1. title (with backing) or sub chip under a caption: every caption chunk of the hook, at its first and its last
      // frame on screen (the camera keeps pushing in while a caption stays up)
      const titleHits = [], subHits = [];
      for (const { cap, f } of captionMoments(chunks, dur, fps)) {
        const rows = captionRows(cap), c = cam(f);
        for (const part of parts.filter((x) => x.title)) { const tp = c(part.poly), ov = rows.reduce((a, r) => a + overlap(tp, r), 0); if (ov > TOL) titleHits.push({ cap, part, ov, f, bottom: Math.max(...ys(tp)), top: Math.min(...rows.flatMap(ys)) }); }
        if (subPoly) { const sp = c(subPoly), ov = rows.reduce((a, r) => a + overlap(sp, r), 0); if (ov > TOL) subHits.push(capText(cap)); }
      }
      if (titleHits.length) { const h = titleHits.reduce((a, b) => (b.ov > a.ov ? b : a)); add("error", sc.id, "title-caption", "captions cover the " + h.part.what + " (with its paper backing): title bottom y " + r0(h.bottom) + ", caption top y " + r0(h.top) + " for \"" + capText(h.cap) + "\" (" + titleHits.length + " caption moments). End the last title line above the caption band: fewer or shorter lines, or a smaller size", { f: h.f, got: "title bottom y " + r0(h.bottom), limit: "caption top y " + r0(h.top), fix: "fewer or shorter title lines" }); }
      if (subPoly) {
        const sy = ys(subPoly);
        if (subHits.length) add("error", sc.id, "sub-caption", "sub chip \"" + p.sub + "\" (y " + r0(Math.min(...sy)) + " to " + r0(Math.max(...sy)) + ") sits under the captions (" + subHits.join(" / ") + ")", { got: "sub bottom y " + r0(Math.max(...sy)), limit: "caption top y 1378", fix: "drop the sub chip or shorten the title" });
        const said = (sc.vo ?? "").split(/\s+/).map(norm).filter(Boolean).join(" "), sub = String(p.sub).split(/\s+/).map(norm).filter(Boolean).join(" ");
        if (sub && (" " + said + " ").includes(" " + sub + " ")) add("error", sc.id, "sub-repeat", "sub chip \"" + p.sub + "\" repeats the narration, so it repeats a caption. Leave it out", { got: "\"" + p.sub + "\" is in the narration", fix: "leave the sub out" });
      }
      // 2. hook sticker hidden by (or lying on) the title, kicker or sub
      (p.cutouts ?? []).forEach((c, i) => {
        const f = Math.min(dur - 1, Math.round(dur * 0.68)), sp = stickerPoly(c, c.seed ?? i + 20, f, fps); if (!sp) return;
        const cm = cam(f), s = cm(sp), a = area(s);
        const hid = [...parts.map((x) => x.poly), ...(subPoly ? [subPoly] : [])].reduce((acc, q) => acc + overlap(s, cm(q)), 0) / a;
        if (hid > 0.25) add("error", sc.id, "sticker-title", "hook sticker " + stickerInfo(c.src).name + " (x " + c.x + ", y " + c.y + ") is " + Math.round(Math.min(1, hid) * 100) + "% " + ((c.depth ?? 1) > 1 ? "on top of" : "hidden behind") + " the title area. Keep a hook sticker fully visible and off the title", { f, got: Math.round(Math.min(1, hid) * 100) + "% hidden", limit: "25%", fix: "move the hook sticker off the title (below the captions works)" });
      });
    }
    // ======== checks added 17 Dec 2026 (pass 2): captions, dead air, side safe zone, maps and tags, lists, charts, clippings ========
    const moments = captionMoments(chunks, dur, fps);
    // worst caption overlap of a frame-coordinate polygon (or a function of the frame) over the caption moments in [f0, f1]
    const capHit = (polyAt, f0 = 0, f1 = dur) => {
      let worst = null;
      for (const { cap, f } of moments) {
        if (f < f0 || f > f1) continue;
        const pp = polyAt(f); if (!pp) continue;
        const rows = captionRows(cap), hit = rows.map((r) => clip(pp, r)).filter((c) => c.length > 2), ov = hit.reduce((a, c) => a + area(c), 0);
        if (ov > TOL && (!worst || ov > worst.ov)) worst = { ov, f, cap, top: Math.min(...rows.flatMap(ys)), bottom: Math.max(...ys(pp)) };
      }
      return worst;
    };
    const barStarts = sc.type === "chart" ? (p.bars ?? []).map((b, i) => Math.round(cueFrame(words, p.barCues?.[i] ?? b.label, fps, 1 + i * 1.2) / 2) * 2 - 8) : [];

    // ---- captions themselves (Captions.tsx): a word chip wider than the row. (A chunk of at most 22 chars cannot wrap to
    // three 940 px rows, so the two-row band every other limit assumes always holds.) ----
    {
      const wide = words.map((w) => ({ w: w.w, cw: textW("anton", CAP_SIZE, w.w.toUpperCase()) + 46 })).filter((x) => x.cw > W - 2 * CAP_SIDE);
      if (wide.length) add("error", sc.id, "caption-wide", "the caption word \"" + wide[0].w + "\" is " + r0(wide[0].cw) + " px wide as a chip, more than the " + (W - 2 * CAP_SIDE) + " px between the side safe zones, so it runs off the row", { got: r0(wide[0].cw) + " px", limit: (W - 2 * CAP_SIDE) + " px", fix: "a shorter word in the narration" });
    }

    // ---- dead air: an empty stage, and a long static picture ----
    {
      const firsts = (p.cutouts ?? []).map((c, i) => c.at ?? 6 + i * 5);
      if (["hook", "clipping", "map", "world"].includes(sc.type)) firsts.push(0);
      if (sc.type === "cutout") firsts.push(...(p.figures ?? []).map(figAt), ...(p.lines ?? []).map((l, i) => cueFrame(words, lineCueOf(l, i), fps, 0.4 + i * 1.4)));
      if (sc.type === "text") firsts.push(...(p.lines ?? []).map((l, i) => cueFrame(words, lineCueOf(l, i), fps, 0.5 + i * 1.5)));
      if (sc.type === "list") firsts.push(...(p.items ?? []).map((it, i) => cueFrame(words, it.cue ?? it.big, fps, 0.6 + i * 1.5)));
      if (sc.type === "chart") firsts.push(...barStarts);
      const first = Math.min(dur, ...firsts);
      if (process.env.LAYOUT_DEBUG) console.log("dbg empty", sc.id, sc.type, first);
      if (first > EMPTY_MAX) add("warn", sc.id, "empty-stage", (sc.type === "chart" ? "the chart card is empty (no bar yet)" : "only the backdrop is on screen") + " for the first " + first + " frames (" + (first / fps).toFixed(1) + " s) of the scene", { f: first, got: first + " frames empty", limit: EMPTY_MAX + " frames", fix: sc.type === "chart" ? "cue the first bar on its number or the first word about it" : "cue the first item earlier, or add a sticker that drops in early" });
      // activity intervals [from, to] in scene frames: things landing or growing (camera push and sticker wobble are ambient)
      const act = [];
      const land = (at, len = 8) => act.push([at, at + len]);
      (p.cutouts ?? []).forEach((c, i) => land(c.at ?? 6 + i * 5));
      if (sc.type === "hook") { land(2, 12); (p.lines ?? []).forEach((l, i) => land(8 + i * 6, 12)); if (p.sub) land(30, 12); }
      if (sc.type === "cutout") { (p.figures ?? []).forEach((c, i) => land(figAt(c, i))); (p.lines ?? []).forEach((l, i) => l.split(" ").forEach((_, k) => land(cueFrame(words, lineCueOf(l, i), fps, 0.4 + i * 1.4) + k * 6 - 4))); if (p.stamp) land(cueFrame(words, p.stamp.cue, fps, 3), 16); }
      if (sc.type === "text") { const st = (p.lines ?? []).map((l, i) => cueFrame(words, lineCueOf(l, i), fps, 0.5 + i * 1.5)); (p.lines ?? []).forEach((l, i) => l.split(" ").forEach((_, k) => land(st[i] + k * 6 - 4))); if (p.footer && st.length) land(Math.max(12, Math.min(st[st.length - 1] + (p.lines[p.lines.length - 1].split(" ").length - 1) * 6 + 10, dur - 30))); }
      if (sc.type === "list") (p.items ?? []).forEach((it, i) => { land(cueFrame(words, it.cue ?? it.big, fps, 0.6 + i * 1.5)); if (it.fate) land(cueFrame(words, it.fateCue, fps, 3) + (it.winner ? 0 : i * 5), 6); });
      if (sc.type === "chart") { land(0, 10); (p.bars ?? []).forEach((b, i) => land(barStarts[i], b.highlight ? 30 : 16)); }
      if (sc.type === "clipping") { land(0, 10); const hi = p.highlight ? String(p.body ?? "").indexOf(p.highlight) : -1; act.push([18, 18 + (String(p.body ?? "").length / 34) * fps]); if (hi >= 0) { const hl = Math.max(cueFrame(words, p.highlightCue ?? p.highlight, fps, 3), 18 + ((hi + p.highlight.length) / 34) * fps + 2); land(hl, 9); } if (p.stamp) land(cueFrame(words, p.stampCue ?? String(p.stamp).split(" ").pop(), fps, 5), 16); }
      if (sc.type === "map" || sc.type === "world") { const mm = mapModel(sc, fps, dur), moves = sc.type === "map" || JSON.stringify(sc.props.camTo ?? sc.props.camFrom ?? null) !== JSON.stringify(sc.props.camFrom ?? null); land(0, 10); if (moves) act.push(mm.camFrames); mm.pins.forEach((pl) => land(pl.at)); if (mm.tag) land(mm.tagAt, 2); if (sc.type === "world" && (p.scatter ?? []).length) act.push([cueFrame(words, p.scatterCue, fps, 3), cueFrame(words, p.scatterCue, fps, 3) + 2 * p.scatter.length + 8]); }
      act.sort((x, y) => x[0] - y[0]);
      let still = { len: 0 }, end = 0;
      for (const [a0, a1] of act) { if (a0 > end && a0 - end > still.len) still = { len: a0 - end, from: end }; end = Math.max(end, a1); }
      if (dur - end > still.len) still = { len: dur - end, from: end };
      if (process.env.LAYOUT_DEBUG) console.log("dbg static", sc.id, sc.type, "longest", r0(still.len), "from", r0(still.from ?? 0), "dur", dur);
      if (still.len > STATIC_MAX) add("warn", sc.id, "static", "nothing new lands for " + r0(still.len) + " frames (" + (still.len / fps).toFixed(1) + " s) from scene frame " + r0(still.from) + "; only the camera push moves", { f: r0(still.from), got: r0(still.len) + " frames static", limit: STATIC_MAX + " frames", fix: "split the scene, or add a cued sticker, stamp or headline line in that stretch" });
    }

    // ---- headline rows and footer inside the side safe zone (KineticText rows wrap at the frame width, not at the safe zone) ----
    if ((sc.type === "text" || sc.type === "cutout") && (p.lines ?? []).length) {
      const size = sc.type === "text" ? 170 : p.size ?? 140, boxes = sc.type === "text" ? headlineBoxes(p.lines, 170, 30, 280, 1320) : headlineBoxes(p.lines, size, 18, 240, 920);
      const wide = boxes.map((b) => ({ what: b.what, w: bbox(b.poly).x1 - bbox(b.poly).x0 })).filter((x) => x.w > W - 2 * SAFE_SIDE + 2 * SIDE_TOL);
      if (wide.length) add("warn", sc.id, "headline-side", "a row of the " + wide[0].what + " is " + r0(wide[0].w) + " px wide, past the 70 px side safe zone (" + (W - 2 * SAFE_SIDE) + " px)", { got: r0(wide[0].w) + " px", limit: (W - 2 * SAFE_SIDE) + " px", fix: "shorter words, fewer words per line, or a smaller size" });
      if (sc.type === "text" && p.footer) { const fw = textW("specialelite", 46, p.footer) + 52; if (fw > W - 2 * SAFE_SIDE + 2 * SIDE_TOL) add("warn", sc.id, "footer-side", "footer \"" + p.footer + "\" is " + r0(fw) + " px wide, past the side safe zone", { got: r0(fw) + " px", limit: (W - 2 * SAFE_SIDE) + " px", fix: "a shorter footer" }); }
    }

    // ---- maps: labels, years and the tag inside the map box and the safe zone, clear of each other and of the captions ----
    if (sc.type === "map" || sc.type === "world") {
      const mm = mapModel(sc, fps, dur);
      if (!(mm.camFrames[1] > mm.camFrames[0])) add("error", sc.id, "map-camera", "the map camera range is frames " + mm.camFrames[0] + " to " + mm.camFrames[1] + ": not increasing, Remotion's interpolate throws and the render fails", { got: "frames " + mm.camFrames.join(" to "), limit: "start < end", fix: sc.type === "world" ? "cue camCue on an earlier word" : "a longer scene" });
      if (mm.tag && mm.tagW > W - 2 * SAFE_SIDE) add("error", sc.id, "tag-side", "map tag \"" + mm.tag + "\" is " + r0(mm.tagW) + " px wide; past " + (W - 2 * SAFE_SIDE) + " px it leaves the side safe zone" + (mm.tagW > MAP_W ? " and is cut off by the map edge" : ""), { got: r0(mm.tagW) + " px", limit: (W - 2 * SAFE_SIDE) + " px", fix: "a shorter tag" });
      const found = {};
      const note = (kind, rec) => { if (!found[kind] || rec.v > found[kind].v) found[kind] = rec; };
      // judged once the camera has stopped: while it pans, labels slide in from the map edge by design (MapZoom.tsx)
      const moves = sc.type === "map" || JSON.stringify(p.camTo ?? p.camFrom ?? null) !== JSON.stringify(p.camFrom ?? null);
      const first = Math.min(dur - 1, Math.max(moves ? mm.camFrames[1] : 0, Math.min(...mm.pins.map((pl) => pl.at + 8), mm.tag ? mm.tagAt : dur)));
      const frames = new Set(); for (let f = first; f < dur; f += 3) frames.add(f); frames.add(dur - 1); for (const m of moments) if (m.f >= first) frames.add(m.f);
      for (const f of [...frames].sort((x, y) => x - y)) {
        const parts = mm.pins.flatMap((pl, i) => (f >= pl.at + 8 ? mm.pinParts(pl, i, f) : []));
        const tagOn = mm.tag && f >= mm.tagAt ? { what: "tag \"" + mm.tag + "\"", poly: mm.tagPoly, pin: -1 } : null;
        for (const q of parts) {
          const bb = bbox(q.poly), out = Math.max(-bb.x0, bb.x1 - MAP_W, -bb.y0, bb.y1 - MAP_H);
          if (out > 4) note("map-clip", { v: out, f, msg: "the " + q.what + " is cut off by the map edge by up to " + r0(out) + " px at scene frame " + f, got: r0(out) + " px outside the map", limit: "0 px", fix: q.what.startsWith("pin") ? "zoom out or move the camera so the pin stays on the map" : "use side \"l\", \"r\" or \"b\" toward the map centre, or a shorter label" });
        }
        const inFrame = [...parts, ...(tagOn ? [tagOn] : [])].map((q) => ({ ...q, fp: cam(f)(mm.toFrame(q.poly)) }));
        // side safe zone: the letters (a label chip may run off the frame edge, its text may not enter the 70 px zone)
        for (const q of inFrame) { if (q.what.startsWith("pin") || q.pin < 0) continue; const bb = bbox(q.text ? cam(f)(mm.toFrame(q.text)) : q.fp), into = Math.max(SAFE_SIDE - bb.x0, bb.x1 - (W - SAFE_SIDE)); if (into > SIDE_TOL) note("map-side", { v: into, f, msg: "the text of the " + q.what + " reaches " + r0(into) + " px into the side safe zone at scene frame " + f, got: "text x " + r0(bb.x0) + " to " + r0(bb.x1), limit: "x 70 to 1010", fix: "label side toward the map centre, or a shorter label" }); }
        for (let i = 0; i < inFrame.length; i++) for (let j = i + 1; j < inFrame.length; j++) {
          const A = inFrame[i], B = inFrame[j]; if (A.pin === B.pin && A.pin >= 0) continue; if (A.what.startsWith("pin") && B.what.startsWith("pin")) continue;
          const ov = overlap(A.fp, B.fp); if (ov > TOL) note("map-overlap", { v: ov, f, msg: "the " + A.what + " and the " + B.what + " overlap at scene frame " + f + " (" + r0(ov) + " px²)", got: "overlap " + r0(ov) + " px²", limit: TOL + " px²", fix: "put the labels on different sides (side \"l\", \"r\", \"b\"), or a shorter tag" });
        }
        const m = moments.find((x) => x.f === f);
        if (m) { const rows = captionRows(m.cap); for (const q of inFrame) { if (q.what.startsWith("pin")) continue; const ov = rows.reduce((acc, r) => acc + overlap(q.fp, r), 0); if (ov > TOL) note("map-caption", { v: ov, f, msg: "the caption \"" + capText(m.cap) + "\" covers the " + q.what + " at scene frame " + f + " (bottom y " + r0(bbox(q.fp).y1) + ", caption top y " + r0(Math.min(...rows.flatMap(ys))) + ")", got: q.what.split(" ")[0] + " bottom y " + r0(bbox(q.fp).y1), limit: "caption top y " + r0(Math.min(...rows.flatMap(ys))), fix: "label side \"r\" or \"l\" instead of \"b\", or a camera target lower on the map" }); } }
      }
      for (const [kind, rec] of Object.entries(found)) add(kind === "map-side" ? "warn" : "error", sc.id, kind, rec.msg, { f: rec.f, got: rec.got, limit: rec.limit, fix: rec.fix });
    }

    // ---- list cards: big and small text fit their card, fates fit one line, the stack stays below the top safe zone ----
    if (sc.type === "list") {
      const big = p.bigSize ?? 150, inner = 900 - 60;
      (p.items ?? []).forEach((it, i) => {
        const w = textW("anton", big, String(it.big)) + textW("specialelite", 48, String(it.small ?? "")) + 24;
        if (w > inner) add("error", sc.id, "list-fit", "card " + (i + 1) + " \"" + it.big + "\" + \"" + (it.small ?? "") + "\" needs " + r0(w) + " px, the card has " + inner + " px inside, so the texts run into each other", { got: r0(w) + " px", limit: inner + " px", fix: "a shorter big or small text, or a smaller bigSize" });
        if (it.fate) { const fw = textW("oswald700", 40, String(it.fate).toUpperCase(), 4); if (fw > inner) add("warn", sc.id, "list-fit", "the fate \"" + it.fate + "\" of card " + (i + 1) + " is " + r0(fw) + " px and wraps to two lines (the check models one)", { got: r0(fw) + " px", limit: inner + " px", fix: "a shorter fate" }); }
      });
    }
    // ---- chart: title on one row, labels inside their bar width, value numbers clear of the next bar ----
    if (sc.type === "chart") {
      const n = Math.max(1, (p.bars ?? []).length), barW = Math.min(230, (900 - 120) / n - 30), gapW = (812 - n * barW) / n;
      const tw = textW("anton", 56, String(p.title ?? ""));
      if (tw > 812) add("warn", sc.id, "chart-fit", "chart title \"" + p.title + "\" is " + r0(tw) + " px and wraps (812 px inside the card)", { got: r0(tw) + " px", limit: "812 px", fix: "a shorter title" });
      (p.bars ?? []).forEach((b) => {
        const lw = Math.max(...String(b.label).split(/\s+/).map((x) => textW("oswald700", 38, x))), vw = textW("anton", 60, (b.value).toFixed(b.value % 1 ? 1 : 0));
        if (lw > barW + 4) add("warn", sc.id, "chart-fit", "bar label \"" + b.label + "\" has a word " + r0(lw) + " px wide in a " + r0(barW) + " px column, so it spills over the next label", { got: r0(lw) + " px", limit: r0(barW) + " px", fix: "a shorter label or fewer bars" });
        if (vw > barW + gapW - 8) add("warn", sc.id, "chart-fit", "bar value " + b.value + " is " + r0(vw) + " px wide and reaches the next bar's value", { got: r0(vw) + " px", limit: r0(barW + gapW - 8) + " px", fix: "use a unit (thousands) for smaller numbers, or fewer bars" });
      });
    }
    // ---- clipping card: its bottom stays above the captions, its top below the top safe zone; the typed body and the highlight land in time ----
    if (sc.type === "clipping") {
      const cm = clippingModel(p);
      const hit = capHit((f) => cam(f)(cm.poly), 12);
      if (hit) add("error", sc.id, "clip-caption", "the caption \"" + capText(hit.cap) + "\" covers the clipping card at scene frame " + hit.f + " (card bottom y " + r0(hit.bottom) + ", caption top y " + r0(hit.top) + "; " + cm.head.length + " headline and " + cm.body.length + " body lines)", { f: hit.f, got: "card bottom y " + r0(hit.bottom), limit: "caption top y " + r0(hit.top), fix: "a shorter body, headline or note" });
      if (cm.top < SAFE_TOP - SIDE_TOL) add("warn", sc.id, "card-top", "the clipping card starts at y " + r0(cm.top) + ", inside the top safe zone (220)", { got: "top y " + r0(cm.top), limit: "y 220", fix: "a shorter body, headline or note" });
      const typedEnd = Math.round(18 + (String(p.body ?? "").length / 34) * fps);
      late("the typed body (last letter)", typedEnd);
      const hi = p.highlight ? String(p.body ?? "").indexOf(p.highlight) : -1;
      if (hi >= 0) late("highlight \"" + p.highlight + "\"", Math.round(Math.max(cueFrame(words, p.highlightCue ?? p.highlight, fps, 3), 18 + ((hi + p.highlight.length) / 34) * fps + 2)) + 9);
    }
    // ---- more late cues: world pins and scatter, cued figures ----
    if (sc.type === "world") { const mm = mapModel(sc, fps, dur); mm.pins.forEach((pl) => late("pin " + (pl.label ?? ""), pl.at + 8)); if ((p.scatter ?? []).length) late("half of the scatter dots", cueFrame(words, p.scatterCue, fps, 3) + 2 * Math.floor((p.scatter.length - 1) / 2) + 8); }
    if (sc.type === "cutout") (p.figures ?? []).forEach((c, i) => { if (c.cue) late("figure " + (stickerInfo(c.src)?.name ?? i), figAt(c, i) + 8); });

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
