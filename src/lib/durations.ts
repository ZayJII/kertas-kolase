/**
 * Timeline rules, shared by Remotion (src/lib/timeline.ts), npm run check and render.mjs, so the numbers in docs and code
 * cannot drift. No imports: plain Node loads this file directly.
 *
 * A scene lasts SCENE_LEAD + narration length + SCENE_TAIL seconds (at least MIN_SCENE), rounded up to whole frames.
 * The narration length (voEnd) already holds the pauses inside the voice. Sheet wipes and sound effects play inside a
 * scene and add no time. A finished reel runs REEL_MIN to REEL_MAX seconds (rule of 16 Dec 2026, docs/SCRIPT.md).
 */
export const SCENE_LEAD = 0.2;
export const SCENE_TAIL = 0.25;
export const MIN_SCENE = 1.8;
export const REEL_MIN = 55;
export const REEL_MAX = 70;

export const sceneFrames = (voEnd: number, fps: number) => Math.ceil(Math.max(MIN_SCENE, SCENE_LEAD + voEnd + SCENE_TAIL) * fps);

/** Total reel length in seconds from per-scene narration lengths. */
export const reelSeconds = (voEnds: number[], fps: number) => voEnds.reduce((t, v) => t + sceneFrames(v, fps), 0) / fps;
