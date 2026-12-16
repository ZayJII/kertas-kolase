import React from "react";
import { useCurrentFrame, useVideoConfig, interpolate, Easing } from "remotion";
import { rng, stepFrame } from "../lib/motion";
import { Sfx } from "./Sfx";
import { CP, CP_SHADOW, CP_FIBRE } from "../cutpaper/CutPaper";

export const WIPE_FRAMES = 11;

/**
 * Cut-paper sheet scene transition: two full-frame cut-paper sheets slide upward off the frame in a few stop-motion hops to reveal the next scene.
 */
export const SheetWipe: React.FC<{ back: string; seed: number }> = ({ back, seed }) => {
  const frame = useCurrentFrame();
  const { fps, height } = useVideoConfig();
  const f = stepFrame(frame, fps, 15);
  if (frame >= WIPE_FRAMES + 3) return null;
  // two cut-paper sheets slide off upward, the cream sheet a beat before a sheet in the previous backdrop colour: stacked layers, not one tear
  const cut = (s: number) => { const r = rng(s); const out: string[] = ["0% 0%", "100% 0%"]; for (let i = 8; i >= 0; i--) out.push(`${(i / 8) * 100}% ${100 - 3.5 - 4 * r()}%`); return `polygon(${out.join(",")})`; };
  const hop = (d: number) => -interpolate(f, [d, d + WIPE_FRAMES - 4], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.in(Easing.cubic) }) * (height + 260);
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: 0, width: "100%", height: height + 200, transform: `translateY(${hop(3)}px)`, filter: CP_SHADOW }}><div style={{ position: "absolute", inset: 0, background: back, clipPath: cut(seed * 13 + 5), backgroundImage: CP_FIBRE, backgroundBlendMode: "overlay" }} /></div>
      <div style={{ position: "absolute", left: 0, top: 0, width: "100%", height: height + 200, transform: `translateY(${hop(0)}px)`, filter: CP_SHADOW }}><div style={{ position: "absolute", inset: 0, background: CP.cream, clipPath: cut(seed * 17 + 9), backgroundImage: CP_FIBRE, backgroundBlendMode: "overlay" }} /></div>
      <Sfx name="rip" at={0} volume={0.5} />
    </>
  );
};
