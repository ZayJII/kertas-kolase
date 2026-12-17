#!/usr/bin/env node
// Usage: node scripts/render.mjs <slug> [--draft] [--stills=hook,clipping] [--allow-slop] [--allow-duration] [--allow-archived] [--allow-silent] [--allow-stale] [--allow-layout]
//  One look only: the cut-paper collage. Rendering uses 1 worker by default (KK_CONCURRENCY=n to raise it
//  on a bigger machine). Do not run it at the same time as scripts/tts.mjs.
//  video:  out/<slug>.mp4 (full quality 1080x1920; --draft = half-res, crf 30)
//  stills: out/<slug>-<scene>.png (frame at 68% of each named scene, or "all"; use id@0.9 to pick the position)
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { analyzeScript, formatReport, loadReelFor, REFUSE_AT } from "./humanize.mjs";
import { sceneFrames, reelSeconds, REEL_MIN, REEL_MAX } from "../src/lib/durations.ts";

const slug = process.argv[2];
if (!slug) { console.error("usage: render.mjs <slug> [--draft] [--stills=a,b|all] [--allow-slop] [--allow-duration] [--allow-archived] [--allow-silent] [--allow-stale] [--allow-layout]"); process.exit(1); }
const root = path.resolve(import.meta.dirname, "..");
const scriptPath = path.join(root, "content", slug, "script.json");
if (fs.existsSync(scriptPath)) {
  const scriptJson = JSON.parse(fs.readFileSync(scriptPath, "utf8"));
  const reelForCheck = loadReelFor(scriptPath);
  const slop = analyzeScript(scriptJson, { reel: reelForCheck });
  const stale = (reelForCheck?.scenes || []).filter((rs) => { const ss = scriptJson.scenes.find((x) => x.id === rs.id); return ss && JSON.stringify(ss.props ?? null) !== JSON.stringify(rs.props ?? null); }).map((rs) => rs.id);
  if (stale.length && !process.argv.includes("--allow-stale")) {
    console.error("refusing to render: reel.json props differ from script.json in scene(s) " + stale.join(", ") + ". reel.json is what gets rendered; bring it in step (npm run check -- " + slug + ").");
    process.exit(1);
  }
  if (slop.dashErrors.length) {
    console.log(formatReport(slop));
    console.error("refusing to render: dash punctuation in narration or on-screen text:\n  " + slop.dashErrors.join("\n  ") + "\nFix with: node scripts/humanize.mjs " + slug + " --fix (docs/HUMANIZER.md).");
    process.exit(1);
  }
  if (slop.level !== "clean") console.log(formatReport(slop));
  if (slop.level === "refuse" && !process.argv.includes("--allow-slop")) {
    console.error(`refusing to render: slop ${slop.score}/100 is at or above ${REFUSE_AT}. Fix with: node scripts/humanize.mjs ${slug} --fix\nThen rewrite leftover flagged lines (docs/HUMANIZER.md). Pass --allow-slop to override.`);
    process.exit(1);
  }
  if (slop.level === "warn") console.warn(`slop warning ${slop.score}/100 (under the refuse line). Continuing. Use --allow-slop to silence this.`);
}
const props = path.join(root, "content", slug, "reel.json");
const reel = JSON.parse(fs.readFileSync(props, "utf8"));
fs.mkdirSync(path.join(root, "out"), { recursive: true });
const fps = reel.format.fps;
const { BROWSER: _ignored, ...env } = process.env; // a BROWSER env var from the host can point at a browser Remotion can't drive
const run = (args) => execFileSync("npx", ["remotion", ...args], { cwd: root, stdio: "inherit", env });
const stillsArg = process.argv.find((a) => a.startsWith("--stills="));
if (stillsArg) {
  const want = stillsArg.split("=")[1];
  let at = 0;
  for (const s of reel.scenes) {
    const dur = sceneFrames(s.timing.voEnd, fps);
    const pick = want === "all" ? { id: s.id, pos: 0.68 } : want.split(",").map((x) => { const [id, pos] = x.split("@"); return { id, pos: pos ? +pos : 0.68 }; }).find((x) => x.id === s.id);
    if (pick) {
      const frame = at + Math.floor(dur * pick.pos);
      run(["still", "src/index.ts", "Reel", path.join("out", `${slug}-${s.id}.png`), `--props=${props}`, `--frame=${frame}`]);
    }
    at += dur;
  }
} else {
  // video only (stills are always fine): the reel must be finished and inside the 55 to 70 second rule
  const missing = reel.scenes.filter((s) => !s.timing).map((s) => s.id);
  if (missing.length) { console.error("refusing to render: no narration timing for " + missing.join(", ") + ". Run: npm run tts -- " + slug); process.exit(1); }
  const secs = reelSeconds(reel.scenes.map((s) => s.timing.voEnd), fps);
  if ((reel.status === "archived" || reel.status === "test") && !process.argv.includes("--allow-archived")) { console.error("refusing to render: content/" + slug + " is " + reel.status + " (" + (reel.statusNote ?? "see content/README.md") + "). Pass --allow-archived to render it anyway."); process.exit(1); }
  if ((secs < REEL_MIN || secs > REEL_MAX) && !process.argv.includes("--allow-duration")) { console.error("refusing to render: timeline is " + secs.toFixed(2) + " s, the rule is " + REEL_MIN + " to " + REEL_MAX + " s (docs/SCRIPT.md). Pass --allow-duration for a test render."); process.exit(1); }
  if (reel.scenes.some((s) => !s.timing.audio) && !process.argv.includes("--allow-silent")) { console.error("refusing to render: timing is a silent estimate (npm run tts -- " + slug + " --silent). Run npm run tts -- " + slug + " for the Kokoro voice, or pass --allow-silent for a layout test."); process.exit(1); }
  // layout errors (stamp or title under a caption, stamp on a sticker subject, hidden hook sticker or sub) block a video
  const { layoutCheck, formatLayout } = await import("./layout-check.mjs");
  const lay = layoutCheck(reel), layErr = lay.filter((x) => x.level === "error");
  if (lay.length) console.log("layout\n" + formatLayout(lay));
  if (layErr.length && !process.argv.includes("--allow-layout")) { console.error("refusing to render: " + layErr.length + " layout error(s) above (npm run layout -- " + slug + "). Fix the props, or pass --allow-layout for a test render."); process.exit(1); }
  console.log("timeline " + secs.toFixed(2) + " s");
  const draft = process.argv.includes("--draft");
  run(["render", "src/index.ts", "Reel", path.join("out", `${slug}${draft ? "-draft" : ""}.mp4`), `--props=${props}`, `--concurrency=${process.env.KK_CONCURRENCY ?? 1}`, ...(draft ? ["--scale=0.5", "--crf=30"] : ["--crf=20"])]);
}
