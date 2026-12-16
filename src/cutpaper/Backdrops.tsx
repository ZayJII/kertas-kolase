import React from "react";
import { AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { fall, rng, stepFrame } from "../lib/motion";
import type { BackdropName } from "../lib/backdrop";
import { CP, CP_BG, CP_FIBRE } from "./CutPaper";

/**
 * Adaptive cut-paper backdrops. Each one is a base sheet plus a short stack of scissor-cut pieces drawn on a 1080x1920 board.
 * Every piece gets the same paper treatment: matte face, fibre grain, thin lighter cut rim, and a soft shadow that grows with its depth
 * (z: 0 = far, 1 = near). Holes (windows, frames) are real cut-outs, so the layer behind shows through with its own rim.
 * Which backdrop a scene gets is decided in src/lib/backdrop.ts (docs/BACKDROPS.md).
 */

type Pt = [number, number];
export type Piece = { d: string; c: string; z: number; evenodd?: boolean; rim?: boolean; dx?: number; dy?: number };
const BW = 1080, BH = 1920;

/** Base sheet colour per backdrop. Tints stay inside the collage palette. */
export const BASE: Record<BackdropName, string> = {
  night: CP.blue,
  city: "#c3b189", // light khaki, warm late-afternoon sky
  desk: CP.khaki, // kraft desk top
  hills: "#9cb0b9", // pale dusty blue day sky
  interior: "#aab197", // light sage wall
  map: CP.tealMid, // sea
};
const SKY = "#9cb0b9", SAGE_L = "#b8bda4", TEAL_D = "#38545b", KHAKI_D = "#8a7a55";

// ---------- shape helpers (board px) ----------
const path = (pts: Pt[]) => "M" + pts.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L") + "Z";
const paths = (...ps: Pt[][]) => ps.map(path).join(" ");
const rot = (pts: Pt[], cx: number, cy: number, deg: number): Pt[] => {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]);
};
/** Scissor-cut rectangle: a few points per side with a small sideways wobble. */
const rectCut = (r: () => number, x: number, y: number, w: number, h: number, amp = 2.5): Pt[] => {
  const pts: Pt[] = [];
  const n = (len: number) => Math.max(2, Math.round(len / 140));
  const side = (x0: number, y0: number, x1: number, y1: number) => {
    const k = n(Math.hypot(x1 - x0, y1 - y0));
    const nx = -(y1 - y0), ny = x1 - x0, l = Math.hypot(nx, ny) || 1;
    for (let i = 0; i < k; i++) { const t = i / k; const j = i === 0 ? (r() - 0.5) * amp * 0.6 : (r() - 0.5) * 2 * amp; pts.push([x0 + (x1 - x0) * t + (nx / l) * j, y0 + (y1 - y0) * t + (ny / l) * j]); }
  };
  side(x, y, x + w, y); side(x + w, y, x + w, y + h); side(x + w, y + h, x, y + h); side(x, y + h, x, y);
  return pts;
};
const circleCut = (r: () => number, cx: number, cy: number, R: number, amp = 0.012): Pt[] =>
  Array.from({ length: 44 }, (_, i) => { const a = (i / 44) * Math.PI * 2; const k = R * (1 + (r() - 0.5) * 2 * amp); return [cx + Math.cos(a) * k, cy + Math.sin(a) * k] as Pt; });
/** Organic island / land blob. */
const blob = (r: () => number, cx: number, cy: number, R: number, sx = 1, sy = 1): Pt[] => {
  const p1 = r() * 6, p2 = r() * 6, p3 = r() * 6;
  return Array.from({ length: 60 }, (_, i) => { const a = (i / 60) * Math.PI * 2; const k = R * (1 + 0.16 * Math.sin(3 * a + p1) + 0.09 * Math.sin(5 * a + p2) + 0.05 * Math.sin(9 * a + p3)); return [cx + Math.cos(a) * k * sx, cy + Math.sin(a) * k * sy] as Pt; });
};
const star = (cx: number, cy: number, R: number, n = 5, inner = 0.45, rotA = -Math.PI / 2): Pt[] =>
  Array.from({ length: n * 2 }, (_, i) => { const a = rotA + (i * Math.PI) / n; const k = i % 2 ? R * inner : R; return [cx + Math.cos(a) * k, cy + Math.sin(a) * k] as Pt; });
/** Puffy cloud: round lobes on top, flat cut bottom. */
const cloud = (r: () => number, cx: number, cy: number, w: number): Pt[] => {
  const h = w * 0.42, pts: Pt[] = [], lobes = 4, left = cx - w / 2, right = cx + w / 2, bottom = cy + h * 0.45;
  for (let i = 0; i <= 6; i++) pts.push([right - w * (i / 6), bottom + (r() - 0.5) * 4]);
  pts.push([left - w * 0.01, cy + h * 0.05]);
  const lw = w / lobes;
  for (let l = 0; l < lobes; l++) {
    const mid = l === 1 || l === 2, lx = left + lw * (l + 0.5), rad = lw * (mid ? 0.72 : 0.55) * (0.92 + r() * 0.16), ly = cy - (mid ? h * 0.28 : h * 0.02);
    const a0 = Math.PI * (l === 0 ? 1.0 : 1.2), a1 = Math.PI * (l === lobes - 1 ? 2.0 : 1.8);
    for (let s = 0; s <= 9; s++) { const a = a0 + (a1 - a0) * (s / 9); pts.push([lx + Math.cos(a) * rad * 1.05, ly + Math.sin(a) * rad]); }
  }
  pts.push([right + w * 0.01, cy + h * 0.05]);
  return pts;
};
/** Flat streak cloud: a long lozenge with rounded cut ends. */
const streak = (cx: number, cy: number, w: number, h: number): Pt[] => {
  const pts: Pt[] = [];
  for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 + (Math.PI * i) / 12; pts.push([cx + w / 2 - h / 2 + Math.cos(a) * h / 2, cy + Math.sin(a) * h / 2]); }
  for (let i = 0; i <= 12; i++) { const a = Math.PI / 2 + (Math.PI * i) / 12; pts.push([cx - w / 2 + h / 2 + Math.cos(a) * h / 2, cy + Math.sin(a) * h / 2]); }
  return pts;
};
const crescent = (cx: number, cy: number, R: number): Pt[] => {
  const pts: Pt[] = [];
  for (let i = 0; i <= 40; i++) { const a = Math.PI * 0.42 + Math.PI * 1.16 * (i / 40); pts.push([cx + Math.cos(a) * R, cy + Math.sin(a) * R]); }
  const ix = cx + R * 0.42;
  for (let i = 40; i >= 0; i--) { const a = Math.PI * 0.5 + Math.PI * (i / 40); pts.push([ix + Math.cos(a) * R * 0.8, cy + R * 0.08 + Math.sin(a) * R * 0.8]); }
  return pts;
};
/** Hill ridge across the board, closed at the bottom. Also returns its height function so trees can stand on it. */
const ridgeFn = (r: () => number, base: number, amp: number, slope = 0) => { const ph = r() * 6; return (x: number) => base + slope * (x / BW) + amp * Math.sin(x / 260 + ph); };
const ridge = (r: () => number, f: (x: number) => number): Pt[] => {
  const pts: Pt[] = [];
  for (let x = -80; x <= BW + 120; x += 70) pts.push([x, f(x) + (r() - 0.5) * 8]);
  return pts.concat([[BW + 120, BH + 80], [-80, BH + 80]]);
};
/** Two-tier pine cut as one outline, standing at (x, y). */
const pine = (x: number, y: number, h: number): Pt[] => {
  const w = h * 0.62;
  return [[x, y - h], [x + w * 0.34, y - h * 0.52], [x + w * 0.17, y - h * 0.52], [x + w * 0.5, y - h * 0.16], [x + w * 0.07, y - h * 0.16], [x + w * 0.07, y], [x - w * 0.07, y], [x - w * 0.07, y - h * 0.16], [x - w * 0.5, y - h * 0.16], [x - w * 0.17, y - h * 0.52], [x - w * 0.34, y - h * 0.52]];
};
/** Building with a flat, stepped or peaked top; optional grid of cut-out windows (evenodd holes). */
const building = (r: () => number, x: number, base: number, w: number, h: number, top: "flat" | "step" | "peak", windows: boolean): { d: string; evenodd: boolean } => {
  const y = base - h;
  let outline: Pt[];
  if (top === "step") outline = [[x, y + 40], [x + w * 0.22, y + 40], [x + w * 0.22, y], [x + w * 0.78, y], [x + w * 0.78, y + 40], [x + w, y + 40], [x + w, base + 40], [x, base + 40]];
  else if (top === "peak") outline = [[x, y + 50], [x + w / 2, y - 20], [x + w, y + 50], [x + w, base + 40], [x, base + 40]];
  else outline = rectCut(r, x, y, w, h + 40, 1.5);
  if (!windows) return { d: path(outline), evenodd: false };
  const holes: Pt[][] = [];
  const cols = w > 170 ? 3 : 2, ww = 30, wh = 42, gx = (w - cols * ww) / (cols + 1);
  for (let row = 0; y + 90 + row * 86 < base - 40; row++) for (let c = 0; c < cols; c++) if (r() > 0.22) holes.push(rectCut(r, x + gx + c * (ww + gx), y + 90 + row * 86, ww, wh, 1));
  return { d: paths(outline, ...holes), evenodd: true };
};
/** Pencil lying from (x0,y0) to (x1,y1): body, sharpened wood cone and graphite tip as three pieces. */
const pencil = (x0: number, y0: number, x1: number, y1: number, th = 34): Piece[] => {
  const L = Math.hypot(x1 - x0, y1 - y0), deg = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
  const at = (pts: Pt[]) => path(rot(pts.map(([u, v]) => [x0 + u, y0 + v] as Pt), x0, y0, deg));
  const body = L * 0.8, cone = L - body;
  return [
    { d: at([[0, -th / 2], [body, -th / 2], [body, th / 2], [0, th / 2]]), c: CP.coral, z: 0.7 },
    { d: at([[body, -th / 2], [L - cone * 0.3, -th * 0.15], [L - cone * 0.3, th * 0.15], [body, th / 2]]), c: CP.creamLight, z: 0.7 },
    { d: at([[L - cone * 0.3, -th * 0.15], [L, 0], [L - cone * 0.3, th * 0.15]]), c: CP.ink, z: 0.7, rim: false },
    { d: at([[-th * 0.7, -th / 2], [0, -th / 2], [0, th / 2], [-th * 0.7, th / 2]]), c: CP.sage, z: 0.7 },
  ];
};
const ellipse = (cx: number, cy: number, rx: number, ry: number): Pt[] => Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * Math.PI * 2; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] as Pt; });
/** Lens-shaped leaf. */
const leaf = (cx: number, cy: number, len: number, deg: number): Pt[] => {
  const pts: Pt[] = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([cx + (t - 0.5) * len, cy - Math.sin(t * Math.PI) * len * 0.22]); }
  for (let i = 9; i >= 1; i--) { const t = i / 10; pts.push([cx + (t - 0.5) * len, cy + Math.sin(t * Math.PI) * len * 0.22]); }
  return rot(pts, cx, cy, deg);
};

// ---------- the six backdrops ----------
const build: Record<BackdropName, (r: () => number) => Piece[]> = {
  /** Night: crescent moon, stars, clouds, layered hills. Only for night, sleep, space or mystery scenes. */
  night: (r) => {
    const f1 = ridgeFn(r, 1500, 50, -120), f2 = ridgeFn(r, 1560, 44, 140), f3 = ridgeFn(r, 1680, 40, -60), f4 = ridgeFn(r, 1790, 30, 40);
    return [
      { d: path(crescent(150 + r() * 30, 150 + r() * 20, 150)), c: CP.cream, z: 0.15, dx: 4, dy: 3 },
      { d: path(star(330, 90, 30)), c: CP.coral, z: 0.1, dx: 3, dy: -2 },
      { d: path(star(880, 130, 24, 5, 0.45, -1.2)), c: CP.sage, z: 0.1, dx: -3, dy: 2 },
      { d: path(star(980, 330, 20)), c: CP.cream, z: 0.1, dx: 2, dy: 3 },
      { d: path(star(70, 470, 22, 5, 0.45, -1.4)), c: CP.blueLight, z: 0.1, dx: -2, dy: -3 },
      { d: path(cloud(r, 880 + r() * 40, 250 + r() * 30, 420)), c: CP.cream, z: 0.3, dx: -6, dy: 3 },
      { d: path(cloud(r, 120 + r() * 40, 640 + r() * 40, 380)), c: CP.sage, z: 0.3, dx: 5, dy: -3 },
      { d: path(cloud(r, 960 + r() * 30, 1230 + r() * 30, 360)), c: CP.sage, z: 0.35, dx: -5, dy: 2 },
      { d: path(ridge(r, f1)), c: CP.sage, z: 0.5 },
      { d: path(ridge(r, f2)), c: CP.tealMid, z: 0.6 },
      { d: path(ridge(r, f3)), c: CP.khaki, z: 0.75 },
      { d: path(ridge(r, f4)), c: CP.coral, z: 0.9 },
    ];
  },
  /** City: coral sun, flat clouds, a far skyline and a near row of buildings with cut-out windows. Places, towns, politics, money. */
  city: (r) => {
    const back: Piece[] = [], front: Piece[] = [];
    let x = -40;
    while (x < BW + 40) { const w = 120 + r() * 90; const h = 260 + r() * 260; back.push({ d: building(r, x, 1600, w - 14, h, r() > 0.6 ? "step" : "flat", false).d, c: CP.blueLight, z: 0.45 }); x += w; }
    x = -60;
    const cols = [CP.teal, CP.blue, TEAL_D, CP.tealMid];
    let k = 0;
    while (x < BW + 40) { const w = 170 + r() * 110; const h = 300 + r() * 200; const b = building(r, x, 1830, w - 18, h, (["flat", "peak", "step"] as const)[k % 3], true); front.push({ d: b.d, evenodd: true, c: cols[k % cols.length], z: 0.75 }); x += w; k++; }
    return [
      { d: path(circleCut(r, 250, 330, 105)), c: CP.coral, z: 0.1, dx: 2, dy: 2 },
      { d: path(streak(820, 250, 420, 70)), c: CP.creamLight, z: 0.25, dx: -6, dy: 0 },
      { d: path(streak(660, 360, 300, 56)), c: CP.cream, z: 0.3, dx: 5, dy: 0 },
      { d: path(streak(200, 640, 300, 56)), c: CP.creamLight, z: 0.3, dx: -4, dy: 0 },
      ...back,
      ...front,
      { d: path(rectCut(r, -40, 1830, BW + 80, 140, 2)), c: CP.khaki, z: 0.9 },
      { d: paths(...Array.from({ length: 7 }, (_, i) => rectCut(r, 20 + i * 160, 1874, 90, 14, 1))), c: CP.creamLight, z: 0.95, rim: false },
    ];
  },
  /** Desk: kraft desk top, a folded ruled sheet, an index card, note cards, an envelope and a pencil. Words, writing, news, school. */
  desk: (r) => {
    const sheet = (pts: Pt[]) => path(rot(pts, 280, 230, -8));
    const lines = Array.from({ length: 7 }, (_, i) => sheet(rectCut(r, -40, 120 + i * 52, 640, 6, 0.6))).join(" ");
    const env: Pt[] = rot(rectCut(r, 600, 1520, 560, 380, 2), 880, 1710, -6);
    const flap: Pt[] = rot([[600, 1520], [1160, 1520], [880, 1720]], 880, 1710, -6);
    return [
      { d: sheet([[-60, -80], [280, -80], [280, 560], [-60, 560]]), c: CP.cream, z: 0.2 },
      { d: sheet([[280, -80], [640, -80], [640, 560], [280, 560]]), c: CP.creamLight, z: 0.2 },
      { d: lines, c: CP.blueLight, z: 0.22, rim: false },
      { d: sheet(rectCut(r, 40, -80, 10, 640, 0.5)), c: CP.coral, z: 0.22, rim: false },
      { d: path(rot(rectCut(r, 720, 150, 420, 280, 2), 930, 290, 7)), c: CP.blueLight, z: 0.35, dx: -2 },
      { d: paths(...[0, 1, 2].map((i) => rot(rectCut(r, 760, 210 + i * 60, 300, 8, 0.5), 930, 290, 7))), c: CP.cream, z: 0.37, rim: false },
      { d: path(rot(rectCut(r, -60, 1560, 440, 320, 2), 160, 1720, 5)), c: CP.cream, z: 0.4 },
      { d: path(rot(rectCut(r, -20, 1600, 400, 290, 2), 180, 1745, -4)), c: CP.sage, z: 0.5 },
      { d: path(env), c: CP.creamLight, z: 0.55 },
      { d: path(flap), c: CP.cream, z: 0.6 },
      { d: path(circleCut(r, 880, 1700, 34)), c: CP.coral, z: 0.62 },
      ...pencil(150, 1650, 610, 1570, 34),
    ];
  },
  /** Hills: daytime sky, coral sun, clouds, layered hills with pines. Nature, farms, weather, the outdoors. */
  hills: (r) => {
    const f1 = ridgeFn(r, 1440, 70, -140), f2 = ridgeFn(r, 1560, 50, 120), f3 = ridgeFn(r, 1700, 40, -80), f4 = ridgeFn(r, 1820, 26, 60);
    const trees = (f: (x: number) => number, xs: number[], h: number) => paths(...xs.map((x) => pine(x, f(x) + 14, h * (0.85 + r() * 0.3))));
    return [
      { d: path(circleCut(r, 820, 280, 100)), c: CP.coral, z: 0.1, dx: 2, dy: 2 },
      { d: path(cloud(r, 250, 330, 380)), c: CP.creamLight, z: 0.25, dx: 6, dy: 2 },
      { d: path(cloud(r, 900, 600, 300)), c: CP.cream, z: 0.3, dx: -5, dy: -2 },
      { d: path(ridge(r, f1)), c: SAGE_L, z: 0.4 },
      { d: trees(f2, [150, 230, 860, 950], 150), c: TEAL_D, z: 0.5 },
      { d: path(ridge(r, f2)), c: CP.sage, z: 0.55 },
      { d: path(ridge(r, f3)), c: CP.tealMid, z: 0.7 },
      { d: trees(f4, [90, 980], 190), c: TEAL_D, z: 0.8 },
      { d: path(ridge(r, f4)), c: CP.khaki, z: 0.85 },
    ];
  },
  /** Interior: sage wall, a window with sky behind cut-out panes, a framed picture, wainscot, floor, rug and a potted plant. Home, family, everyday life. */
  interior: (r) => {
    const win = rectCut(r, 80, 170, 420, 500, 2);
    const panes = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([c, w]) => rectCut(r, 110 + c * 190, 200 + w * 225, 170, 205, 1.2));
    const frame = rectCut(r, 660, 250, 320, 380, 2), hole = rectCut(r, 700, 290, 240, 300, 1.2);
    return [
      { d: path(rectCut(r, 100, 190, 380, 460, 1)), c: SKY, z: 0.05, rim: false },
      { d: path(cloud(r, 250, 330, 180)), c: CP.creamLight, z: 0.08, rim: false },
      { d: path(rectCut(r, 100, 520, 380, 130, 1)), c: CP.sage, z: 0.1, rim: false },
      { d: paths(win, ...panes), evenodd: true, c: CP.creamLight, z: 0.4 },
      { d: path(rectCut(r, 700, 290, 240, 300, 1)), c: CP.tealMid, z: 0.1, rim: false },
      { d: path(circleCut(r, 870, 380, 40)), c: CP.coral, z: 0.12, rim: false },
      { d: path(ridge(r, (x) => 520 + 30 * Math.sin(x / 60)).map(([x, y]) => [Math.min(940, Math.max(700, x)), Math.min(590, y)] as Pt)), c: CP.sage, z: 0.14, rim: false },
      { d: paths(frame, hole), evenodd: true, c: CP.khaki, z: 0.45 },
      { d: path(rectCut(r, -40, 1330, BW + 80, 420, 2)), c: SAGE_L, z: 0.5 },
      { d: path(rectCut(r, -40, 1300, BW + 80, 40, 1)), c: CP.creamLight, z: 0.55 },
      { d: path(rectCut(r, -40, 1740, BW + 80, 220, 2)), c: KHAKI_D, z: 0.65 },
      { d: path(ellipse(470, 1835, 380, 70)), c: CP.blueLight, z: 0.7 },
      { d: path(ellipse(470, 1835, 300, 44)), c: CP.cream, z: 0.72, rim: false },
      { d: path(ellipse(470, 1835, 250, 30)), c: CP.blueLight, z: 0.73, rim: false },
      { d: paths(leaf(930, 1500, 190, -70), leaf(900, 1540, 170, -120), leaf(980, 1560, 160, -30)), c: CP.sage, z: 0.8 },
      { d: path([[860, 1610], [1010, 1610], [985, 1760], [885, 1760]]), c: CP.coral, z: 0.85 },
    ];
  },
  /** Map: teal sea, cut-paper land, wave strips, a dashed route and a compass rose. World, travel, languages, countries. */
  map: (r) => {
    const route: Pt[][] = [];
    const P = (t: number): Pt => { const a: Pt = [250, 520], c: Pt = [1000, 900], b: Pt = [800, 1560]; return [(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]]; };
    for (let i = 0; i < 22; i++) { const t = i / 22, [x, y] = P(t), [x2, y2] = P(t + 0.01); const deg = (Math.atan2(y2 - y, x2 - x) * 180) / Math.PI; route.push(rot([[x - 14, y - 5], [x + 14, y - 5], [x + 14, y + 5], [x - 14, y + 5]], x, y, deg)); }
    const wave = (cx: number, cy: number, w: number) => { const pts: Pt[] = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push([cx + (t - 0.5) * w, cy + Math.sin(t * Math.PI * 2) * 8 - 4]); } for (let i = 16; i >= 0; i--) { const t = i / 16; pts.push([cx + (t - 0.5) * w, cy + Math.sin(t * Math.PI * 2) * 8 + 4]); } return pts; };
    return [
      { d: paths(wave(780, 680, 120), wave(160, 980, 110), wave(560, 1300, 130), wave(330, 330 + 420, 90)), c: CP.blueLight, z: 0.1, rim: false },
      { d: path(blob(r, 90, 230, 330, 1.1, 0.9)), c: CP.khaki, z: 0.3 },
      { d: path(blob(r, 60, 200, 150, 1, 0.8)), c: CP.sage, z: 0.35 },
      { d: path(blob(r, 1020, 1720, 380)), c: CP.sage, z: 0.3 },
      { d: path(blob(r, 1010, 1760, 200, 1.1, 0.8)), c: CP.khaki, z: 0.35 },
      { d: path(blob(r, 840, 560, 90)), c: CP.cream, z: 0.3 },
      { d: path(blob(r, 140, 1580, 140, 1.2, 0.8)), c: CP.cream, z: 0.32 },
      { d: paths(...route), c: CP.coral, z: 0.5, rim: false },
      { d: path(circleCut(r, 250, 520, 18)), c: CP.coral, z: 0.55 },
      { d: path(star(900, 240, 120, 8, 0.38, -Math.PI / 2)), c: CP.creamLight, z: 0.6, dx: 1, dy: 1 },
      { d: path(star(900, 240, 84, 4, 0.28, -Math.PI / 2)), c: CP.coral, z: 0.65, dx: 1, dy: 1 },
      { d: path(circleCut(r, 900, 240, 14)), c: TEAL_D, z: 0.7, rim: false },
    ];
  },
};

/** Base sheet: flat matte paper in the backdrop colour with the shared fibre grain (night keeps its dusty blue sheet texture). */
export const BaseSheet: React.FC<{ name: BackdropName }> = ({ name }) => (
  <AbsoluteFill style={{ backgroundColor: BASE[name], backgroundImage: name === "night" ? CP_BG : undefined, backgroundSize: "cover" }}>
    {name !== "night" && <AbsoluteFill style={{ backgroundImage: CP_FIBRE, backgroundSize: "1024px", mixBlendMode: "overlay", opacity: 0.6 }} />}
  </AbsoluteFill>
);

/**
 * The collage stack behind a scene.
 * Paper motion, all quantised to stop-motion steps: pieces settle in from below at the start of the scene (near layers travel further),
 * drift a little per layer (parallax by depth over the scene), and each piece re-sits with a tiny tilt now and then like a hand-moved cut-out.
 */
export const Backdrop: React.FC<{ name: BackdropName; seed: number; progress?: number }> = ({ name, seed, progress = 0 }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = stepFrame(frame, fps, 12) / fps;
  const pieces = React.useMemo(() => build[name](rng(seed * 101 + 3)), [name, seed]);
  const fibreId = "cpfibre-" + name + "-" + seed;
  const levels = [...new Set(pieces.map((p) => Math.round(p.z * 10)))];
  return (
    <AbsoluteFill style={{ overflow: "hidden", pointerEvents: "none" }}>
      <BaseSheet name={name} />
      {/* one SVG for the whole stack (cheaper than a layer per piece); shadows are SVG filters, one per depth step */}
      <svg viewBox={"0 0 " + BW + " " + BH} width={width} height={height} preserveAspectRatio="xMidYMid slice" style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        <defs>
          <pattern id={fibreId} patternUnits="userSpaceOnUse" width="1024" height="1024"><image href={staticFile("textures/cutpaper-fibre.png")} width="1024" height="1024" /></pattern>
          {levels.map((l) => {
            const z = l / 10;
            return (
              <filter key={l} id={fibreId + "-sh" + l} x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
                <feDropShadow dx={(2 + 6 * z).toFixed(1)} dy={(3 + 11 * z).toFixed(1)} stdDeviation={(1.5 + 4.5 * z).toFixed(1)} floodColor="rgb(14,26,36)" floodOpacity={(0.26 + 0.18 * z).toFixed(2)} />
              </filter>
            );
          })}
        </defs>
        {pieces.map((p, i) => {
          const settle = fall(frame, fps, 2 + Math.round(p.z * 8), 12);
          const lift = (1 - settle) * (30 + 110 * p.z);
          const par = (p.z - 0.4) * 36 * progress;
          const tilt = (rng(seed * 31 + i * 7 + Math.floor(t * 2.5))() - 0.5) * 0.16 * p.z;
          const x = (p.dx ?? 0) * Math.sin(t * 0.5 + i) - par;
          const y = (p.dy ?? 0) * Math.sin(t * 0.4 + i) + lift - par * 0.3;
          const fr = p.evenodd ? "evenodd" : "nonzero";
          return (
            <g key={i} transform={"translate(" + x.toFixed(1) + " " + y.toFixed(1) + ") rotate(" + tilt.toFixed(2) + " " + BW / 2 + " " + BH / 2 + ")"}>
              <g filter={"url(#" + fibreId + "-sh" + Math.round(p.z * 10) + ")"}>
                {p.rim !== false && <path d={p.d} fill={p.c} fillRule={fr} stroke="rgba(244,236,220,.7)" strokeWidth={5} strokeLinejoin="round" />}
                <path d={p.d} fill={p.c} fillRule={fr} />
              </g>
              <path d={p.d} fill={"url(#" + fibreId + ")"} fillRule={fr} style={{ mixBlendMode: "overlay" }} opacity={0.7} />
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};
