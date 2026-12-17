#!/usr/bin/env node
// Usage: node scripts/keyframes.mjs <slug> [--only=scene1,scene2] [--frames=<scene>:<k>,...]   (npm run keyframes -- <slug>)
// Before render: renders the key stills of a reel from ONE Remotion bundle (no video) and tiles them into
// out/<slug>-keyframes.jpg; single PNGs go to out/<slug>-keyframes/. Key frames per scene (scene frame k):
//   stamp slam peak (stampAt + 2) and settled pose (stampAt + 16), cutout and clipping stamps
//   first and last frame of every caption chunk (a chunk shows from start - 0.05 s until the next chunk or end + 0.6 s)
//   hook middle; list fate cues + 8; map pin + 30 (tag in); the last frame of every scene (late details)
// Same timing rules as the engine: src/lib/durations.ts, cueFrame in src/lib/motion.ts, chunks in Captions.tsx.
// --frames adds extra scene frames, for example --frames=girls:120,hook:40. Stills only, never a video.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import { sceneFrames, SCENE_LEAD } from "../src/lib/durations.ts";

const args = process.argv.slice(2);
const slug = args.find((a) => !a.startsWith("--"));
if (!slug) { console.error("usage: keyframes.mjs <slug> [--only=a,b] [--frames=scene:k,...]"); process.exit(1); }
const root = path.resolve(import.meta.dirname, "..");
const reel = JSON.parse(fs.readFileSync(path.join(root, "content", slug, "reel.json"), "utf8"));
if (reel.scenes.some((s) => !s.timing)) { console.error("no timing yet: run npm run tts -- " + slug); process.exit(1); }
const script = JSON.parse(fs.readFileSync(path.join(root, "content", slug, "script.json"), "utf8"));
const stale = reel.scenes.filter((rs) => { const ss = script.scenes.find((x) => x.id === rs.id); return !ss || ss.vo !== rs.vo || JSON.stringify(ss.props ?? null) !== JSON.stringify(rs.props ?? null); }).map((s) => s.id);
if (stale.length || script.scenes.length !== reel.scenes.length) { console.error("reel.json is stale (" + (stale.join(", ") || "scene count") + "): run npm run tts -- " + slug + " first"); process.exit(1); }
const only = (args.find((a) => a.startsWith("--only=")) ?? "").split("=")[1]?.split(",").filter(Boolean);
const extra = ((args.find((a) => a.startsWith("--frames=")) ?? "").split("=")[1] ?? "").split(",").filter(Boolean).map((x) => { const [id, k] = x.split(":"); return { id, k: +k }; });
const fps = reel.format.fps;
const norm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
const cueFrame = (words, match, fallbackSec) => {
  const m = norm(match);
  const hit = m ? words.find((x) => norm(x.w).includes(m)) : null;
  return Math.round(((hit ? hit.start : fallbackSec) + SCENE_LEAD) * fps);
};
const chunkWords = (words, maxWords = 3, maxChars = 22) => {
  const out = []; let cur = [];
  for (const w of words) {
    const len = [...cur, w].map((x) => x.w).join(" ").length;
    if (cur.length && (cur.length >= maxWords || len > maxChars)) { out.push(cur); cur = []; }
    cur.push(w);
    if (/[.,!?]$/.test(w.w)) { out.push(cur); cur = []; }
  }
  if (cur.length) out.push(cur);
  return out;
};

const picks = [];
let from = 0;
reel.scenes.forEach((s, i) => {
  const dur = sceneFrames(s.timing.voEnd, fps), last = dur - 1, words = s.timing.words ?? [], p = s.props ?? {};
  const add = (k, what) => { if (k >= 0 && k <= last) picks.push({ frame: from + k, k, scene: s.id, n: i + 1, what }); };
  if (!only || only.includes(s.id)) {
    let stampAt = null;
    if (s.type === "cutout" && p.stamp) stampAt = cueFrame(words, p.stamp.cue, 3);
    if (s.type === "clipping" && p.stamp) stampAt = cueFrame(words, p.stampCue ?? String(p.stamp).split(" ").pop(), 5);
    if (stampAt !== null) { add(Math.min(last, stampAt + 2), "slam"); add(Math.min(last, stampAt + 16), "settled"); }
    const chunks = chunkWords(words);
    chunks.forEach((c, k) => {
      let first = -1, lastOn = -1;
      for (let f = 0; f <= last; f++) {
        const t = f / fps - SCENE_LEAD;
        if (t < c[0].start - 0.05) continue;
        if (k < chunks.length - 1 && !(t < chunks[k + 1][0].start - 0.05)) break;
        if (t > c[c.length - 1].end + 0.6) continue;
        if (first < 0) first = f;
        lastOn = f;
      }
      if (first < 0) return;
      add(first, "cap" + (k + 1) + " in");
      if (lastOn !== first) add(lastOn, "cap" + (k + 1) + " end");
    });
    if (s.type === "hook") add(Math.floor(dur * 0.5), "mid");
    if (s.type === "list") (p.items ?? []).forEach((it, j) => { if (it.fateCue) add(cueFrame(words, it.fateCue, 2 + j) + 8, "fate " + (j + 1)); });
    if (s.type === "map") add(cueFrame(words, p.pinCue ?? p.focus?.label, 2.2) + 30, "pin + tag");
    add(last, "late");
  }
  extra.filter((x) => x.id === s.id).forEach((x) => add(x.k, "extra"));
  from += dur;
});
picks.sort((a, b) => a.frame - b.frame);
const merged = [];
for (const q of picks) { const m = merged.find((x) => x.frame === q.frame); if (m) { if (!m.what.includes(q.what)) m.what += " + " + q.what; } else merged.push({ ...q }); }

const dir = path.join(root, "out", slug + "-keyframes");
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir, { recursive: true });
console.log("bundling once for " + merged.length + " stills of " + slug);
const serveUrl = await bundle({ entryPoint: path.join(root, "src", "index.ts") });
const composition = await selectComposition({ serveUrl, id: "Reel", inputProps: reel });
const cells = [];
for (const q of merged) {
  const file = path.join(dir, String(q.frame).padStart(5, "0") + "-" + q.scene + "-" + q.k + ".png");
  await renderStill({ composition, serveUrl, output: file, frame: q.frame, inputProps: reel });
  cells.push({ file, label: q.n + " " + q.scene + " f" + q.k + " " + q.what });
  process.stdout.write(".");
}
console.log("");
const out = path.join(root, "out", slug + "-keyframes.jpg");
const job = path.join("/tmp", "kertas-kolase-keyframes-" + slug + ".json");
fs.writeFileSync(job, JSON.stringify({ cells, out, title: slug + " key frames (before render), " + cells.length + " stills" }));
execFileSync("python3", [path.join(root, "scripts", "contact-sheet.py"), job], { stdio: "inherit" });
fs.writeFileSync(path.join(dir, "index.txt"), cells.map((c) => path.basename(c.file) + "  " + c.label).join("\n") + "\n");
console.log("key frames: " + path.relative(root, out) + "  (" + cells.length + " stills in " + path.relative(root, dir) + "/, list in index.txt)");
