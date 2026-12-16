import React from "react";
import { staticFile } from "remotion";
import { rng } from "../lib/motion";

/**
 * The kertas-kolase look: digital cut-paper collage.
 * Matte construction paper, fine fibre grain, slightly irregular scissor-cut edges with a thin lighter rim,
 * soft drop shadows between stacked layers, muted retro palette. Backdrops live in ./Backdrops.tsx.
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
  /** list winner card, map tag, chart circle */
  mustard: "#dcbd62",
  /** marker highlight swipe on clippings */
  marker: "#e2c25e",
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

/**
 * Hook title letters are dark ink; on the dusty blue sheet they need a light paper backing.
 * Poster condensed (chosen 16 Dec 2026): a slate teal cut-paper band runs behind each title line, full frame width,
 * with a thin coral strip along its lower edge. The title letters are cream.
 */
export const CpTitleBacking: React.FC<{ seed: number }> = ({ seed }) => (
  <div aria-hidden style={{ position: "absolute", left: -600, right: -600, top: "-4%", bottom: "-6%", zIndex: -1, filter: CP_SHADOW }}>
    <div style={{ position: "absolute", inset: 0, background: CP.teal, clipPath: cpRect(seed + 2, 1.1), overflow: "hidden" }}><CpFibre opacity={0.6} /></div>
    <div style={{ position: "absolute", left: 0, right: 0, bottom: "-9%", height: "7%", background: CP.coral, clipPath: cpRect(seed + 9, 1.2) }} />
  </div>
);
