export type Word = { w: string; start: number; end: number };
export type SceneType = "hook" | "map" | "world" | "clipping" | "list" | "chart" | "text" | "cutout";
export type SceneDef = { id: string; type: SceneType; vo: string; props: Record<string, any> };
export type SceneTiming = { audio: string | null; voEnd: number; words: Word[] };
export type ReelProps = {
  slug: string;
  title: string;
  topic?: string;
  /** optional: one backdrop for every scene without props.backdrop (docs/BACKDROPS.md) */
  backdrop?: string;
  format: { width: number; height: number; fps: number };
  scenes: (SceneDef & { timing: SceneTiming })[];
};
