import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { wobble } from "../lib/motion";
import { C } from "../lib/theme";
import { CP, CP_SHADOW, cpRect, CpFibre } from "../cutpaper/CutPaper";

/**
 * A scissor-cut piece of construction paper: slightly irregular cut edge, thin lighter rim, soft drop shadow, fibre grain, stop-motion wobble.
 * The shadow lives on an outer wrapper because clip-path would cut a drop-shadow off.
 */
export const Torn: React.FC<{
  seed?: number; width?: number | string; height?: number | string; bg?: string; rotate?: number;
  wobbleAmt?: number; padding?: number; style?: React.CSSProperties; children?: React.ReactNode; texture?: boolean;
}> = ({ seed = 1, width, height, bg = C.white, rotate = 0, wobbleAmt = 0.6, padding = 28, style, children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const w = wobble(frame, fps, seed, wobbleAmt, 2);
  const face = bg === C.white ? CP.cream : bg;
  return (
    <div style={{ position: "relative", width, height, transform: `translate(\${w.x}px, \${w.y}px) rotate(\${rotate + w.rotate}deg)`, filter: CP_SHADOW, ...style }}>
      <div style={{ position: "relative", width: "100%", height: "100%", background: face, clipPath: cpRect(seed, 0.9), padding, boxSizing: "border-box", overflow: "hidden" }}>
        <CpFibre opacity={0.55} />
        <div style={{ position: "relative" }}>{children}</div>
      </div>
    </div>
  );
};
