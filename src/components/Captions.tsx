import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { Word } from "../lib/types";
import { SCENE_LEAD } from "../lib/motion";
import { C, fonts, SAFE } from "../lib/theme";

/** Chunk words into short caption groups (break on punctuation or 3 words / 22 chars). */
export const chunkWords = (words: Word[], maxWords = 3, maxChars = 22) => {
  const out: Word[][] = [];
  let cur: Word[] = [];
  for (const w of words) {
    const len = [...cur, w].map((x) => x.w).join(" ").length;
    if (cur.length && (cur.length >= maxWords || len > maxChars)) { out.push(cur); cur = []; }
    cur.push(w);
    if (/[.,!?]$/.test(w.w)) { out.push(cur); cur = []; }
  }
  if (cur.length) out.push(cur);
  return out;
};

/** VO-synced captions; active word sits on a yellow marker chip. Placed above the bottom UI safe zone. */
export const Captions: React.FC<{ words: Word[]; bottom?: number }> = ({ words, bottom = SAFE.bottom + 40 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps - SCENE_LEAD;
  const chunks = React.useMemo(() => chunkWords(words), [words]);
  let idx = chunks.findIndex((c, i) => t >= c[0].start - 0.05 && (i === chunks.length - 1 || t < chunks[i + 1][0].start - 0.05));
  if (t < chunks[0]?.[0].start - 0.05) idx = -1;
  if (idx < 0) return null;
  const chunk = chunks[idx];
  const pop = interpolate(t - chunk[0].start, [-0.05, 0.06, 0.16], [0.82, 1.08, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  if (t > chunk[chunk.length - 1].end + 0.6) return null;
  return (
    <div style={{ position: "absolute", left: SAFE.side, right: SAFE.side, bottom, display: "flex", justifyContent: "center", gap: 18, flexWrap: "wrap", transform: `scale(${pop})` }}>
      {chunk.map((w, i) => {
        const active = t >= w.start && t < w.end + 0.02 || (i === chunk.length - 1 && t >= w.start);
        return (
          <span
            key={i}
            style={{
              fontFamily: fonts.display, fontSize: 84, textTransform: "uppercase", lineHeight: 1.05, padding: "2px 16px",
              color: active ? C.ink : C.white, background: active ? C.yellow : "transparent", position: "relative", boxShadow: active ? "0 4px 0 rgba(72,52,28,.7), 0 9px 10px rgba(0,0,0,.3)" : undefined,
              WebkitTextStroke: active ? "0px" : `3px ${C.ink}`, paintOrder: "stroke fill",
              textShadow: active ? "none" : "5px 6px 0 rgba(0,0,0,.65)", transform: `rotate(${active ? -2 : 0}deg) scale(${active ? 1.06 : 1})`,
            }}
          >
            {w.w}
          </span>
        );
      })}
    </div>
  );
};
