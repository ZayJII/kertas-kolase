import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { fall, rng } from "../lib/motion";
import { C, fonts } from "../lib/theme";
import { CutCard } from "./CutCard";
import { Highlight } from "./Highlight";
import { Sfx } from "./Sfx";
import { CP } from "../cutpaper/CutPaper";

/**
 * Archival newspaper clipping: falls in, body text is typed out (typewriter + key sounds), one phrase gets a marker
 * highlight once it has been typed, and an optional red stamp slams down with a thud and a small shake.
 * Use real quotes verbatim or label the piece as a recreation. The note sits in the left part of the bottom line so the stamp,
 * which sits inside the lower right of the sheet, never covers it.
 */
export const Clipping: React.FC<{
  source: string; date: string; headline: string; body: string; highlight?: string; highlightAt: number; stamp?: string; stampAt?: number;
  start?: number; rotate?: number; width?: number; seed?: number; typeAt?: number; cps?: number; note?: string;
}> = ({ source, date, headline, body, highlight, highlightAt, stamp, stampAt = highlightAt + 12, start = 0, rotate = -3, width = 940, seed = 21, typeAt = 18, cps = 34, note }) => {
  const stampCol = CP.coral;
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = fall(frame, fps, start);
  const st = fall(frame, fps, stampAt, 20);
  const typed = Math.max(0, Math.floor(((frame - typeAt) / fps) * cps));
  const hi = highlight ? body.indexOf(highlight) : -1;
  const hiDoneFrame = hi >= 0 ? typeAt + ((hi + (highlight?.length ?? 0)) / cps) * fps : 0;
  const hlStart = Math.max(highlightAt, hiDoneFrame + 2);
  const shake = Math.max(0, 1 - (frame - stampAt) / 10) * (frame >= stampAt ? 1 : 0);
  const r = rng(Math.floor(frame / 2) + 3);
  const chars = (str: string, off: number) => [...str].map((c, i) => <span key={i + off} style={{ opacity: off + i < typed ? 1 : 0 }}>{c}</span>);
  const pre = hi >= 0 ? body.slice(0, hi) : body;
  const mid = hi >= 0 ? body.slice(hi, hi + highlight!.length) : "";
  const post = hi >= 0 ? body.slice(hi + highlight!.length) : "";
  const caret = typed < body.length + 6 && frame >= typeAt && Math.floor(frame / 8) % 2 === 0;
  return (
    <div style={{ position: "relative", width, transform: `translate(${(r() - 0.5) * 14 * shake}px, ${(1 - t) * -1300 + (r() - 0.5) * 14 * shake}px) rotate(${(1 - t) * 8}deg)` }}>
      <CutCard seed={seed} rotate={rotate} bg="#e8dcc0" padding={46} width={width} style={{ position: "relative" }}>
        <div style={{ position: "relative", fontFamily: fonts.typewriter, color: C.ink, fontSize: 36, display: "flex", justifyContent: "space-between", borderBottom: `4px double ${C.ink}`, paddingBottom: 10 }}>
          <span>{source}</span><span>{date}</span>
        </div>
        <div style={{ position: "relative", fontFamily: fonts.serif, fontWeight: 900, fontSize: 108, lineHeight: 1, margin: "30px 0 26px", color: C.ink, textTransform: "uppercase" }}>{headline}</div>
        <div style={{ position: "relative", fontFamily: fonts.typewriter, fontSize: 56, lineHeight: 1.36, color: C.ink }}>
          {chars(pre, 0)}
          {hi >= 0 && <Highlight start={hlStart} dur={9} style={{ fontWeight: 700 }}>{chars(mid, hi)}</Highlight>}
          {chars(post, hi >= 0 ? hi + mid.length : 0)}
          <span style={{ opacity: caret ? 1 : 0, color: CP.coral }}>▌</span>
        </div>
        {note && <div style={{ position: "relative", fontFamily: fonts.typewriter, fontSize: 28, lineHeight: 1.3, color: "#6b5f45", marginTop: 18, maxWidth: stamp ? "56%" : "100%" }}>{note}</div>}
      </CutCard>
      {stamp && (
        <div
          style={{
            position: "absolute", right: 84, bottom: 24, fontFamily: fonts.display, fontSize: 52, color: stampCol, border: `10px solid ${stampCol}`, padding: "6px 24px", borderRadius: 10,
            transform: `rotate(-9deg) scale(${1.9 - 0.9 * st})`, transformOrigin: "50% 100%", opacity: st > 0.02 ? 0.92 : 0, mixBlendMode: "multiply", textTransform: "uppercase",
          }}
        >
          {stamp}
        </div>
      )}
      <Sfx name="type" at={typeAt} volume={0.28} />
      {stamp && <Sfx name="thud" at={stampAt} volume={0.7} />}
      {highlight && <Sfx name="marker" at={hlStart} volume={0.45} />}
    </div>
  );
};
