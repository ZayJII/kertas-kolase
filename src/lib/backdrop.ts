/**
 * Adaptive cut-paper backdrops: which collage sits behind each scene.
 * Plain TypeScript with no imports, so both Remotion (src/) and node scripts (npm run check) use the same rules.
 * Rules are documented in docs/BACKDROPS.md.
 */
export const BACKDROPS = ["night", "city", "desk", "hills", "interior", "map"] as const;
export type BackdropName = (typeof BACKDROPS)[number];

/** Keywords per backdrop. A trailing * matches any word that starts with the stem ("writ*" matches "writers"); others match the word or its plural. */
export const KEYWORDS: Record<BackdropName, string[]> = {
  night: ["night*", "moon*", "star", "stars", "starry", "midnight", "dark", "darkness", "sleep*", "dream*", "ghost*", "haunt*", "space", "planet*", "astronaut*", "galax*", "owl", "owls", "nocturn*", "bedtime", "evening"],
  city: ["city", "cities", "town*", "street*", "building*", "skyscraper*", "boston", "york", "london", "paris", "tokyo", "chicago", "president*", "election*", "campaign*", "government*", "politic*", "office*", "business*", "bank*", "money", "shop*", "traffic", "subway", "crowd*", "capital", "kinderhook"],
  desk: ["newspaper*", "paper*", "word", "words", "letter*", "writ*", "wrote", "book*", "spell*", "misspell*", "joke*", "document*", "school*", "study", "math", "number*", "short*", "abbreviat*", "meaning*", "dictionar*", "headline*", "page*", "note*"],
  hills: ["nature", "tree*", "forest*", "farm*", "mountain*", "hill*", "river*", "lake*", "weather", "rain*", "sunny", "animal*", "plant*", "garden*", "flower*", "outdoor*", "field*", "countryside", "village*"],
  interior: ["home*", "house*", "room*", "kitchen*", "family", "families", "bed", "beds", "bedroom*", "chair*", "sofa*", "cook*", "dinner*", "phone*", "everyday", "habit*", "friend*"],
  map: ["world*", "country", "countries", "map", "maps", "travel*", "everywhere", "global*", "language*", "jakarta", "lagos", "abroad", "ocean*", "sea", "seas", "trip*", "border*", "continent*", "island*", "spread*"],
};

/** Bonus a scene type gives to the backdrop that suits its layout. */
export const TYPE_BONUS: Record<string, Partial<Record<BackdropName, number>>> = {
  world: { map: 4 },
  map: { city: 4 },
  clipping: { desk: 4 },
  chart: { desk: 2 },
  list: { desk: 1 },
  cutout: { interior: 1 },
  hook: {},
  text: {},
};

/** Quiet backdrops used when nothing scores, or when the best pick would repeat the previous scene. Night is never a fallback. */
export const FALLBACK: BackdropName[] = ["interior", "hills", "desk", "city", "map"];

type SceneLike = { id: string; type: string; vo?: string; props?: Record<string, any> };
type ReelLike = { title?: string; topic?: string; backdrop?: string; scenes: SceneLike[] };
export type BackdropPick = { id: string; backdrop: BackdropName; why: string; scores: Partial<Record<BackdropName, number>> };

export const isBackdrop = (x: unknown): x is BackdropName => typeof x === "string" && (BACKDROPS as readonly string[]).includes(x);

const tokens = (s: string) => s.toLowerCase().replace(/[^a-z\s]/g, " ").split(/\s+/).filter((w) => w.length > 1);
const hits = (text: string, keys: string[]) => {
  const ws = new Set(tokens(text));
  let n = 0;
  for (const k of keys) {
    const stem = k.endsWith("*") ? k.slice(0, -1) : null;
    for (const w of ws) if (stem ? w.startsWith(stem) : w === k || w === k + "s" || w === k + "es") { n++; break; }
  }
  return n;
};
/** Visible and spoken words of a scene: narration plus every string prop that is not a cue, path or style key. */
const sceneText = (s: SceneLike) => {
  const out: string[] = [s.vo ?? ""];
  const walk = (o: unknown, k = ""): void => {
    if (typeof o === "string") { if (!/(cue|src|backdrop|tone|side)$/i.test(k) && !/\.(png|jpe?g|webp|svg|mp3|wav|json)$/i.test(o)) out.push(o); }
    else if (Array.isArray(o)) o.forEach((v) => walk(v, k));
    else if (o && typeof o === "object") for (const [kk, v] of Object.entries(o)) walk(v, kk);
  };
  walk(s.props ?? {});
  return out.join(" ");
};

/**
 * Pick one backdrop per scene.
 * 1. props.backdrop on the scene wins. 2. A top-level "backdrop" in script.json / reel.json is the default for every scene without its own.
 * 3. Otherwise score: scene type bonus + 1 per matching keyword in the scene words + 0.5 per keyword in the reel title/topic.
 *    The best score wins (ties follow the BACKDROPS order); nothing scoring goes to FALLBACK.
 * 4. No two scenes in a row share a backdrop: the scene with the weaker score for it moves to its next best (score >= 1) that differs
 *    from both neighbours, else to the first FALLBACK that differs. Scenes picked by 1 or 2 never move.
 */
export const pickBackdrops = (reel: ReelLike): BackdropPick[] => {
  const topicText = (reel.title ?? "") + " " + (reel.topic ?? "");
  const picks = reel.scenes.map((s): BackdropPick & { locked: boolean; ranked: BackdropName[] } => {
    const own = s.props?.backdrop;
    if (isBackdrop(own)) return { id: s.id, backdrop: own, why: "props.backdrop", scores: {}, locked: true, ranked: [] };
    if (isBackdrop(reel.backdrop)) return { id: s.id, backdrop: reel.backdrop, why: "reel backdrop", scores: {}, locked: true, ranked: [] };
    const text = sceneText(s);
    const scores: Partial<Record<BackdropName, number>> = {};
    for (const b of BACKDROPS) {
      const v = (TYPE_BONUS[s.type]?.[b] ?? 0) + hits(text, KEYWORDS[b]) + 0.5 * hits(topicText, KEYWORDS[b]);
      if (v > 0) scores[b] = v;
    }
    const ranked = BACKDROPS.filter((b) => (scores[b] ?? 0) > 0).sort((a, b) => (scores[b] ?? 0) - (scores[a] ?? 0));
    const best = ranked[0] ?? FALLBACK[0];
    return { id: s.id, backdrop: best, why: ranked[0] ? "score " + scores[best] : "nothing scored, fallback", scores, locked: false, ranked };
  });
  for (let i = 1; i < picks.length; i++) {
    const a = picks[i - 1], b = picks[i];
    if (a.backdrop !== b.backdrop) continue;
    const sa = a.scores[a.backdrop] ?? 0, sb = b.scores[b.backdrop] ?? 0;
    const loserIdx = b.locked && a.locked ? -1 : b.locked ? i - 1 : a.locked ? i : sa < sb ? i - 1 : i;
    if (loserIdx < 0) continue;
    const L = picks[loserIdx];
    const avoid = new Set([picks[loserIdx - 1]?.backdrop, L.backdrop, picks[loserIdx + 1]?.backdrop]);
    const alt = L.ranked.find((x) => !avoid.has(x) && (L.scores[x] ?? 0) >= 1);
    const was = L.backdrop;
    L.backdrop = alt ?? FALLBACK.find((x) => !avoid.has(x)) ?? "interior";
    L.why = (alt ? "score " + L.scores[alt] : "fallback") + " (" + was + " taken by a neighbour with a stronger claim)";
  }
  return picks.map(({ id, backdrop, why, scores }) => ({ id, backdrop, why, scores }));
};
