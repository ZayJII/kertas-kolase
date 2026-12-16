#!/usr/bin/env node
// Usage: node scripts/render.mjs <slug> [--draft] [--stills=hook,clipping]
//  One look only: the cut-paper collage. Rendering uses 1 worker by default (PCD_CONCURRENCY=n to raise it
//  on a bigger machine). Do not run it at the same time as scripts/tts.mjs.
//  video:  out/<slug>.mp4 (full quality 1080x1920; --draft = half-res, crf 30)
//  stills: out/<slug>-<scene>.png (frame at 68% of each named scene, or "all"; use id@0.9 to pick the position)
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { analyzeScript, formatReport, loadReelFor, REFUSE_AT } from "./humanize.mjs";

const slug = process.argv[2];
if (!slug) { console.error("usage: render.mjs <slug> [--draft] [--stills=a,b|all] [--allow-slop]"); process.exit(1); }
const root = path.resolve(import.meta.dirname, "..");
const scriptPath = path.join(root, "content", slug, "script.json");
if (fs.existsSync(scriptPath)) {
  const scriptJson = JSON.parse(fs.readFileSync(scriptPath, "utf8"));
  const reelForCheck = loadReelFor(scriptPath);
  const slop = analyzeScript(scriptJson, { reel: reelForCheck });
  const stale = (reelForCheck?.scenes || []).filter((rs) => { const ss = scriptJson.scenes.find((x) => x.id === rs.id); return ss && JSON.stringify(ss.props ?? null) !== JSON.stringify(rs.props ?? null); }).map((rs) => rs.id);
  if (stale.length && !process.argv.includes("--allow-slop")) {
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
    const dur = Math.ceil(Math.max(1.8, 0.2 + s.timing.voEnd + 0.25) * fps);
    const pick = want === "all" ? { id: s.id, pos: 0.68 } : want.split(",").map((x) => { const [id, pos] = x.split("@"); return { id, pos: pos ? +pos : 0.68 }; }).find((x) => x.id === s.id);
    if (pick) {
      const frame = at + Math.floor(dur * pick.pos);
      run(["still", "src/index.ts", "Reel", path.join("out", `${slug}-${s.id}.png`), `--props=${props}`, `--frame=${frame}`]);
    }
    at += dur;
  }
} else {
  const draft = process.argv.includes("--draft");
  run(["render", "src/index.ts", "Reel", path.join("out", `${slug}${draft ? "-draft" : ""}.mp4`), `--props=${props}`, `--concurrency=${process.env.PCD_CONCURRENCY ?? 1}`, ...(draft ? ["--scale=0.5", "--crf=30"] : ["--crf=20"])]);
}
