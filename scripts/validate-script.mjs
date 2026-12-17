#!/usr/bin/env node
// Lints a script JSON: structure, layout collisions (scripts/layout-check.mjs), humanizer slop score and dashes, reel.json freshness, timeline length (55 to 70 s),
// cue words that the narration never says, and sticker files, their licence record and their place inside the frame (docs/SCRIPT.md, docs/ASSETS.md).
import fs from "node:fs";
import path from "node:path";
import { analyzeScript, formatReport, loadReelFor } from "./humanize.mjs";
import { reelSeconds, REEL_MIN, REEL_MAX } from "../src/lib/durations.ts";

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
// ---- timeline length: the 55 to 70 second rule, measured like the renderer does (src/lib/durations.ts) ----
const archived = s.status === "archived" || s.status === "test";
const lengthIssue = archived ? warns : errs;
if (archived) console.log("status " + s.status + ": " + (s.statusNote ?? "kept for reference, not for publishing") + " (render needs --allow-archived)");
if (reel && reel.scenes?.length === s.scenes.length && reel.scenes.every((x) => x.timing)) {
  const fps = reel.format?.fps ?? 30;
  const secs = reelSeconds(reel.scenes.map((x) => x.timing.voEnd), fps);
  const est = reel.scenes.some((x) => !x.timing.audio);
  console.log("timeline " + secs.toFixed(2) + " s" + (est ? " (silent estimate, the real voice will differ)" : "") + "  rule " + REEL_MIN + " to " + REEL_MAX + " s");
  if (secs < REEL_MIN) lengthIssue.push("timeline " + secs.toFixed(2) + " s is under " + REEL_MIN + " s: add a beat or a scene (docs/SCRIPT.md)");
  if (secs > REEL_MAX) lengthIssue.push("timeline " + secs.toFixed(2) + " s is over " + REEL_MAX + " s: cut a line or a scene (docs/SCRIPT.md)");
} else warns.push("no timing for every scene yet, so the 55 to 70 s rule is not checked. Run: npm run tts -- " + slug + " (or --silent for an estimate)");

// ---- cue words: a visual that waits for a word the narration never says falls back to a fixed time ----
const norm = (x) => String(x ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
for (const sc of s.scenes) {
  const said = (sc.vo ?? "").split(/\s+/).map(norm).filter(Boolean);
  const hears = (c) => { const m = norm(c); return !m || said.some((w) => w.includes(m)); };
  const p = sc.props ?? {};
  const cues = [];
  if (sc.type === "hook" && p.accentCue) cues.push(["accentCue", p.accentCue]);
  if (sc.type === "map") cues.push(["pinCue", p.pinCue ?? (p.focus?.label ?? "").split(",")[0].replace(/\s/g, "")]);
  if (sc.type === "world") { (p.pins ?? []).forEach((x, i) => cues.push(["pins[" + i + "].cue", x.cue ?? x.label])); if (p.scatterCue) cues.push(["scatterCue", p.scatterCue]); if (p.camCue) cues.push(["camCue", p.camCue]); }
  if (sc.type === "clipping") { cues.push(["highlightCue", p.highlightCue ?? p.highlight]); if (p.stamp) cues.push(["stampCue", p.stampCue ?? String(p.stamp).split(" ").pop()]); }
  if (sc.type === "list") (p.items ?? []).forEach((x, i) => { cues.push(["items[" + i + "].cue", x.cue ?? x.big]); if (x.fate) cues.push(["items[" + i + "].fateCue", x.fateCue]); });
  if (sc.type === "text" || sc.type === "cutout") (p.lines ?? []).forEach((l, i) => cues.push(["line " + (i + 1) + " cue", p.cues?.[i] ?? l.split(" ")[0]]));
  if (sc.type === "cutout" && p.stamp) cues.push(["stamp.cue", p.stamp.cue]);
  for (const [k, c] of cues) if (c === undefined) warns.push(sc.id + ": " + k + " is not set, so it fires at a fixed time"); else if (!hears(c)) warns.push(sc.id + ": " + k + " \"" + c + "\" is never said in the narration, so it fires at a fixed time");
  if (sc.type === "clipping" && !/recreation|illustration|paraphrase/i.test([p.source, p.note].join(" "))) warns.push(sc.id + ": clipping is not labelled as a recreation. Only use it unlabelled for a verbatim quote you checked (docs/SOURCES.md)");
}

// ---- stickers: the cut-paper file must exist and have a licence record (docs/ASSETS.md) ----
const root = path.resolve(import.meta.dirname, "..");
const regPath = path.join(root, "assets", "cutouts.json");
const reg = fs.existsSync(regPath) ? JSON.parse(fs.readFileSync(regPath, "utf8")) : {};
const LICENCES = ["own", "public-domain", "cc0", "cc-by", "cc-by-sa", "permission", "ai-generated"];
// ai-generated needs a note naming the tool, the date (YYYY-MM-DD) and the prompt file (docs/IMAGE-PROMPTS.md)
const aiNoteOk = (rec) => { const n = String(rec.note ?? ""); return /tool\s*:\s*[^,;]+/i.test(n) && /\b\d{4}-\d{2}-\d{2}\b/.test(n) && /prompt\s*:\s*\S+\.(txt|md)\b/i.test(n); };
for (const sc of s.scenes) for (const c of [...(sc.props?.cutouts ?? []), ...(sc.props?.figures ?? [])]) {
  const src = String(c.src ?? "");
  const file = src.startsWith("cutouts/") ? src.replace("cutouts/", "cutouts-cutpaper-art/") : src;
  if (!fs.existsSync(path.join(root, "public", file))) errs.push(sc.id + ": sticker " + src + " has no cut-paper file public/" + file + " (scripts/make-cutpaper-stickers.py or scripts/cutout-photo.py)");
  const name = path.basename(src, ".png");
  const rec = reg[name];
  if (!rec) errs.push(sc.id + ": sticker " + name + " has no licence record in assets/cutouts.json (docs/ASSETS.md)");
  else if (!LICENCES.includes(rec.license)) errs.push(sc.id + ": sticker " + name + " licence " + rec.license + " is not allowed (docs/ASSETS.md)");
  else if (rec.license === "ai-generated" && !aiNoteOk(rec)) errs.push(sc.id + ": sticker " + name + " is ai-generated but its note does not name the tool, the date and the prompt file, e.g. 'tool: <generator>, 2026-12-17, prompt: assets/prompts/" + name + ".txt' (docs/IMAGE-PROMPTS.md)");
  // inside the 1080x1920 frame (PNG size from its header; the drop-in jitter is a few px, so allow 10)
  const png = path.join(root, "public", file);
  if (fs.existsSync(png) && typeof c.x === "number" && typeof c.y === "number" && typeof c.w === "number") {
    const hd = fs.readFileSync(png).subarray(16, 24);
    const h = c.w * hd.readUInt32BE(4) / hd.readUInt32BE(0);
    if (c.x < -10 || c.y < -10 || c.x + c.w > 1090 || c.y + h > 1930) warns.push(sc.id + ": sticker " + name + " at x " + c.x + ", y " + c.y + ", w " + c.w + " hangs off the 1080x1920 frame (keep stickers inside, docs/ASSETS.md)");
  }
}

// ---- layout: stamps, hook title, sub chip and hook stickers against the captions (scripts/layout-check.mjs) ----
if (reel && reel.scenes?.length === s.scenes.length && !errs.some((e) => e.includes("reel.json is stale"))) {
  const { layoutCheck, formatLayout } = await import("./layout-check.mjs");
  const lay = layoutCheck(reel);
  console.log("layout " + lay.filter((x) => x.level === "error").length + " error(s), " + lay.filter((x) => x.level === "warn").length + " warning(s)" + (lay.length ? "\n" + formatLayout(lay) : ""));
  // a test or archived reel gets warnings, like the length rule
  for (const x of lay) if (x.level === "error") (archived ? warns : errs).push(x.scene + ": layout: " + x.msg); else if (x.level === "warn") warns.push(x.scene + ": layout: " + x.msg);
}

if (report.dashErrors.length) errs.push("dash punctuation left in narration or on-screen text. Use a comma or a period (docs/HUMANIZER.md).");
if (report.level === "refuse") errs.push(`slop score ${report.score}/100 is above the refuse line (20). Run: node scripts/humanize.mjs ${slug} --fix, then rewrite leftover lines (docs/HUMANIZER.md).`);
warns.forEach((w) => console.warn("warn:", w));
errs.forEach((e) => console.error("ERR:", e));
process.exit(errs.length ? 1 : 0);
