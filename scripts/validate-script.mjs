#!/usr/bin/env node
// Lints a script JSON: structure + humanizer slop score.
import fs from "node:fs";
import path from "node:path";
import { analyzeScript, formatReport, loadReelFor } from "./humanize.mjs";

const slug = process.argv[2];
if (!slug) { console.error("usage: validate-script.mjs <slug>"); process.exit(1); }
const scriptPath = path.resolve(import.meta.dirname, "..", "content", slug, "script.json");
const s = JSON.parse(fs.readFileSync(scriptPath, "utf8"));
const TYPES = ["hook", "map", "world", "clipping", "list", "chart", "text", "cutout"];
const errs = [], warns = [];
const ids = new Set();
for (const sc of s.scenes) {
  if (ids.has(sc.id)) errs.push(`duplicate id ${sc.id}`); ids.add(sc.id);
  if (!TYPES.includes(sc.type)) errs.push(`${sc.id}: unknown type ${sc.type}`);
  if (!sc.vo) errs.push(`${sc.id}: missing vo`);
}
console.log("style  cut-paper collage (the only look in kertas-kolase)");
// adaptive backdrop per scene (src/lib/backdrop.ts, docs/BACKDROPS.md)
const { pickBackdrops, isBackdrop, BACKDROPS } = await import("../src/lib/backdrop.ts");
if (s.backdrop !== undefined && !isBackdrop(s.backdrop)) errs.push("backdrop must be one of " + BACKDROPS.join(", ") + ": got " + s.backdrop);
for (const sc of s.scenes) if (sc.props?.backdrop !== undefined && !isBackdrop(sc.props.backdrop)) errs.push(sc.id + ": props.backdrop must be one of " + BACKDROPS.join(", ") + ": got " + sc.props.backdrop);
console.log("backdrops " + pickBackdrops(s).map((p) => p.id + "=" + p.backdrop).join("  "));
if (s.voice?.provider && s.voice.provider !== "kokoro") errs.push("voice.provider must be kokoro (the only narrator): got " + s.voice.provider);
const reel = loadReelFor(scriptPath);
const report = analyzeScript(s, { reel });
console.log(formatReport(report));
warns.push(...report.warns);
errs.push(...report.errors);
// reel.json is what gets rendered: its on-screen props and VO must match script.json
if (reel) for (const rs of reel.scenes || []) {
  const ss = s.scenes.find((x) => x.id === rs.id);
  if (ss && JSON.stringify(ss.props ?? null) !== JSON.stringify(rs.props ?? null)) errs.push(rs.id + ": reel.json props differ from script.json (reel.json is stale)");
  if (ss && rs.vo !== ss.vo) errs.push(rs.id + ": reel.json vo differs from script.json (stale; re-run npm run tts -- " + slug + ")");
}
if (report.dashErrors.length) errs.push("dash punctuation left in narration or on-screen text. Use a comma or a period (docs/HUMANIZER.md).");
if (report.level === "refuse") errs.push(`slop score ${report.score}/100 is above the refuse line (20). Run: node scripts/humanize.mjs ${slug} --fix, then rewrite leftover lines (docs/HUMANIZER.md).`);
warns.forEach((w) => console.warn("warn:", w));
errs.forEach((e) => console.error("ERR:", e));
process.exit(errs.length ? 1 : 0);
