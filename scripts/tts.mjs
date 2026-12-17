#!/usr/bin/env node
// Usage: node scripts/tts.mjs <slug> [--silent]
// Narration is Kokoro-82M only: free, local, CPU, no key, no account (scripts/setup-tts.sh).
// Reads content/<slug>/script.json, writes public/vo/<slug>/<scene>.mp3, content/<slug>/timing.json and content/<slug>/reel.json
// (script + timing).
// Voice: script.voice.kokoro = { voice: "af_heart" | "af_bella" | "am_michael" | "bf_emma" ..., speed }.
// Word timings come from forced alignment (faster-whisper) inside scripts/say_local.py. Then scripts/asr-check.py checks pronunciation.
// Run it on its own, not while a render is running (the box it targets has about 1.5 CPU and 6 GB RAM).
// --silent: no audio, estimated word timing. Only for layout passes; a finished reel always uses the Kokoro audio.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";

const slug = process.argv[2];
const silent = process.argv.includes("--silent");
const providerArg = (process.argv.find((a) => a.startsWith("--provider=")) ?? "").split("=")[1];
if (!slug) { console.error("usage: tts.mjs <slug> [--silent]"); process.exit(1); }
if (providerArg && providerArg !== "kokoro") { console.error("Kokoro is the only narrator in this pipeline (got --provider=" + providerArg + ")."); process.exit(1); }
const root = path.resolve(import.meta.dirname, "..");
const script = JSON.parse(fs.readFileSync(path.join(root, "content", slug, "script.json"), "utf8"));
if (script.voice?.provider && script.voice.provider !== "kokoro") { console.error("script.voice.provider is " + script.voice.provider + ". Only kokoro is supported; set it to kokoro or remove it."); process.exit(1); }
const kokoro = script.voice?.kokoro ?? { voice: "af_heart", speed: 1.0 };
const outDir = path.join(root, "public", "vo", slug);
fs.mkdirSync(outDir, { recursive: true });
const timingPath = path.join(root, "content", slug, "timing.json");
const old = fs.existsSync(timingPath) ? JSON.parse(fs.readFileSync(timingPath, "utf8")) : { scenes: {} };

// pronunciation rules version: part of the cache key so a changed rule re-voices a scene on the next tts run
const pronVersion = (fs.readFileSync(path.join(root, "scripts", "pronounce.py"), "utf8").match(/^VERSION = "([^"]+)"/m) ?? [])[1] ?? "0";
// audio pipeline version (loudness levelling in say_local.py): part of the cache key, so a change re-voices on the next run
const AUDIO_VERSION = "2";
const timing = { slug, voice: silent ? "silent-estimate" : "kokoro:" + (kokoro.voice ?? "af_heart"), scenes: {} };
const todo = [];
for (const sc of script.scenes) {
  const hash = crypto.createHash("sha1").update(JSON.stringify([sc.vo, kokoro, script.pronounce ?? null, silent, "pron" + pronVersion, "level" + AUDIO_VERSION])).digest("hex").slice(0, 10);
  sc._hash = hash;
  if (old.scenes[sc.id]?.hash === hash && (silent || fs.existsSync(path.join(outDir, sc.id + ".mp3")))) { timing.scenes[sc.id] = old.scenes[sc.id]; console.log("cached " + sc.id); }
  else if (silent) {
    let t = 0.25; const ws = [];
    for (const w of sc.vo.split(/\s+/).filter(Boolean)) { const d = 0.16 + 0.055 * w.length; ws.push({ w, start: t, end: t + d }); t += d + (/[.,!?]$/.test(w) ? 0.22 : 0.04); }
    timing.scenes[sc.id] = { hash, audio: null, voEnd: t, words: ws };
  } else todo.push({ id: sc.id, text: sc.vo });
}
if (todo.length) {
  const py = path.join(root, ".venv-tts", "bin", "python3");
  if (!fs.existsSync(py)) { console.error("run: bash scripts/setup-tts.sh"); process.exit(1); }
  const jobsFile = path.join("/tmp", "kertas-kolase-jobs-" + slug + ".json"), outFile = path.join("/tmp", "kertas-kolase-out-" + slug + ".json");
  fs.writeFileSync(jobsFile, JSON.stringify({ voice: kokoro, pronounce: script.pronounce ?? {}, outDir, jobs: todo }));
  const threads = (process.env.KK_THREADS ?? process.env.VOX_THREADS) ?? "2";
  execFileSync(py, [path.join(root, "scripts", "say_local.py"), jobsFile, outFile], { stdio: ["ignore", "inherit", "inherit"], env: { ...process.env, OMP_NUM_THREADS: threads, KK_THREADS: threads } });
  const res = JSON.parse(fs.readFileSync(outFile, "utf8"));
  for (const sc of script.scenes) if (res[sc.id]) timing.scenes[sc.id] = { hash: sc._hash, audio: "vo/" + slug + "/" + sc.id + ".mp3", voEnd: res[sc.id].voEnd, words: res[sc.id].words };
}
fs.writeFileSync(timingPath, JSON.stringify(timing, null, 1));
console.log("timing written:", path.relative(root, timingPath));

// merged props for Remotion (script + timing) -> content/<slug>/reel.json
const clean = JSON.parse(fs.readFileSync(path.join(root, "content", slug, "script.json"), "utf8"));
const merged = { ...clean, scenes: clean.scenes.map((s) => ({ ...s, timing: timing.scenes[s.id] })) };
delete merged.voice;
delete merged.style; delete merged.styleWhy; delete merged.variant; // single look: no style choice
fs.writeFileSync(path.join(root, "content", slug, "reel.json"), JSON.stringify(merged, null, 1));
console.log("reel props written: content/" + slug + "/reel.json");

// pronunciation check by ear: transcribes the scenes whose audio changed and compares (scripts/asr-check.py, content/<slug>/asr.json).
// npm run validate only reads that file, so it stays fast.
if (!silent) {
  try { execFileSync(path.join(root, ".venv-tts", "bin", "python3"), [path.join(root, "scripts", "asr-check.py"), slug], { stdio: ["ignore", "inherit", "inherit"], env: { ...process.env, KK_THREADS: (process.env.KK_THREADS ?? process.env.VOX_THREADS) ?? "2" } }); }
  catch { console.error("asr check failed: run npm run asr -- " + slug); }
}
