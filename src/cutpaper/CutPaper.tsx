import React from "react";
import { AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { rng, stepFrame } from "../lib/motion";

/**
 * The papercutdrop look: digital cut-paper collage.
 * Matte construction paper, fine fibre grain, slightly irregular scissor-cut edges with a thin lighter rim,
 * soft drop shadows between stacked layers, muted retro palette. Layout, type and captions stay as in the original pipeline.
 */
export const CP = {
  blue: "#556f86",
  blueLight: "#7892a3",
  cream: "#e7d6bc",
  creamLight: "#f1e6d2",
  sage: "#8f977e",
  khaki: "#a3926a",
  teal: "#44646b",
  tealMid: "#5b7a7c",
  coral: "#c9573c",
  ink: "#1d2a33",
};
export const CP_FIBRE = "url(" + staticFile("textures/cutpaper-fibre.png") + ")";
export const CP_BG = "url(" + staticFile("textures/cutpaper-blue.png") + ")";

/** Thin lighter cut rim plus a soft shadow cast down-right onto the sheet below. */
export const CP_SHADOW = "drop-shadow(1.5px 0 0 rgba(243,234,216,.55)) drop-shadow(-1.5px 0 0 rgba(243,234,216,.55)) drop-shadow(0 1.5px 0 rgba(243,234,216,.55)) drop-shadow(0 -1.5px 0 rgba(243,234,216,.55)) drop-shadow(7px 13px 11px rgba(14,26,36,.42))";
export const CP_SHADOW_SMALL = "drop-shadow(1px 0 0 rgba(243,234,216,.6)) drop-shadow(-1px 0 0 rgba(243,234,216,.6)) drop-shadow(0 1px 0 rgba(243,234,216,.6)) drop-shadow(0 -1px 0 rgba(243,234,216,.6)) drop-shadow(4px 8px 7px rgba(14,26,36,.4))";

/** Fine fibre grain laid over a coloured paper face. */
export const CpFibre: React.FC<{ opacity?: number; size?: number }> = ({ opacity = 0.55, size = 1024 }) => (
  <div style={{ position: "absolute", inset: 0, backgroundImage: CP_FIBRE, backgroundSize: size + "px", mixBlendMode: "overlay", opacity, pointerEvents: "none" }} />
);

/** Scissor-cut rectangle: mostly straight edges with small bends and slightly nudged corners. Percent polygon. */
export const cpRect = (seed: number, amp = 0.9) => {
  const r = rng(seed * 71 + 5);
  const pts: string[] = [];
  const sides: [number, number, number, number][] = [[0, 0, 100, 0], [100, 0, 100, 100], [100, 100, 0, 100], [0, 100, 0, 0]];
  const n = 4;
  for (const [x0, y0, x1, y1] of sides) {
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const j = (r() - 0.5) * 2 * amp * (i === 0 ? 1 : 0.7);
      const horiz = y0 === y1;
      const x = x0 + (x1 - x0) * t + (horiz ? 0 : (x0 < 50 ? Math.abs(j) : -Math.abs(j)) * 0.6);
      const y = y0 + (y1 - y0) * t + (horiz ? (y0 < 50 ? Math.abs(j) : -Math.abs(j)) * 0.6 : 0);
      pts.push(x.toFixed(2) + "% " + y.toFixed(2) + "%");
    }
  }
  return "polygon(" + pts.join(",") + ")";
};

type Tone = "cream" | "ink" | "red" | "blue" | "yellow";
type Pt = [number, number];
const poly = (pts: Pt[]) => pts.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");

/** Puffy cloud outline: a row of round lobes on top, flat cut bottom, with tiny scissor wobble. */
const cloud = (seed: number, cx: number, cy: number, w: number): Pt[] => {
  const r = rng(seed);
  const h = w * 0.42;
  const pts: Pt[] = [];
  const lobes = 4;
  const left = cx - w / 2, right = cx + w / 2, bottom = cy + h * 0.45;
  // bottom edge, right to left, slightly bowed
  for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push([right - w * t, bottom + (r() - 0.5) * 4]); }
  // left side up
  pts.push([left - w * 0.01, cy + h * 0.05]);
  // lobes left to right
  const lw = w / lobes;
  for (let l = 0; l < lobes; l++) {
    const lx = left + lw * (l + 0.5);
    const rad = lw * (l === 1 || l === 2 ? 0.72 : 0.55) * (0.92 + r() * 0.16);
    const ly = cy - (l === 1 || l === 2 ? h * 0.28 : h * 0.02);
    const a0 = Math.PI * (l === 0 ? 1.0 : 1.2), a1 = Math.PI * (l === lobes - 1 ? 2.0 : 1.8);
    for (let s = 0; s <= 9; s++) {
      const a = a0 + (a1 - a0) * (s / 9);
      pts.push([lx + Math.cos(a) * rad * 1.05, ly + Math.sin(a) * rad]);
    }
  }
  pts.push([right + w * 0.01, cy + h * 0.05]);
  return pts;
};

/** Crescent moon: outer arc minus inner arc. */
const crescent = (cx: number, cy: number, R: number): Pt[] => {
  const pts: Pt[] = [];
  for (let i = 0; i <= 40; i++) { const a = Math.PI * 0.42 + (Math.PI * 1.16) * (i / 40); pts.push([cx + Math.cos(a) * R, cy + Math.sin(a) * R]); }
  const ix = cx + R * 0.42;
  for (let i = 40; i >= 0; i--) { const a = Math.PI * 0.5 + Math.PI * (i / 40); pts.push([ix + Math.cos(a) * R * 0.8, cy + R * 0.08 + Math.sin(a) * R * 0.8]); }
  return pts;
};
const star = (cx: number, cy: number, R: number, rot = -Math.PI / 2): Pt[] =>
  Array.from({ length: 10 }, (_, i) => { const a = rot + (i * Math.PI) / 5; const k = i % 2 ? R * 0.45 : R; return [cx + Math.cos(a) * k, cy + Math.sin(a) * k] as Pt; });

/** Rolling hill ridge across the frame, closed at the bottom. Gentle handmade waves with small cut irregularities. */
const ridge = (seed: number, base: number, amp: number, W: number, H: number, slope = 0): Pt[] => {
  const r = rng(seed);
  const pts: Pt[] = [];
  const ph = r() * 6;
  for (let x = -80; x <= W + 120; x += 70) pts.push([x, base + slope * (x / W) + amp * Math.sin(x / 260 + ph) + (r() - 0.5) * 9]);
  return pts.concat([[W + 120, H + 80], [-80, H + 80]]);
};

type Shape = { pts: Pt[]; c: string; dx: number; dy: number };

/** Stacked cut-paper collage behind the scene: moon, stars and clouds in the upper part, layered hills at the bottom. */
export const CutPaperLayers: React.FC<{ seed: number; tone: Tone }> = ({ seed }) => {
  const frame = useCurrentFrame();
  const { fps, width: W, height: H } = useVideoConfig();
  const t = stepFrame(frame, fps, 12) / fps;
  const shapes = React.useMemo<Shape[]>(() => {
    const r = rng(seed * 101 + 3);
    return [
      { pts: crescent(150 + r() * 30, 150 + r() * 20, 150), c: CP.cream, dx: 4, dy: 3 },
      { pts: star(330, 90, 30), c: CP.coral, dx: 3, dy: -2 },
      { pts: star(880, 130, 24, -1.2), c: CP.sage, dx: -3, dy: 2 },
      { pts: star(980, 330, 20), c: CP.cream, dx: 2, dy: 3 },
      { pts: star(70, 470, 22, -1.4), c: CP.blueLight, dx: -2, dy: -3 },
      { pts: cloud(seed * 7 + 1, 880 + r() * 40, 250 + r() * 30, 420), c: CP.cream, dx: -6, dy: 3 },
      { pts: cloud(seed * 7 + 2, 120 + r() * 40, 640 + r() * 40, 380), c: CP.sage, dx: 5, dy: -3 },
      { pts: cloud(seed * 7 + 3, 960 + r() * 30, 1230 + r() * 30, 360), c: CP.sage, dx: -5, dy: 2 },
      { pts: ridge(seed * 11 + 3, 1500 + r() * 30, 50, W, H, -120), c: CP.sage, dx: 4, dy: 0 },
      { pts: ridge(seed * 11 + 4, 1560 + r() * 30, 44, W, H, 140), c: CP.tealMid, dx: -3, dy: 0 },
      { pts: ridge(seed * 11 + 5, 1680 + r() * 20, 40, W, H, -60), c: CP.khaki, dx: 3, dy: 0 },
      { pts: ridge(seed * 11 + 6, 1790 + r() * 20, 30, W, H, 40), c: CP.coral, dx: -2, dy: 0 },
    ];
  }, [seed, W, H]);
  return (
    <AbsoluteFill style={{ overflow: "hidden", pointerEvents: "none" }}>
      <svg width={0} height={0} style={{ position: "absolute" }}>
        <defs>
          <pattern id="cpfibre" patternUnits="userSpaceOnUse" width="1024" height="1024"><image href={staticFile("textures/cutpaper-fibre.png")} width="1024" height="1024" /></pattern>
        </defs>
      </svg>
      {shapes.map((s, i) => (
        <svg key={i} width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", filter: "drop-shadow(6px 12px 10px rgba(14,26,36,.42))", transform: "translate(" + (s.dx * Math.sin(t * 0.5 + i)).toFixed(1) + "px," + (s.dy * Math.sin(t * 0.4 + i)).toFixed(1) + "px)" }}>
          {/* lighter rim: the same cut shape, slightly grown, in a lighter paper tone */}
          <polygon points={poly(s.pts)} fill={s.c} stroke="rgba(244,236,220,.7)" strokeWidth={6} strokeLinejoin="round" />
          <polygon points={poly(s.pts)} fill={s.c} />
          <polygon points={poly(s.pts)} fill="url(#cpfibre)" style={{ mixBlendMode: "overlay" }} opacity={0.7} />
        </svg>
      ))}
    </AbsoluteFill>
  );
};

/**
 * Hook title letters are dark ink; on the dusty blue sheet they need a light paper backing.
 * A cream cut-paper strip is laid behind each title line (behind the hook title).
 */
export const CpTitleBacking: React.FC<{ seed: number }> = ({ seed }) => (
  <div aria-hidden style={{ position: "absolute", left: "-4%", right: "-4%", top: "-6%", bottom: "-8%", zIndex: -1, filter: CP_SHADOW }}>
    <div style={{ position: "absolute", inset: 0, background: CP.cream, clipPath: cpRect(seed, 1.1), overflow: "hidden" }}><CpFibre opacity={0.6} /></div>
  </div>
);
