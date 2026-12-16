import { spring } from "remotion";

/** Stop-motion: hold each pose for (fps / stepFps) frames. */
export const stepFrame = (frame: number, fps = 30, stepFps = 10) => {
  const hold = Math.max(1, Math.round(fps / stepFps));
  return Math.floor(frame / hold) * hold;
};

/** Small seeded PRNG (mulberry32) so jitter is deterministic across renders. */
export const rng = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
export const hashStr = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Per-step wobble: tiny rotation + offset, changes only when the stop-motion step changes. */
export const wobble = (frame: number, fps: number, seed: number, rot = 0.8, move = 2, stepFps = 8) => {
  const r = rng(seed * 997 + Math.floor(stepFrame(frame, fps, stepFps) / Math.max(1, Math.round(fps / stepFps))));
  return { rotate: (r() - 0.5) * 2 * rot, x: (r() - 0.5) * 2 * move, y: (r() - 0.5) * 2 * move };
};

/** Things "fall in" from above with a bouncy, stop-motion-quantised spring. 0 -> 1 */
export const fall = (frame: number, fps: number, delay: number, stepFps = 15) =>
  spring({ frame: stepFrame(Math.max(0, frame - delay), fps, stepFps), fps, config: { damping: 11, stiffness: 140, mass: 0.7 } });

/** Frame (relative to the scene) when a spoken word matching `match` starts. */
export const cueFrame = (words: { w: string; start: number }[], match: string | undefined, fps: number, fallbackSec = 0.5, lead = 0.2) => {
  if (!match) return Math.round((fallbackSec + lead) * fps);
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const m = norm(match);
  const hit = words.find((x) => norm(x.w).includes(m));
  return Math.round(((hit ? hit.start : fallbackSec) + lead) * fps);
};

/** Torn paper edge as a CSS clip-path polygon (percent coords, seeded). */
export const tornClip = (seed: number, steps = 26, amp = 1.1) => {
  const r = rng(seed);
  const pts: string[] = [];
  const j = () => (r() - 0.5) * 2 * amp;
  for (let i = 0; i <= steps; i++) pts.push(`${(i / steps) * 100 + j() * 0.3}% ${Math.max(0, j() + amp)}%`);
  for (let i = 1; i <= steps; i++) pts.push(`${100 - j() - amp}% ${(i / steps) * 100}%`);
  for (let i = steps - 1; i >= 0; i--) pts.push(`${(i / steps) * 100 + j() * 0.3}% ${100 - Math.max(0, j() + amp)}%`);
  for (let i = steps - 1; i >= 1; i--) pts.push(`${Math.max(0, j() + amp)}% ${(i / steps) * 100}%`);
  return `polygon(${pts.join(",")})`;
};

export const SCENE_LEAD = 0.2;
export const SCENE_TAIL = 0.25;
export const MIN_SCENE = 1.8;
export const sceneFrames = (voEnd: number, fps: number) => Math.ceil(Math.max(MIN_SCENE, SCENE_LEAD + voEnd + SCENE_TAIL) * fps);
