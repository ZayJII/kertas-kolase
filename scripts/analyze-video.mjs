#!/usr/bin/env node
// Usage: node scripts/analyze-video.mjs <slug> [--video=out/<slug>.mp4]      (npm run analyze -- <slug>)
// Short check of a finished video, AFTER render (docs/ANALYSIS.md). Never renders anything.
//  1. ffprobe: size, fps, codecs, sample rate, frame count, duration against the timeline (content/<slug>/reel.json)
//  2. ffmpeg volumedetect: mean and max volume
//  3. frames from the video at every stamp slam peak and settled pose, and at the start and end of every caption,
//     tiled into out/<slug>-analysis.jpg (scripts/contact-sheet.py). Frames go to out/<slug>-analysis/.
//  4. report: printed and written to out/<slug>-analysis.txt
// Scene timing follows src/lib/durations.ts, cue timing src/lib/motion.ts, caption chunks src/components/Captions.tsx.
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { sceneFrames, reelSeconds } from "../src/lib/durations.ts";

const args = process.argv.slice(2);
const slug = args.find((a) => !a.startsWith("--"));
if (!slug) { console.error("usage: analyze-video.mjs <slug> [--video=out/<slug>.mp4]"); process.exit(1); }
const root = path.resolve(import.meta.dirname, "..");
const videoArg = args.find((a) => a.startsWith("--video="));
const video = path.resolve(root, videoArg ? videoArg.split("=")[1] : path.join("out", slug + ".mp4"));
const reelPath = path.join(root, "content", slug, "reel.json");
if (!fs.existsSync(video)) { console.error("no video: " + path.relative(root, video)); process.exit(1); }
if (!fs.existsSync(reelPath)) { console.error("no reel.json: run npm run tts -- " + slug); process.exit(1); }
const reel = JSON.parse(fs.readFileSync(reelPath, "utf8"));
const fps = reel.format.fps;
const LEAD = 0.2;

// ---- same rules as the engine ----
const cueFrame = (words, match, fallbackSec) => {
  if (!match) return Math.round((fallbackSec + LEAD) * fps);
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const m = norm(match);
  const hit = words.find((x) => norm(x.w).includes(m));
  return Math.round(((hit ? hit.start : fallbackSec) + LEAD) * fps);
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

// ---- timeline ----
const scenes = [];
let at = 0;
for (const s of reel.scenes) {
  const dur = sceneFrames(s.timing.voEnd, fps);
  scenes.push({ ...s, from: at, dur });
  at += dur;
}
const totalFrames = at;
const timeline = reelSeconds(reel.scenes.map((s) => s.timing.voEnd), fps);

const lines = [];
const say = (l = "") => { lines.push(l); console.log(l); };
const fails = [], notes = [];

// ---- 1. ffprobe ----
const probe = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height,r_frame_rate,sample_rate,channels,nb_frames,duration:format=duration", "-of", "json", video], { encoding: "utf8" }));
const v = probe.streams.find((s) => s.codec_type === "video");
const a = probe.streams.find((s) => s.codec_type === "audio");
const fileDur = +probe.format.duration;
say("analysis of " + path.relative(root, video) + "  (reel " + slug + ")");
say();
say("video");
const check = (ok, text, block = true) => { say("  " + (ok ? "ok  " : block ? "FAIL" : "note") + "  " + text); if (!ok) (block ? fails : notes).push(text); };
if (!v) check(false, "no video stream");
else {
  check(v.width === 1080 && v.height === 1920, "size " + v.width + "x" + v.height + " (want 1080x1920)");
  const [n, d] = v.r_frame_rate.split("/").map(Number);
  check(Math.abs(n / d - fps) < 0.01, "fps " + (n / d).toFixed(2) + " (want " + fps + ")");
  check(v.codec_name === "h264", "video codec " + v.codec_name + " (want h264)");
}
if (!a) check(false, "no audio stream");
else {
  check(a.codec_name === "aac", "audio codec " + a.codec_name + " (want aac)");
  check(+a.sample_rate === 48000, "sample rate " + a.sample_rate + " Hz (want 48000)");
}
const vFrames = v?.nb_frames ? +v.nb_frames : null;
const vDur = v?.duration ? +v.duration : fileDur;
check(Math.abs(vDur - timeline) <= 0.1, "duration " + vDur.toFixed(3) + " s" + (vFrames ? ", " + vFrames + " frames" : "") + "; timeline " + timeline.toFixed(2) + " s, " + totalFrames + " frames (want within 0.1 s)");
if (vFrames && vFrames !== totalFrames) say("        frame count differs from the timeline by " + (vFrames - totalFrames));

// ---- 2. volume ----
const vol = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", video, "-af", "volumedetect", "-vn", "-f", "null", "-"], { encoding: "utf8" });
const mean = +(/mean_volume:\s*(-?[\d.]+) dB/.exec(vol.stderr)?.[1] ?? NaN);
const max = +(/max_volume:\s*(-?[\d.]+) dB/.exec(vol.stderr)?.[1] ?? NaN);
say();
say("volume (ffmpeg volumedetect)");
if (Number.isNaN(mean)) check(false, "volumedetect gave no reading");
else {
  check(max <= -0.5, "max " + max.toFixed(1) + " dB (clipping if above about -0.5 dB)");
  check(Math.abs(mean + 16) <= 3, "mean " + mean.toFixed(1) + " dB (target about -16 dB, note if more than 3 dB off)", false);
}

// ---- 3. key frames ----
const picks = []; // {frame, label, kind}
const add = (frame, label, kind) => picks.push({ frame, label, kind });
const stampRows = [];
for (const [i, s] of scenes.entries()) {
  const words = s.timing.words ?? [];
  const last = s.dur - 1;
  // stamps
  let cue = null, stampAt = null, text = null;
  if (s.type === "cutout" && s.props.stamp) { cue = s.props.stamp.cue; stampAt = cueFrame(words, cue, 3); text = s.props.stamp.text; }
  if (s.type === "clipping" && s.props.stamp) { cue = s.props.stampCue ?? String(s.props.stamp).split(" ").pop(); stampAt = cueFrame(words, cue, 5); text = s.props.stamp; }
  if (stampAt !== null) {
    const peak = Math.min(last, stampAt + 2), settled = Math.min(last, stampAt + 16);
    add(s.from + peak, (i + 1) + " " + s.id + " slam", "slam");
    if (settled !== peak) add(s.from + settled, (i + 1) + " " + s.id + " settled", "settled");
    stampRows.push("  " + s.id + " (" + s.type + ") stamp \"" + text + "\", cue " + (cue ?? "none") + ": slam starts at scene frame " + stampAt + ", peak frame " + (s.from + peak) + " (" + ((s.from + peak) / fps).toFixed(2) + " s), settled frame " + (s.from + settled) + (stampAt + 16 > last ? " (scene ends first)" : ""));
  }
  // captions: chunk k is on screen from t >= start-0.05 until the next chunk starts (t < next-0.05), and hides after its last word end + 0.6
  const chunks = chunkWords(words);
  chunks.forEach((c, k) => {
    const t0 = c[0].start - 0.05;
    let first = -1, lastOn = -1;
    for (let f = 0; f <= last; f++) {
      const t = f / fps - LEAD;
      if (t < c[0].start - 0.05) continue;
      if (k < chunks.length - 1 && !(t < chunks[k + 1][0].start - 0.05)) break;
      if (t > c[c.length - 1].end + 0.6) continue;
      if (first < 0) first = f;
      lastOn = f;
    }
    if (first < 0) return;
    const txt = c.map((w) => w.w).join(" ");
    add(s.from + first, (i + 1) + " " + s.id + " cap" + (k + 1) + " in", "cap");
    if (lastOn !== first) add(s.from + lastOn, (i + 1) + " " + s.id + " cap" + (k + 1) + " end", "cap");
  });
  // hook: extra look in the middle, where the title is settled
  if (s.type === "hook") add(s.from + Math.floor(s.dur * 0.5), (i + 1) + " " + s.id + " mid", "hook");
}
picks.sort((x, y) => x.frame - y.frame);
// merge picks on the same frame
const merged = [];
for (const p of picks) {
  const m = merged.find((q) => q.frame === p.frame);
  if (m) { if (!m.label.includes(p.label)) m.label += " + " + p.label.replace(/^\d+ \S+ /, ""); if (p.kind === "slam") m.kind = "slam"; }
  else merged.push({ ...p });
}

const dir = path.join(root, "out", slug + "-analysis");
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir, { recursive: true });
const limit = vFrames ?? Math.round(fileDur * fps);
const present = merged.filter((p) => p.frame < limit);
const missing = merged.length - present.length;
// decode passes for the wanted frames
if (present.length) {
  // ffmpeg fails on a very long select expression, so take the frames in batches
  const BATCH = 40;
  present.forEach((p, n) => (p.n = n));
  for (let b = 0; b < present.length; b += BATCH) {
    const batch = present.slice(b, b + BATCH);
    const expr = batch.map((p) => "eq(n," + p.frame + ")").join("+");
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", video, "-vf", "select='" + expr + "'", "-vsync", "0", path.join(dir, "x_%04d.png")]);
    batch.forEach((p, n) => fs.renameSync(path.join(dir, "x_" + String(n + 1).padStart(4, "0") + ".png"), path.join(dir, String(merged.indexOf(p)).padStart(3, "0") + "_f" + p.frame + ".png")));
  }
}
const cells = merged.map((p, n) => {
  const file = path.join(dir, String(n).padStart(3, "0") + "_f" + p.frame + ".png");
  let label = p.label + "  f" + p.frame + "  " + (p.frame / fps).toFixed(2) + "s";
  if (p.frame >= limit) label = "MISSING " + label;
  return { file, label };
});
const sheet = path.join(root, "out", slug + "-analysis.jpg");
const job = path.join("/tmp", "kertas-kolase-analysis-" + slug + ".json");
fs.writeFileSync(job, JSON.stringify({ cells, out: sheet, title: slug + "  video analysis  " + merged.length + " frames  slam, settled, caption in/end" }));
execFileSync("python3", [path.join(root, "scripts", "contact-sheet.py"), job], { stdio: "inherit" });

say();
say("stamps");
stampRows.forEach(say);
if (!stampRows.length) say("  none");
say();
say("frames");
say("  " + merged.length + " frames (" + merged.filter((m) => m.kind === "slam").length + " slam peaks, " + picks.filter((p) => p.kind === "cap").length + " caption start/end picks)" + (missing ? ", " + missing + " past the end of the video" : ""));
if (missing) fails.push(missing + " key frames are past the end of the video");
say("  contact sheet: " + path.relative(root, sheet));
say("  frames: " + path.relative(root, dir) + "/");
say();
say("listen (not checked here): play the video and check pronunciation, symbols, years and names (docs/TTS.md).");
if (reel.scenes.some((s) => s.vo.includes("@"))) say("  this reel writes @: it must be spoken \"at\".");
say();
say(fails.length ? "RESULT: " + fails.length + " blocking issue(s): " + fails.join("; ") : "RESULT: technical checks pass. Now look at the contact sheet (docs/ANALYSIS.md).");
if (notes.length) say("notes: " + notes.join("; "));
fs.writeFileSync(path.join(root, "out", slug + "-analysis.txt"), lines.join("\n") + "\n");
process.exit(fails.length ? 1 : 0);
