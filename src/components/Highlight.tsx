import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { stepFrame } from "../lib/motion";
import { C } from "../lib/theme";

/** Mustard marker swipe (cut as a paper strip) behind inline text. `start` = scene frame when the swipe begins. */
export const Highlight: React.FC<{ start: number; dur?: number; color?: string; children: React.ReactNode; style?: React.CSSProperties }> = ({
  start, dur = 10, color = C.yellow, children, style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = interpolate(stepFrame(frame, fps, 15), [start, start + dur], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <span style={{ position: "relative", display: "inline-block", isolation: "isolate", ...style }}>
      <span
        style={{
          position: "absolute", left: "-3%", right: "-3%", top: "12%", bottom: "-2%", background: color === C.yellow ? "#e2c25e" : color, zIndex: -1,
          transformOrigin: "left center", transform: `scaleX(\${t}) skewX(-4deg) rotate(-0.8deg)`, mixBlendMode: "normal",
          borderRadius: 0, clipPath: "polygon(0 6%,100% 0,98% 94%,2% 100%)",
        }}
      />
      {children}
    </span>
  );
};
