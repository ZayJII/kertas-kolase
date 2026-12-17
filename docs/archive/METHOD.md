> Archive. Not needed for any task. Agents read ../../AGENTS.md only.

# The method behind kertas-kolase

kertas-kolase follows the workflow from a guide on "vox-style" reels (named after the Vox explainer look). The guide and its wording are quoted below as the source; the look in this repo is our own digital cut-paper collage (../STYLES.md), not a copy of Vox. House rules that came later live in ../SCRIPT.md (topic, script, storyboard), ../ASSETS.md (faces and licences), ../HUMANIZER.md and ../TTS.md.

Legend used below:
- **[ARTICLE]** read directly from Naomi Metzger's X Article "how i make vox-style reels with claude (step by step)", posted 16 Nov 2026
  (https://x.com/naometzger/status/2122388352515047680). Read in full on 29 Nov 2026 through the X API
  (`get_posts_by_id` with the `article` field). x.com direct fetch returns 403, so this was the only route.
- **[THREAD]** from her public posts/replies about the same method (found via web search mirrors of her profile).
- **[OWN]** our own research or inference. Not claimed by the article.

Her free guide page (naomimetzger.com/vox-guide) only shows an 8-step outline; the paid "manuscripter" skill kit is not public and we did not see it.

## 1. What the article says [ARTICLE]

Claims: her last two reels had 154k views and 600+ "how??" comments. The article had ~99k impressions and ~3k bookmarks when read.

**Tools she lists:** Claude Code (Opus 5.5, Fable 5.2 optional), yt-dlp (download reference reels), ffmpeg, python 3,
whisper (audio to timed captions), an image-gen tool (Google "nano banana", API key), Fish Audio or ElevenLabs for voice,
royalty-free music (Epidemic Sound), free textures from texturelabs.org, 3 to 5 reference videos, and her paid manuscripter skill (optional).

**The 10 steps:**
1. **Study references first.** Feed tutorials, then reference reels. Skimming grabbed the wrong frames, so she made it go through every reel
   one frame every quarter second and write down the look (pacing, captions, colours, backgrounds, camera moves, how shots change).
   Tip: YouTube descriptions often link editors' project files, which Claude can read without opening After Effects.
   What makes Vox look like Vox, in her words: grain and texture; stop-motion movement, not smooth; things that look cut out and placed in;
   things falling in one at a time. Ask it to identify the font from the references, because "AI-looking" fonts cheapen the result.
2. **Pick your own story.** Do not let the AI choose the topic, or you end up making the same video as everyone else.
3. **Feed real sources, then fact-check** (BBC articles, FBI documents, podcasts, plus the model's own research; she cross-checked in another assistant).
   Prompt: check every fact and give a source for each, then write a 60-second vox-style script: short lines, one idea per line, easy to say out loud.
4. **Use a "project manager" chat.** Chat 1 (PM) never builds. It studies references, writes a short locked brief (story, look rules, never-do list, length,
   only things already approved) and turns notes into a numbered fix list, then writes a handoff message. Chat 2 is a fresh chat that only builds from BRIEF.md and FIXES.md.
5. **Audio before visuals.** Make the voiceover once the script is final (trim the script if too long), pick music, mix a few versions
   (the model cannot hear, so tell it to lower the music), then build scenes to the audio so cuts land.
6. **Plan scenes in layers.** Every scene = background, subject, foreground, then text, texture and grain on top. Layers move at slightly different speeds for depth;
   one flat collage cut apart looks papery. 30 to 60 images in one short video is normal for pro editors. Make a storyboard (one rough frame per scene) before building.
7. **Make the images.** Every person/object on a flat solid green background so cut-outs come out clean. About $0.11 per image, so ~30 images is ~$3.
8. **Start from good, not perfect.** Ask for a low-quality render first (minutes, not half an hour). When a version is liked, keep it and change only what is in the notes
   (otherwise each change rebuilt everything: she ended with 9 versions).
9. **Send all notes at once**, in plain words without timestamps ("in the office bit the arms are floating"), via the PM chat. Use a rule: change only what is on the fix list.
   If stuck, screenshot the scene next to the reference and ask "what's the difference, what's missing?" (the model sees frames, not motion).
10. **Render the final** at full quality, with captions and text inside Instagram's safe zone.

Build prompt she quotes: "read BRIEF.md and FIXES.md. build the whole rough cut in one go. change only what's on the fix list. before you show me, check every frame:
who is this, why are they here, could this really happen? save as a new numbered file, never overwrite older versions."

FAQ numbers: first reel ~1 day / 9 versions; Opus follows steps closely and barely touches usage; Fable better at research and reading references.

## 2. Extra signals from her threads [THREAD]
- Compare the first edit to your references; go through it frame by frame, find where it went wrong or was missed, then render again.
- Ask the model for depth: foreground, background and subject layers.
- Use an MCP for images, music and SFX (one reel cost under $2 end to end).
- Duotone, texture and depth "make all the difference". Newer versions add a full-colour collage look.
- Reels were originally black-and-white (Beethoven reel), colour came later.

## 3. Our own research / inference [OWN]
These are our additions, not claims from the article:
- **Look vocabulary:** cut-paper pieces with scissor-cut edges, lighter rims and soft drop shadows, ransom-note word chips, mustard marker highlights over archival clippings,
  red stamps, map zooms with a pin dropping in, bar charts built from paper strips, halftone dots, and 8 to 12 fps "boiling" grain.
- **Stop-motion = hold poses.** Quantise animation to 8 to 15 fps while the render stays 30 fps, and add tiny seeded wobble per held pose.
  Elements "fall" in with a bouncy spring evaluated on the quantised clock.
- **VO-driven pacing:** take word timestamps from TTS and trigger visual cues (pin drop, highlight swipe, list item) on the spoken word. Scene length = 0.2 s lead + narration length + 0.25 s tail.
- **Replace image generation with code-made paper assets.** No nano banana key, no credit: textures are generated procedurally (`scripts/make-textures.py`),
  maps come from public-domain Census topojson (`us-atlas`), SFX are synthesised.
- **Captions** in the 9:16 safe zone (top ~220 px and bottom ~380 px stay clear), 3 words per chunk, active word on a marker chip.
- **Humanised narration rules** (our own house style): spoken phrasing, varied sentence length, no dashes, no "X isn't Y, it's Z", no tidy triplets, no poetic closer.
  `npm run check -- <slug>` lints some of these.
- **Script JSON as the single source of truth** replaces the PM chat's BRIEF.md/FIXES.md pair for an automated build: the assistant writes `script.json`,
  the pipeline derives timing and props, and revisions are edits to that one file (change only what is on the fix list).

## 4. How this project maps to the steps
| Article step | Here |
|---|---|
| 1 study references | `METHOD.md` look vocabulary; frame-sampling is done by hand (`ffmpeg -vf fps=4`) when you have reference files |
| 2-3 story + facts | topic check and script structure in `../SCRIPT.md`; write `content/<slug>/script.json`; keep sources in `../SOURCES.md` |
| 4 PM chat | the assistant keeps `script.json` as the locked brief; notes become a numbered list applied to it |
| 5 audio first | `npm run tts -- <slug>` (Kokoro, local and free) |
| 6-7 layers + images | storyboard first (`content/<slug>/storyboard.md`, `npm run storyboard`); React components in `src/components`; stickers from code or licensed pictures cut into paper (`../ASSETS.md`) |
| 8-9 low-quality first, batch notes | `node scripts/render.mjs <slug> --draft` and `--stills=` |
| 10 final | `node scripts/render.mjs <slug>` |
