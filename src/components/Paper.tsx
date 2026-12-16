import React from "react";
import { AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { rng, stepFrame } from "../lib/motion";

/** Film grain that "boils" at 12 fps (jumps to a random offset) so it reads as stop-motion. Kept very light: fibre is already in the sheets. */
export const Grain: React.FC<{ opacity?: number }> = ({ opacity = 0.04 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const r = rng(stepFrame(frame, fps, 12) + 11);
  return (
    <AbsoluteFill
      style={{
        backgroundImage: "url(" + staticFile("textures/grain.png") + ")",
        backgroundSize: "512px 512px",
        backgroundPosition: Math.floor(r() * 512) + "px " + Math.floor(r() * 512) + "px",
        mixBlendMode: "overlay",
        opacity,
        pointerEvents: "none",
      }}
    />
  );
};

/** Soft vignette so everything sits in the same light. */
export const Vignette: React.FC<{ strength?: number }> = ({ strength = 0.12 }) => (
  <div style={{ position: "absolute", inset: 0, pointerEvents: "none", background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 45%, rgba(0,0,0," + strength + ") 100%)", mixBlendMode: "multiply" }} />
);
