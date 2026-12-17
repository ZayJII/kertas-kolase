# Content

One folder per reel: `script.json` (the only file you edit), plus generated `timing.json` and `reel.json` (`npm run tts`). A `storyboard.md` per reel is the rough plan (docs/SCRIPT.md). Rules: AGENTS.md.

| slug | status | what it is |
|---|---|---|
| `ok2` | reference demo | "Why do we say OK?", 10 scenes, 67.6 s, inside the 55 to 70 s rule. Source-checked (docs/SOURCES.md). Root.tsx opens it by default in the studio. The local video out/ok2.mp4 is outdated: 42.87 s, from an older version of the script, while the timeline is 67.57 s, and its layout is older than the fixes of 17 Dec 2026. |
| `at` | new reel | "Why is @ in every email address?", 9 scenes, 69.4 s, inside the 55 to 70 s rule. Source-checked (docs/SOURCES.md), own stickers (keycap, terminal, envelope), no real faces. Storyboard in content/at/storyboard.md. Video rendered locally on 16 Dec 2026: out/at.mp4 (69.37 s), now outdated because the layout changed on 17 Dec 2026 (also the hook rows now start inside the side safe zone). |
| `hello` | new reel | "Why do we say hello on the phone?", 9 scenes, 67.6 s, inside the 55 to 70 s rule. Source-checked (docs/SOURCES.md; disputed date and counts said loosely), AI stickers (wall phone, switchboard, prompts in assets/prompts/), no real faces. Validated with stills and key frames on 17 Dec 2026, never rendered. Storyboard in content/hello/storyboard.md. |
| `ok` | archived | v1 of the same topic: 6 scenes, about 38 s, uses N.G. and a paraphrased clipping. Kept to compare with ok2, not for publishing. `render.mjs` refuses a video of it unless `--allow-archived`. |
| `layout-test` | test | every scene type once, silent timing, for layout stills after code changes (`npm run tts -- layout-test --silent`, then `npm run storyboard -- layout-test`). Never published. |

`"status"` in script.json: unset for a normal reel, `archived` or `test` for the two above. For those, the 55 to 70 s rule is a warning in `npm run check` instead of an error.
