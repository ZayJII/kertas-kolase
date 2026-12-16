import { Config } from "@remotion/cli/config";
Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(88);
// 1 worker: the target machine has about 1.5 CPU and 6 GB RAM. scripts/render.mjs passes --concurrency (VOX_CONCURRENCY) to override.
Config.setConcurrency(1);
Config.setOverwriteOutput(true);
