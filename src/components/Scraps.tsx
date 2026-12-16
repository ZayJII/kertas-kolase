import React from "react";
import { CutPaperLayers } from "../cutpaper/CutPaper";

type Tone = "cream" | "ink" | "red" | "blue" | "yellow";

/** Parallax depth layers: back = stacked cut-paper moon, stars, clouds and hills. Front scraps are not used; the collage layers already give the depth. */
export const Scraps: React.FC<{ seed: number; tone: Tone; layer: "back" | "front" }> = ({ seed, tone, layer }) =>
  layer === "back" ? <CutPaperLayers seed={seed} tone={tone} /> : null;

/** Soft vignette to focus the eye and sit everything in the same light. */
export const Vignette: React.FC<{ strength?: number }> = ({ strength: s0 = 0.38 }) => {
  const strength = Math.min(s0, 0.12);
  return <div style={{ position: "absolute", inset: 0, pointerEvents: "none", background: `radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 45%, rgba(0,0,0,\${strength}) 100%)`, mixBlendMode: "multiply" }} />;
};
