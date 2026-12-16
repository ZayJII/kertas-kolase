import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { fall, hashStr, rng } from "../lib/motion";
import { fonts } from "../lib/theme";
import { CP, CP_SHADOW_SMALL, cpRect, CpFibre } from "../cutpaper/CutPaper";

/**
 * Each line is clipped to its own band (a little room above for tilted corners, more below for the spring bounce and shadow),
 * and words drop in from just above that band, so lines never pass over each other.
 * A word is hidden until it has fully entered its band, so it slides down whole inside its own line instead of showing a sliced edge.
 * Words drop in one at a time as scissor-cut construction-paper chips (stop-motion, not smooth). */
/** A word only shows once it has (nearly) landed, about 6 frames into its fall, so it starts LAND frames early and shows on its cue, not 0.2 s after it. */
const LAND = 4;

export const KineticText: React.FC<{
  words: string[]; start?: number; every?: number; size?: number; accent?: string[]; align?: "center" | "flex-start";
  style?: React.CSSProperties;
}> = ({ words, start = 0, every = 5, size = 150, accent = [], align = "center", style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  // Each line is only visible inside its own band: words drop from just above the band, so a later line
  // never crosses the line before it or anything above (the travel used to start 900 px up, off the frame top).
  const drop = size * 1.3;
  // Room above the chips inside the band (tilted corners, outline). A word stays hidden until its top edge has
  // entered the band, so it never shows up as a sliced strip and never appears outside its own line.
  const topRoom = size * 0.08;
  const band = { margin: `${-size * 0.08}px ${-size * 0.1}px ${-size * 0.4}px`, padding: `${size * 0.08}px ${size * 0.1}px ${size * 0.4}px`, clipPath: "inset(0)" };
  return (
    <div style={band}>
    <div style={{ display: "flex", flexWrap: "wrap", gap: size * 0.1, justifyContent: align, ...style }}>
      {words.map((w, i) => {
        const r = rng(hashStr(w) + i * 13);
        const t = fall(frame, fps, start - LAND + i * every);
        const isAccent = accent.includes(w);
        // Poster condensed: slate teal chips with cream letters, accent words on coral.
        const bg = isAccent ? CP.coral : CP.teal;
        const color = CP.creamLight;
        return (
          <div key={i} style={{ transform: `translateY(${(1 - t) * -drop}px) rotate(${(r() - 0.5) * 7}deg) scale(${0.9 + 0.1 * t})`, opacity: t > 0.01 && (1 - t) * drop <= topRoom ? 1 : 0, position: "relative", filter: CP_SHADOW_SMALL }}>
            <div style={{ fontFamily: fonts.display, fontSize: size, lineHeight: 1, padding: `${size * 0.06}px ${size * 0.14}px`, background: bg, color, clipPath: cpRect(i * 7 + w.length, 1.4), textTransform: "uppercase", position: "relative", overflow: "hidden" }}>
              <CpFibre opacity={0.6} size={700} />
              <span style={{ position: "relative" }}>{w}</span>
            </div>
          </div>
        );
      })}
    </div>
    </div>
  );
};
