import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { fall, stepFrame } from "../lib/motion";
import { C, fonts } from "../lib/theme";
import { CutCard } from "./CutCard";
import { CP, CP_FIBRE } from "../cutpaper/CutPaper";

export type Bar = { label: string; value: number; color?: string; highlight?: boolean };

/** Clean bar chart built from paper strips. Bars grow in steps (stop-motion), one after another. */
export const BarChart: React.FC<{ title: string; bars: Bar[]; max: number; unit?: string; start?: number; every?: number; height?: number; width?: number; note?: string; starts?: number[] }> = ({
  title, bars, max, unit = "", start = 4, every = 22, height = 640, width = 900, note, starts,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sf = stepFrame(frame, fps, 15);
  const tIn = fall(frame, fps, 0);
  const barW = Math.min(230, (width - 120) / bars.length - 30);
  return (
    <div style={{ width, transform: `translateY(${(1 - tIn) * -900}px)` }}>
      <CutCard seed={5} bg={C.white} rotate={-1.2} padding={44} width={width}>
        <div style={{ fontFamily: fonts.display, fontSize: 56, color: C.ink, marginBottom: 20 }}>{title}</div>
        <div style={{ position: "relative", height, display: "flex", alignItems: "flex-end", justifyContent: "space-around", borderBottom: `8px solid ${C.ink}` }}>
          {[0.25, 0.5, 0.75, 1].map((g) => (
            <div key={g} style={{ position: "absolute", left: 0, right: 0, bottom: `${g * 100 * 0.9}%`, borderTop: `3px dashed rgba(0,0,0,.18)` }} />
          ))}
          {bars.map((b, i) => {
            const bs = starts?.[i] ?? start + i * every;
            const p = interpolate(sf, [bs, bs + 16], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            const h = (b.value / max) * height * 0.9 * p;
            const shown = (b.value * p).toFixed(b.value % 1 ? 1 : 0);
            return (
              <div key={b.label} style={{ width: barW, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%", position: "relative" }}>
                <div style={{ fontFamily: fonts.display, fontSize: 60, color: C.ink, marginBottom: 8, opacity: p > 0.05 ? 1 : 0 }}>{shown}</div>
                <div style={{ width: "100%", height: h, background: b.color ?? (b.highlight ? CP.coral : CP.ink), clipPath: "polygon(0 2%,100% 0,98% 100%,2% 100%)", boxShadow: "none" }} />
                {b.highlight && p > 0.9 && (
                  <svg width={barW + 80} height={h + 150} style={{ position: "absolute", bottom: -20, left: -40, overflow: "visible" }}>
                    <ellipse cx={(barW + 80) / 2} cy={(h + 150) / 2} rx={(barW + 60) / 2} ry={(h + 110) / 2} fill="none" stroke={CP.mustard} strokeWidth={9} strokeDasharray="2200" strokeDashoffset={interpolate(sf, [bs + 16, bs + 30], [2200, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} transform={`rotate(-4 ${(barW + 80) / 2} ${(h + 150) / 2})`} />
                  </svg>
                )}
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", justifyContent: "space-around", marginTop: 16 }}>
          {bars.map((b) => (
            <div key={b.label} style={{ width: barW, textAlign: "center", fontFamily: fonts.condensed, fontWeight: 700, fontSize: 38, color: C.ink }}>{b.label}</div>
          ))}
        </div>
        {note && <div style={{ fontFamily: fonts.typewriter, fontSize: 28, color: "#555", marginTop: 16, textAlign: "right" }}>{note}{unit ? ` · ${unit}` : ""}</div>}
      </CutCard>
    </div>
  );
};
