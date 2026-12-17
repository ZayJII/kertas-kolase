
/**
 * Hook title fit. The hook block (kicker, title lines, sub chip) is centred in y 260 to 1280, so a tall block grows down
 * into the caption band (one caption row starts at y 1378). hookTitleSize returns the largest size <= the requested one
 * for which every word fits a row inside the side safe zone, the bottom of the last title line, with its paper backing (-4% to +9% of the line, rotated -2 deg) and the
 * sub chip, stays at or above HOOK_LIMIT, and (given the captions and camera) the backing stays above every hook caption
 * while the camera pushes in. Mirrors Hook in src/scenes/index.tsx and
 * the hook model in scripts/layout-check.mjs.
 */
// Anton advance widths (em) copied from scripts/font-metrics.json, only for line wrapping.
const ANTON: Record<string, number> = {" ": 0.2344, "!": 0.229, "\"": 0.4287, "#": 0.5464, "$": 0.4619, "%": 1.0566, "&": 0.52, "'": 0.2139, "(": 0.291, ")": 0.291, "*": 0.4521, "+": 0.3555, ",": 0.2363, "-": 0.311, ".": 0.2285, "/": 0.4053, "0": 0.4941, "1": 0.3306, "2": 0.4941, "3": 0.4941, "4": 0.4941, "5": 0.4941, "6": 0.4941, "7": 0.4941, "8": 0.4941, "9": 0.4941, ":": 0.2417, ";": 0.2451, "<": 0.3213, "=": 0.311, ">": 0.3213, "?": 0.4922, "@": 0.8643, "A": 0.4854, "B": 0.4785, "C": 0.4741, "D": 0.4932, "E": 0.4116, "F": 0.3989, "G": 0.4849, "H": 0.499, "I": 0.2266, "J": 0.4663, "K": 0.4722, "L": 0.3975, "M": 0.7461, "N": 0.498, "O": 0.4863, "P": 0.4722, "Q": 0.4937, "R": 0.4766, "S": 0.4614, "T": 0.3955, "U": 0.4736, "V": 0.4692, "W": 0.7119, "X": 0.4839, "Y": 0.4463, "Z": 0.4102, "[": 0.3179, "\\": 0.4053, "]": 0.3179, "^": 0.4736, "_": 0.3652, "`": 0.3174, "a": 0.4834, "b": 0.5015, "c": 0.4912, "d": 0.498, "e": 0.4883, "f": 0.2803, "g": 0.5039, "h": 0.5054, "i": 0.2432, "j": 0.2627, "k": 0.4907, "l": 0.248, "m": 0.7583, "n": 0.4985, "o": 0.4966, "p": 0.5015, "q": 0.498, "r": 0.3467, "s": 0.4746, "t": 0.3052, "u": 0.499, "v": 0.4609, "w": 0.6963, "x": 0.459, "y": 0.4609, "z": 0.3857, "{": 0.3398, "|": 0.2163, "}": 0.3403, "~": 0.4927, "·": 0.2344, "’": 0.2319, "“": 0.4639, "”": 0.4629};
const textW = (size: number, text: string) => [...text].reduce((w, ch) => w + (ANTON[ch] ?? 0.434) * size, 0);
const W = 1080;
export const HOOK_LIMIT = 1362;
/** A title row (text plus its 20 px padding on each side) stays inside the 70 px side safe zone: 1080 - 2 * 70 - 2 * 20. */
export const HOOK_WRAP = 900;

const rows = (F: number, l: string) => {
  let n = 1, cur = "";
  for (const w of l.split(" ")) { const t = cur ? cur + " " + w : w; if (cur && textW(F, t) > HOOK_WRAP) { n++; cur = w; } else cur = t; }
  return n;
};

export const hookBottom = (size: number, lines: string[], kicker?: string, sub?: string) => {
  const F = size * 1.12;
  const n = lines.reduce((a, l) => a + rows(F, l), 0);
  const kh = kicker ? 1.482 * 64 + 20 : 0;
  const subH = sub ? 50 + 52 + 16 : 0;
  const total = (kicker ? kh + 40 : 0) + n * F + subH;
  let bottom = 260 + (1020 - total) / 2 + (kicker ? kh + 40 : 0) + n * F + 0.09 * F;
  // backing rotated -2 deg: lowest corner is about half the frame width times sin 2 deg lower
  bottom += (W / 2) * Math.sin((2 * Math.PI) / 180);
  if (sub) bottom += subH;
  return bottom;
};

/** Hook captions and camera, so the fit also holds while the camera pushes in under a late hook caption. */
export type HookCam = { index: number; dur: number; fps: number; words: { w: string; start: number; end: number }[] };

// ---- copies of the engine rules (src/lib/motion.ts, src/scenes/index.tsx Scene, src/components/Captions.tsx) ----
const LEAD = 0.2;
const stepFrame = (frame: number, fps = 30, stepFps = 10) => { const hold = Math.max(1, Math.round(fps / stepFps)); return Math.floor(frame / hold) * hold; };
const rng = (seed: number) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const chunk = (words: HookCam["words"]) => {
  const out: HookCam["words"][] = []; let cur: HookCam["words"] = [];
  for (const w of words) {
    const len = [...cur, w].map((x) => x.w).join(" ").length;
    if (cur.length && (cur.length >= 3 || len > 22)) { out.push(cur); cur = []; }
    cur.push(w);
    if (/[.,!?]$/.test(w.w)) { out.push(cur); cur = []; }
  }
  if (cur.length) out.push(cur);
  return out;
};
/** Row boxes [x0, x1, top] of one caption chunk (Anton 97 px chips, padding 23 px, gap 18, rows of 940 px, bottom y 1500). */
const capRows = (c: HookCam["words"]) => {
  const ws = c.map((w) => textW(97, w.w.toUpperCase()) + 46), out: number[][] = [];
  let row: number[] = [], sum = 0;
  for (const cw of ws) { if (row.length && sum + 18 + cw > 940) { out.push(row); row = []; sum = 0; } sum += (row.length ? 18 : 0) + cw; row.push(cw); }
  out.push(row);
  const rowH = 97 * 1.05 + 20;
  return out.map((r, i) => { const wd = r.reduce((a, b) => a + b, 0) + 18 * (r.length - 1); return [W / 2 - wd / 2, W / 2 + wd / 2, 1500 - (out.length - 1 - i) * (rowH + 18) - rowH]; });
};
/** Frames [first, last] while each hook caption chunk is on screen, with its rows. */
const capMoments = (cam: HookCam) => {
  const cs = chunk(cam.words), out: { f: number; rows: number[][] }[] = [];
  cs.forEach((c, k) => {
    let first = -1, last = -1;
    for (let f = 0; f < cam.dur; f++) {
      const t = f / cam.fps - LEAD;
      if (t < c[0].start - 0.05) continue;
      if (k < cs.length - 1 && !(t < cs[k + 1][0].start - 0.05)) break;
      if (t > c[c.length - 1].end + 0.6) continue;
      if (first < 0) first = f;
      last = f;
    }
    if (first >= 0) { const rows = capRows(c); out.push({ f: first, rows }); if (last !== first) out.push({ f: last, rows }); }
  });
  return out;
};
/** True when the bottom edge of the last title backing, seen through the scene camera, reaches a caption row. */
const hitsCaptions = (size: number, lines: string[], kicker: string | undefined, sub: string | undefined, cam: HookCam) => {
  const F = size * 1.12;
  const n = lines.reduce((a, l) => a + rows(F, l), 0);
  const kh = kicker ? 1.482 * 64 + 20 : 0, subH = sub ? 50 + 52 + 16 : 0;
  const total = (kicker ? kh + 40 : 0) + n * F + subH;
  const lastRows = rows(F, lines[lines.length - 1] ?? "");
  const lineTop = 260 + (1020 - total) / 2 + (kicker ? kh + 40 : 0) + (n - lastRows) * F, h = lastRows * F;
  const cy = lineTop + h / 2, by = lineTop + 1.09 * h, a2 = (-2 * Math.PI) / 180;
  // bottom edge of the backing at x, rotated -2 deg about the line centre (W / 2, cy)
  const edge = (x: number) => [W / 2 + (x - W / 2) * Math.cos(a2) - (by - cy) * Math.sin(a2), cy + (x - W / 2) * Math.sin(a2) + (by - cy) * Math.cos(a2)];
  const r = rng(cam.index * 7 + 3), dir = r() > 0.5 ? 1 : -1, ox = ((35 + r() * 30) / 100) * W, oy = ((35 + r() * 30) / 100) * 1920;
  for (const m of capMoments(cam)) {
    const k = stepFrame(m.f, cam.fps, 15) / cam.dur, s = 1 + 0.07 * k, a = (dir * 0.7 * k * Math.PI) / 180, tx = dir * -10 * k, ty = -8 * k;
    const camY = ([x, y]: number[]) => { const dx = x - ox + tx, dy = y - oy + ty; return oy + s * (dx * Math.sin(a) + dy * Math.cos(a)); };
    for (const [x0, x1, top] of m.rows) if (Math.max(camY(edge(x0)), camY(edge(x1))) > top - 2) return true;
  }
  return false;
};

/**
 * Largest title size <= size for which: every word fits a title row inside the side safe zone (HOOK_WRAP), the block
 * ends above HOOK_LIMIT, and, when cam is given, the last title backing stays above every hook caption at the first and
 * last frame that caption is on screen, with the camera push-in of that frame. Never below 80.
 */
export const hookTitleSize = (lines: string[], kicker?: string, sub?: string, size = 330, cam?: HookCam) => {
  let s = size;
  const widest = Math.max(0, ...lines.flatMap((l) => l.split(" ")).map((w) => textW(1.12, w)));
  while (s > 80 && (widest * s > HOOK_WRAP || hookBottom(s, lines, kicker, sub) > HOOK_LIMIT || (cam && cam.words.length && hitsCaptions(s, lines, kicker, sub, cam)))) s -= 2;
  return s;
};
