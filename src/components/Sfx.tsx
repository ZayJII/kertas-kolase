import React from "react";
import { Sequence, staticFile } from "remotion";
import { Audio } from "@remotion/media";

/** One-shot sound effect at a scene-local frame. Names: public/sfx/*.wav (slap, pop, thud, rip, type, tick, marker, whoosh). */
export const Sfx: React.FC<{ name: string; at: number; volume?: number }> = ({ name, at, volume = 0.4 }) => (
  <Sequence from={Math.max(0, Math.round(at))} layout="none">
    <Audio src={staticFile(`sfx/${name}.wav`)} volume={volume} />
  </Sequence>
);
