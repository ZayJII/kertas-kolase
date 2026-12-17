#!/usr/bin/env node
// The single pre-render gate: npm run validate -- <slug> [--json] [--pixels] [--verbose]
// Runs every automatic check in order and prints one line per finding:
//   LEVEL code scene [f<scene frame>] got <measured> vs <limit> > fix      (or the message when nothing is measured)
// then a summary. Exit 1 when any error is left (a test or archived reel gets warnings instead, like the length rule).
// Order: structure, voice, humanizer (slop, dashes), reel.json freshness, timeline 55 to 70 s, cue words, clipping label,
// stickers (file, licence, frame), storyboard rows, spoken text (pron-raw), pronunciation by ear (content/<slug>/asr.json,
// written by npm run tts; never transcribes here), layout model (scripts/layout-check.mjs), and with --pixels the pixel
// pass on rendered stills (scripts/visual-check.mjs, slower).
// --json prints {slug, status, seconds, findings: [{level, code, scene, f, got, limit, msg, fix}], counts} instead.
// --verbose adds the full message under each measured line.
// render.mjs calls validate() before a video and refuses on errors (with --allow-* overrides per code family).
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { analyzeScript, loadReelFor } from "./humanize.mjs";
import { reelSeconds, REEL_MIN, REEL_MAX } from "../src/lib/durations.ts";

const root = path.resolve(import.meta.dirname, "..");
const TYPES = ["hook", "map", "world", "clipping", "list", "chart", "text", "cutout"];
const LICENCES = ["own", "public-domain", "cc0", "cc-by", "cc-by-sa", "permission", "ai-generated"];
// ai-generated needs a note naming the tool, the date (YYYY-MM-DD) and the prompt file (docs/IMAGE-PROMPTS.md)
const aiNoteOk = (rec) => { const n = String(rec.note ?? ""); return /tool\s*:\s*[^,;]+/i.test(n) && /\b\d{4}-\d{2}-\d{2}\b/.test(n) && /prompt\s*:\s*\S+\.(txt|md)\b/i.test(n); };
const norm = (x) => String(x ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

// spoken text after scripts/pronounce.py (the text Kokoro gets), one list of words per scene
function spokenText(script) {
  const venv = path.join(root, ".venv-tts", "bin", "python3");
  const py = fs.existsSync(venv) ? venv : "python3";
  const code = "import sys, json; sys.path.insert(0, " + JSON.stringify(path.join(root, "scripts")) + ")\nfrom pronounce import spoken_words\nd = json.load(sys.stdin)\nprint(json.dumps({k: spoken_words(v, d['pron'])[0] for k, v in d['vo'].items()}))";
  const vo = Object.fromEntries(script.scenes.map((s) => [s.id, s.vo ?? ""]));
  return JSON.parse(execFileSync(py, ["-c", code], { input: JSON.stringify({ vo, pron: script.pronounce ?? {} }), encoding: "utf8" }));
}

// pron-raw: what Kokoro would get that is not a plain word or number. Plain numbers are fine (Kokoro reads "20 loaves
// at 10 cents" right, at shop), so are ordinals, decades and percentages ("3rd", "1800s", "40%"). A symbol or a
// letter-digit mix is read by guess (a raw "@" was skipped in the Kokoro test, test/asr/cases.json).
const RAW_OK = /^[("']*(?:[A-Za-z]+(?:['-][A-Za-z]+)*|\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|\d+(?:st|nd|rd|th|s)|\d+%)[)"'.,!?;:]*$/;
export function rawSpoken(words) { return words.filter((w) => !RAW_OK.test(w.replace(/\u2019/g, "'"))); }

export async function validate(slug, opts = {}) {
  const F = [];
  const add = (level, code, scene, msg, meta = {}) => F.push({ level, code, scene: scene ?? "-", msg, ...meta });
  const scriptPath = path.join(root, "content", slug, "script.json");
  if (!fs.existsSync(scriptPath)) { add("error", "no-script", "-", "no content/" + slug + "/script.json"); return { slug, status: "missing", findings: F }; }
  const s = JSON.parse(fs.readFileSync(scriptPath, "utf8"));
  const archived = s.status === "archived" || s.status === "test";

  // ---- structure and voice ----
  const ids = new Set();
  for (const sc of s.scenes) {
    if (ids.has(sc.id)) add("error", "dup-id", sc.id, "duplicate scene id", { fix: "give every scene its own id" }); ids.add(sc.id);
    if (!TYPES.includes(sc.type)) add("error", "bad-type", sc.id, "unknown type " + sc.type, { fix: "one of " + TYPES.join(", ") });
    if (!sc.vo) add("error", "no-vo", sc.id, "missing vo", { fix: "write the narration line" });
  }
  const { isBackdrop, BACKDROPS } = await import("../src/lib/backdrop.ts");
  if (s.backdrop !== undefined && !isBackdrop(s.backdrop)) add("error", "backdrop", "-", "backdrop " + s.backdrop + " is not known", { fix: "one of " + BACKDROPS.join(", ") });
  for (const sc of s.scenes) if (sc.props?.backdrop !== undefined && !isBackdrop(sc.props.backdrop)) add("error", "backdrop", sc.id, "props.backdrop " + sc.props.backdrop + " is not known", { fix: "one of " + BACKDROPS.join(", ") });
  if (s.voice?.provider && s.voice.provider !== "kokoro") add("error", "voice", "-", "voice.provider is " + s.voice.provider, { fix: "kokoro is the only narrator" });

  // ---- humanizer: slop score and dash punctuation (docs/HUMANIZER.md) ----
  const reel = loadReelFor(scriptPath);
  const report = analyzeScript(s, { reel });
  const sceneOf = (m) => { const id = m.split(/[: ]/)[0]; return ids.has(id) ? id : "-"; };
  const strip = (m) => m.replace(/^[^:]+:\s*/, "");
  for (const e of report.dashErrors) add("error", "dash", sceneOf(e), strip(e), { fix: "a comma or a period (node scripts/humanize.mjs " + slug + " --fix)" });
  for (const e of report.errors.filter((x) => !report.dashErrors.includes(x))) add("error", "humanize", sceneOf(e), strip(e), { fix: "rewrite the line (docs/HUMANIZER.md)" });
  for (const w of report.warns) add("warn", "humanize", sceneOf(w), strip(w), { fix: "rewrite the line (docs/HUMANIZER.md)" });
  if (report.level === "refuse") add("error", "slop", "-", "slop score over the refuse line", { got: report.score + "/100", limit: "20", fix: "node scripts/humanize.mjs " + slug + " --fix, then rewrite leftovers" });

  // ---- reel.json is what gets rendered: props and vo must match script.json ----
  let stale = false;
  if (reel) for (const rs of reel.scenes || []) {
    const ss = s.scenes.find((x) => x.id === rs.id);
    if (ss && JSON.stringify(ss.props ?? null) !== JSON.stringify(rs.props ?? null)) { stale = true; add("error", "stale", rs.id, "reel.json props differ from script.json", { fix: "npm run tts -- " + slug + " (rewrites reel.json)" }); }
    if (ss && rs.vo !== ss.vo) { stale = true; add("error", "stale", rs.id, "reel.json vo differs from script.json", { fix: "npm run tts -- " + slug }); }
  }
  if (reel && reel.scenes?.length !== s.scenes.length) { stale = true; add("error", "stale", "-", "reel.json has " + (reel.scenes?.length ?? 0) + " scenes, script.json " + s.scenes.length, { fix: "npm run tts -- " + slug }); }

  // ---- timeline: 55 to 70 s, measured like the renderer (src/lib/durations.ts) ----
  const timed = !!reel && reel.scenes?.length === s.scenes.length && reel.scenes.every((x) => x.timing);
  const silent = timed && reel.scenes.some((x) => !x.timing.audio);
  let secs = null;
  if (timed) {
    const fps = reel.format?.fps ?? 30;
    secs = reelSeconds(reel.scenes.map((x) => x.timing.voEnd), fps);
    if (secs < REEL_MIN) add("error", "length", "-", "timeline under the minimum", { got: secs.toFixed(2) + " s", limit: REEL_MIN + " s", fix: "add a beat or a scene (docs/SCRIPT.md)" });
    if (secs > REEL_MAX) add("error", "length", "-", "timeline over the maximum", { got: secs.toFixed(2) + " s", limit: REEL_MAX + " s", fix: "cut a line or a scene (docs/SCRIPT.md)" });
    if (silent) add("warn", "silent", "-", "timing is a silent estimate", { fix: "npm run tts -- " + slug + " for the Kokoro voice before a render" });
  } else add("warn", "no-timing", "-", "no timing for every scene, so length and layout are not checked", { fix: "npm run tts -- " + slug + " (or --silent for an estimate)" });

  // ---- cue words: a visual waiting for a word the narration never says falls back to a fixed time ----
  for (const sc of s.scenes) {
    const said = (sc.vo ?? "").split(/\s+/).map(norm).filter(Boolean);
    const hears = (c) => { const m = norm(c); return !m || said.some((w) => w.includes(m)); };
    const p = sc.props ?? {}, cues = [];
    if (sc.type === "hook" && p.accentCue) cues.push(["accentCue", p.accentCue]);
    if (sc.type === "map") cues.push(["pinCue", p.pinCue ?? (p.focus?.label ?? "").split(",")[0].replace(/\s/g, "")]);
    if (sc.type === "world") { (p.pins ?? []).forEach((x, i) => cues.push(["pins[" + i + "].cue", x.cue ?? x.label])); if (p.scatterCue) cues.push(["scatterCue", p.scatterCue]); if (p.camCue) cues.push(["camCue", p.camCue]); }
    if (sc.type === "clipping") { cues.push(["highlightCue", p.highlightCue ?? p.highlight]); if (p.stamp) cues.push(["stampCue", p.stampCue ?? String(p.stamp).split(" ").pop()]); }
    if (sc.type === "list") (p.items ?? []).forEach((x, i) => { cues.push(["items[" + i + "].cue", x.cue ?? x.big]); if (x.fate) cues.push(["items[" + i + "].fateCue", x.fateCue]); });
    if (sc.type === "text" || sc.type === "cutout") (p.lines ?? []).forEach((l, i) => cues.push(["line " + (i + 1) + " cue", p.cues?.[i] ?? l.split(" ")[0]]));
    if (sc.type === "cutout" && p.stamp) cues.push(["stamp.cue", p.stamp.cue]);
    for (const [k, c] of cues) {
      if (c === undefined) add("warn", "cue", sc.id, k + " is not set, so it fires at a fixed time", { fix: "set it to a word of the narration" });
      else if (!hears(c)) add("warn", "cue", sc.id, k + " \"" + c + "\" is never said, so it fires at a fixed time", { fix: "use a word the narration says" });
    }
    if (sc.type === "clipping" && !/recreation|illustration|paraphrase/i.test([p.source, p.note].join(" "))) add("warn", "clip-label", sc.id, "clipping is not labelled as a recreation", { fix: "say recreation in source or note, unless it is a verbatim quote you checked (docs/SOURCES.md)" });
  }

  // ---- stickers: cut-paper file, licence record, inside the frame (docs/ASSETS.md) ----
  const regPath = path.join(root, "assets", "cutouts.json");
  const reg = fs.existsSync(regPath) ? JSON.parse(fs.readFileSync(regPath, "utf8")) : {};
  for (const sc of s.scenes) for (const c of [...(sc.props?.cutouts ?? []), ...(sc.props?.figures ?? [])]) {
    const src = String(c.src ?? ""), file = src.startsWith("cutouts/") ? src.replace("cutouts/", "cutouts-cutpaper-art/") : src;
    const png = path.join(root, "public", file), name = path.basename(src, ".png"), rec = reg[name];
    if (!fs.existsSync(png)) add("error", "sticker-file", sc.id, "sticker " + src + " has no cut-paper file public/" + file, { fix: "scripts/make-cutpaper-stickers.py or scripts/cutout-photo.py" });
    if (!rec) add("error", "sticker-licence", sc.id, "sticker " + name + " has no licence record", { fix: "add it to assets/cutouts.json (docs/ASSETS.md)" });
    else if (!LICENCES.includes(rec.license)) add("error", "sticker-licence", sc.id, "sticker " + name + " licence " + rec.license + " is not allowed", { fix: "one of " + LICENCES.join(", ") });
    else if (rec.license === "ai-generated" && !aiNoteOk(rec)) add("error", "sticker-licence", sc.id, "ai-generated sticker " + name + " note lacks tool, date or prompt file", { fix: "note 'tool: <generator>, YYYY-MM-DD, prompt: assets/prompts/" + name + ".txt'" });
    // inside the 1080x1920 frame (PNG size from its header; the drop-in jitter is a few px, so allow 10)
    if (fs.existsSync(png) && typeof c.x === "number" && typeof c.y === "number" && typeof c.w === "number") {
      const hd = fs.readFileSync(png).subarray(16, 24), h = c.w * hd.readUInt32BE(4) / hd.readUInt32BE(0);
      if (c.x < -10 || c.y < -10 || c.x + c.w > 1090 || c.y + h > 1930) add("warn", "sticker-off", sc.id, "sticker " + name + " hangs off the frame", { got: "x " + c.x + " to " + Math.round(c.x + c.w) + ", y " + c.y + " to " + Math.round(c.y + h), limit: "1080x1920 (10 px slack)", fix: "move or shrink it" });
    }
  }

  // ---- storyboard: every scene has a row in content/<slug>/storyboard.md; test and archived reels have none ----
  if (!archived) {
    const sb = path.join(root, "content", slug, "storyboard.md");
    if (!fs.existsSync(sb)) add("warn", "storyboard", "-", "no content/" + slug + "/storyboard.md", { fix: "write it, one row per scene (docs/ANALYSIS.md)" });
    else {
      const rows = new Set(fs.readFileSync(sb, "utf8").split("\n").filter((l) => l.startsWith("|")).flatMap((l) => l.split("|").slice(1, 3).map((c) => c.trim())));
      for (const sc of s.scenes) if (!rows.has(sc.id)) add("warn", "storyboard", sc.id, "scene has no row in storyboard.md", { fix: "add its row (scene id in the first or second column)" });
    }
  }

  // ---- spoken text: symbols or letter-digit mixes left after pronounce.py ----
  let spoken = null;
  try { spoken = spokenText(s); } catch (e) { add("warn", "pron-raw", "-", "could not run scripts/pronounce.py: " + String(e.message).split("\n")[0], { fix: "python3 scripts/pronounce.py --self-test" }); }
  if (spoken) for (const sc of s.scenes) { const raw = rawSpoken(spoken[sc.id] ?? []); if (raw.length) add("warn", "pron-raw", sc.id, "Kokoro gets " + raw.map((w) => "\"" + w + "\"").join(", ") + " as written", { got: raw.join(" "), limit: "plain words and numbers", fix: "spell it out in vo or add it to script.pronounce" }); }

  // ---- pronunciation by ear: content/<slug>/asr.json from npm run tts (scripts/asr-check.py) ----
  if (timed && !silent) {
    const ap = path.join(root, "content", slug, "asr.json"), tp = path.join(root, "content", slug, "timing.json");
    const asr = fs.existsSync(ap) ? JSON.parse(fs.readFileSync(ap, "utf8")) : null;
    const ver = (fs.readFileSync(path.join(root, "scripts", "asr-check.py"), "utf8").match(/^VERSION = "([^"]+)"/m) ?? [])[1];
    const tm = fs.existsSync(tp) ? JSON.parse(fs.readFileSync(tp, "utf8")) : { scenes: {} };
    const missing = s.scenes.filter((sc) => { const e = asr?.scenes?.[sc.id], t = tm.scenes?.[sc.id]; return !e || !t || e.hash !== t.hash; }).map((x) => x.id);
    if (missing.length) add("warn", "asr-missing", missing.length === s.scenes.length ? "-" : missing.join(","), "no pronunciation check for the current audio", { fix: "npm run asr -- " + slug + " (about 15 s)" });
    else if (asr.compare !== ver) add("warn", "asr-missing", "-", "asr.json was compared with older rules (v" + asr.compare + ", now v" + ver + ")", { fix: "npm run asr -- " + slug + " --compare-only" });
    if (asr) for (const sc of s.scenes) for (const x of asr.scenes?.[sc.id]?.issues ?? []) if (!missing.includes(sc.id)) add("warn", "pron-asr", sc.id, "\"" + x.words + "\" heard as \"" + x.heard + "\"", { got: "\"" + x.spoken + "\" heard \"" + x.heard + "\" (sound " + x.score + ")", limit: "0.6", fix: "listen to the scene; respell in script.pronounce, re-run tts" });
  }

  // ---- layout model ----
  if (timed && !stale) {
    const { layoutCheck } = await import("./layout-check.mjs");
    for (const x of layoutCheck(reel)) if (x.level !== "note") F.push({ level: x.level, code: x.kind, scene: x.scene, msg: x.msg, f: x.f, got: x.got, limit: x.limit, fix: x.fix });
  }

  // ---- pixels (optional, renders stills) ----
  if (opts.pixels) {
    if (!timed || stale) add("warn", "pixels", "-", "pixel pass skipped: no current timing", { fix: "npm run tts -- " + slug });
    else { const { visualCheck } = await import("./visual-check.mjs"); for (const x of await visualCheck(reel, { slug })) F.push(x); }
  }

  if (archived) for (const x of F) if (x.level === "error") { x.level = "warn"; x.downgraded = true; }
  return { slug, status: s.status ?? "live", seconds: secs, findings: F };
}

export function formatFinding(x) {
  const lv = x.level === "error" ? "ERR " : x.level === "warn" ? "WARN" : "NOTE";
  const where = x.scene + (x.f !== undefined ? " f" + x.f : "");
  const meas = x.got !== undefined ? "got " + x.got + (x.limit !== undefined ? " vs " + x.limit : "") : x.msg;
  return lv + " " + x.code + " " + where + " " + meas + (x.fix ? " > " + x.fix : "");
}

export function summary(res) {
  const e = res.findings.filter((x) => x.level === "error").length, w = res.findings.filter((x) => x.level === "warn").length;
  return "validate " + res.slug + " (" + res.status + (res.seconds ? ", " + res.seconds.toFixed(1) + " s" : "") + "): " + e + " error(s), " + w + " warning(s)" + (e ? ". Fix every error, then re-run" : w ? ". Fix or justify each warning" : ". Clean");
}

if (process.argv[1] && /validate(-script)?\.mjs$/.test(process.argv[1])) {
  const a = process.argv.slice(2), slug = a.find((x) => !x.startsWith("--"));
  if (!slug) { console.error("usage: npm run validate -- <slug> [--json] [--pixels] [--verbose]"); process.exit(1); }
  const res = await validate(slug, { pixels: a.includes("--pixels") });
  if (a.includes("--json")) console.log(JSON.stringify({ ...res, counts: { error: res.findings.filter((x) => x.level === "error").length, warn: res.findings.filter((x) => x.level === "warn").length } }, null, 1));
  else {
    for (const x of res.findings) { console.log(formatFinding(x)); if (a.includes("--verbose") && x.got !== undefined) console.log("     " + x.msg); }
    console.log(summary(res));
  }
  process.exit(res.findings.some((x) => x.level === "error") ? 1 : 0);
}
