import type { ReelProps } from "./types";
import { sceneFrames } from "./motion";

export const buildTimeline = (reel: ReelProps) => {
  let at = 0;
  const scenes = reel.scenes.map((s) => {
    const dur = sceneFrames(s.timing.voEnd, reel.format.fps);
    const out = { ...s, from: at, dur };
    at += dur;
    return out;
  });
  return { scenes, total: at };
};
