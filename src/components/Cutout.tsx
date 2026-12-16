import React from "react";
import { Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { fall, rng, stepFrame, wobble } from "../lib/motion";
import { Sfx } from "./Sfx";
import { CP_SHADOW } from "../cutpaper/CutPaper";

/** Scripts name stickers as cutouts/<name>.png (the keyed source). Reels always show the cut-paper version of that file. */
export const stickerFile = (src: string) => (src.startsWith("cutouts/") ? "cutouts-cutpaper-art/" + src.slice("cutouts/".length) : src);

/**
 * A flat cut-paper sticker that drops in with stop-motion bounce, wobbles and drifts by depth
 * (depth > 1 = foreground, drifts faster; < 1 = background).
 * Source art lives in public/cutouts/ (drawings from scripts/make-cutouts.py, photos from scripts/cutout-photo.py);
 * the cut-paper version in public/cutouts-cutpaper-art/ comes from scripts/make-cutpaper-stickers.py. Licence records: assets/cutouts.json.
 */
export const Cutout: React.FC<{
  src: string; x: number; y: number; w: number; rot?: number; at?: number; depth?: number; seed?: number; sound?: boolean; blur?: number; flip?: boolean;
}> = ({ src, x, y, w, rot = 0, at = 0, depth = 1, seed = 1, sound = true, blur = 0, flip }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = fall(frame, fps, at);
  const wob = wobble(frame, fps, seed, 0.9, 2.5, 8);
  const drift = (stepFrame(frame, fps, 12) / fps) * 10 * (depth - 1);
  const r = rng(seed);
  const dx = (r() - 0.5) * 20 * depth;
  return (
    <>
      <div style={{ position: "absolute", left: x + dx + drift, top: y + wob.y + drift * 0.5, width: w, transform: `translateY(${(1 - t) * -1700}px) rotate(${rot + wob.rotate + (1 - t) * 14}deg) scaleX(${flip ? -1 : 1})`, opacity: t > 0.01 ? 1 : 0, filter: `${CP_SHADOW}${blur ? ` blur(${blur}px)` : ""}` }}>
        <Img src={staticFile(stickerFile(src))} style={{ width: "100%", display: "block" }} />
      </div>
      {sound && <Sfx name="slap" at={at + 2} volume={0.35} />}
    </>
  );
};
