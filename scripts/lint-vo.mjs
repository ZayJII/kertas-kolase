#!/usr/bin/env node
// Back-compat wrapper. The detector lives in scripts/humanize.mjs.
export { lintVo, analyze, rewrite, analyzeScript } from "./humanize.mjs";
import { spawnSync } from "node:child_process";
import path from "node:path";
if (process.argv.includes("--self-test")) {
  const r = spawnSync(process.execPath, [path.resolve(import.meta.dirname, "humanize.mjs"), "--self-test"], { stdio: "inherit" });
  process.exit(r.status ?? 1);
}
