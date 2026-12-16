#!/usr/bin/env node
// Usage: node scripts/storyboard.mjs <slug> [--pos=0.68]   (npm run storyboard -- <slug>)
// One rough frame per scene: renders a still of every scene (render.mjs --stills) and tiles them, with scene id, type,
// backdrop and length under each frame, into out/<slug>-storyboard.jpg. Stills only, never a video (docs/SCRIPT.md).
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { pickBackdrops } from "../src/lib/backdrop.ts";
import { sceneFrames, reelSeconds } from "../src/lib/durations.ts";

const slug = process.argv[2];
if (!slug) { console.error("usage: storyboard.mjs <slug> [--pos=0.68]"); process.exit(1); }
const pos = +((process.argv.find((a) => a.startsWith("--pos=")) ?? "--pos=0.68").split("=")[1]);
const root = path.resolve(import.meta.dirname, "..");
const reel = JSON.parse(fs.readFileSync(path.join(root, "content", slug, "reel.json"), "utf8"));
if (reel.scenes.some((s) => !s.timing)) { console.error("no timing yet: run npm run tts -- " + slug + " (or --silent for a layout pass)"); process.exit(1); }
execFileSync("node", [path.join(root, "scripts", "render.mjs"), slug, "--stills=" + reel.scenes.map((s) => s.id + "@" + pos).join(",")], { cwd: root, stdio: "inherit" });
const fps = reel.format.fps;
const picks = pickBackdrops(reel);
const cells = reel.scenes.map((s, i) => ({ file: path.join(root, "out", slug + "-" + s.id + ".png"), label: (i + 1) + ". " + s.id + "  " + s.type + "  " + picks[i].backdrop + "  " + (sceneFrames(s.timing.voEnd, fps) / fps).toFixed(1) + " s" }));
const total = reelSeconds(reel.scenes.map((s) => s.timing.voEnd), fps).toFixed(2);
const out = path.join(root, "out", slug + "-storyboard.jpg");
const job = path.join("/tmp", "kertas-kolase-storyboard-" + slug + ".json");
fs.writeFileSync(job, JSON.stringify({ cells, out, title: slug + "  " + reel.scenes.length + " scenes  " + total + " s timeline" }));
execFileSync("python3", [path.join(root, "scripts", "contact-sheet.py"), job], { stdio: "inherit" });
console.log("storyboard: " + path.relative(root, out));
