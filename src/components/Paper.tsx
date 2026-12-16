import React from "react";
import { AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { rng, stepFrame } from "../lib/motion";
import { CP_BG } from "../cutpaper/CutPaper";

/** Full-frame dusty blue construction-paper background (cut-paper collage). */
export const Paper: React.FC<{ tone?: "cream" | "ink" | "red" | "blue" | "yellow" }> = () => (
  <AbsoluteFill style={{ backgroundColor: "#556f86", backgroundImage: CP_BG, backgroundSize: "cover" }} />
);

/** Film grain that "boils" at 12 fps (jumps to a random offset) so it reads as stop-motion. Kept light: fibre is already in the sheets. */
export const Grain: React.FC<{ opacity?: number }> = ({ opacity: op = 0.32 }) => {
  const opacity = op * 0.12;
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const step = stepFrame(frame, fps, 12);
  const r = rng(step + 11);
  return (
    <AbsoluteFill
      style={{
        backgroundImage: `url(\${staticFile("textures/grain.png")})`,
        backgroundSize: "512px 512px",
        backgroundPosition: `\${Math.floor(r() * 512)}px \${Math.floor(r() * 512)}px`,
        mixBlendMode: "overlay",
        opacity,
        pointerEvents: "none",
      }}
    />
  );
};

/** Halftone dot pattern, optional mask via clipPath on the wrapper. */
export const Halftone: React.FC<{ opacity?: number; style?: React.CSSProperties }> = ({ opacity = 0.5, style }) => (
  <div style={{ position: "absolute", inset: 0, backgroundImage: `url(\${staticFile("textures/halftone.png")})`, opacity, ...style }} />
);
