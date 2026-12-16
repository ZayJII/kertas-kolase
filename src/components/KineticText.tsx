import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { fall, hashStr, rng } from "../lib/motion";
import { C, fonts } from "../lib/theme";
import { CP, CP_SHADOW_SMALL, cpRect, CpFibre } from "../cutpaper/CutPaper";

/** Words drop in one at a time as scissor-cut construction-paper chips (stop-motion, not smooth). */
export const KineticText: React.FC<{
  words: string[]; start?: number; every?: number; size?: number; accent?: string[]; align?: "center" | "flex-start";
  style?: React.CSSProperties; chips?: string[];
}> = ({ words, start = 0, every = 5, size = 150, accent = [], align = "center", style, chips = [C.white, C.ink, C.yellow] }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: size * 0.1, justifyContent: align, ...style }}>
      {words.map((w, i) => {
        const r = rng(hashStr(w) + i * 13);
        const t = fall(frame, fps, start + i * every);
        const isAccent = accent.includes(w);
        const bg = isAccent ? C.red : chips[Math.floor(r() * chips.length)];
        const color = isAccent ? C.white : bg === C.ink ? C.white : C.ink;
        return (
          <div key={i} style={{ transform: `translateY(\${(1 - t) * -900}px) rotate(\${(r() - 0.5) * 7}deg) scale(\${0.9 + 0.1 * t})`, opacity: t > 0.01 ? 1 : 0, position: "relative", filter: CP_SHADOW_SMALL }}>
            <div style={{ fontFamily: fonts.display, fontSize: size, lineHeight: 1, padding: `\${size * 0.06}px \${size * 0.14}px`, background: isAccent ? CP.coral : bg === C.ink ? CP.ink : bg === C.yellow ? "#dcbd62" : CP.cream, color, clipPath: cpRect(i * 7 + w.length, 1.4), textTransform: "uppercase", position: "relative", overflow: "hidden" }}>
              <CpFibre opacity={0.6} size={700} />
              <span style={{ position: "relative" }}>{w}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
};
