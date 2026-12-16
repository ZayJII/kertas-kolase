import React from "react";
import { AbsoluteFill, Sequence, useCurrentFrame, useVideoConfig } from "remotion";
import { BACKDROPS } from "./lib/backdrop";
import { Backdrop, BASE } from "./cutpaper/Backdrops";
import { SheetWipe } from "./components/SheetWipe";
import { CutCard } from "./components/CutCard";
import { Grain, Vignette } from "./components/Paper";
import { fall, stepFrame } from "./lib/motion";
import { fonts, C } from "./lib/theme";

export const TOUR_EACH = 54;

const Card: React.FC<{ label: string }> = ({ label }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = fall(frame, fps, 8);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ transform: "translateY(" + (1 - t) * -1400 + "px)" }}>
        <CutCard seed={label.length * 7} rotate={-2} padding={40}>
          <div style={{ fontFamily: fonts.display, fontSize: 120, color: C.ink, textTransform: "uppercase", lineHeight: 1 }}>{label}</div>
        </CutCard>
      </div>
    </AbsoluteFill>
  );
};

/** Dev preview: every backdrop in turn with its paper motion and the sheet wipe between them. Not part of a reel. */
export const BackdropTour: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill>
      {BACKDROPS.map((b, i) => {
        const local = frame - i * TOUR_EACH;
        const k = Math.max(0, Math.min(1, stepFrame(local, fps, 15) / TOUR_EACH));
        return (
          <Sequence key={b} from={i * TOUR_EACH} durationInFrames={TOUR_EACH}>
            <AbsoluteFill style={{ transform: "scale(" + (1 + 0.05 * k) + ")" }}>
              <Backdrop name={b} seed={i + 1} progress={k} />
              <Card label={b} />
            </AbsoluteFill>
            <Vignette />
            <Grain />
            {i > 0 && <SheetWipe back={BASE[BACKDROPS[i - 1]]} seed={i} />}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
