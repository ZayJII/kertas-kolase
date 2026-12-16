import React from "react";
import { Composition, Series, staticFile, interpolate } from "remotion";
import { Audio } from "@remotion/media";
import type { ReelProps } from "./lib/types";
import { buildTimeline } from "./lib/timeline";
import { Scene } from "./scenes";
import defaultReel from "../content/ok2/reel.json";

/** papercutdrop has one look: the digital cut-paper collage. Old "style"/"variant" fields in reel.json are ignored. */
export const Reel: React.FC<ReelProps & { music?: string; musicVolume?: number }> = (reel) => {
  const tl = buildTimeline(reel);
  const vol = reel.musicVolume ?? 0.16;
  return (
    <>
      <Series>
        {tl.scenes.map((s, i) => (
          <Series.Sequence key={s.id} durationInFrames={s.dur}>
            <Scene def={s} timing={s.timing} dur={s.dur} index={i} prev={tl.scenes[i - 1]} />
          </Series.Sequence>
        ))}
      </Series>
      {reel.music !== "none" && (
        <Audio
          src={staticFile(reel.music ?? "music/bed.mp3")}
          loop
          volume={(f) => vol * interpolate(f, [0, 20, tl.total - 45, tl.total - 1], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}
        />
      )}
    </>
  );
};

export const Root: React.FC = () => (
  <Composition
    id="Reel"
    component={Reel}
    width={1080}
    height={1920}
    fps={30}
    durationInFrames={900}
    defaultProps={defaultReel as unknown as ReelProps}
    calculateMetadata={({ props }) => ({
      durationInFrames: buildTimeline(props).total,
      width: props.format.width,
      height: props.format.height,
      fps: props.format.fps,
    })}
  />
);
