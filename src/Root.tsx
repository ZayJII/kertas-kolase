import React from "react";
import { Composition, Series, staticFile, interpolate } from "remotion";
import { Audio } from "@remotion/media";
import type { ReelProps } from "./lib/types";
import { buildTimeline } from "./lib/timeline";
import { pickBackdrops } from "./lib/backdrop";
import { Scene } from "./scenes";
import defaultReel from "../content/ok2/reel.json";
import { BackdropTour, TOUR_EACH } from "./Tour";
import { BACKDROPS } from "./lib/backdrop";

/** kertas-kolase has one look: the digital cut-paper collage. The backdrop behind each scene adapts to the scene (docs/BACKDROPS.md). */
export const Reel: React.FC<ReelProps & { music?: string; musicVolume?: number }> = (reel) => {
  const tl = buildTimeline(reel);
  const vol = reel.musicVolume ?? 0.16;
  const picks = pickBackdrops(reel);
  return (
    <>
      <Series>
        {tl.scenes.map((s, i) => (
          <Series.Sequence key={s.id} durationInFrames={s.dur}>
            <Scene def={s} timing={s.timing} dur={s.dur} index={i} backdrop={picks[i].backdrop} prevBackdrop={picks[i - 1]?.backdrop} />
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
  <>
  <Composition id="BackdropTour" component={BackdropTour} width={1080} height={1920} fps={30} durationInFrames={TOUR_EACH * BACKDROPS.length} />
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
  </>
);
