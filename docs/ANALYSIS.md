# Analysis before and after render

How to check a reel so a video render rarely has to be redone. One full render takes about 19 minutes, a still takes seconds. So the check before render is strict, and the check after render is short.

Written 17 Dec 2026. AGENTS.md says when to run the gate; this file has the checklist, the gate's codes and the detail.

Two facts to keep in mind:

- The storyboard takes one still per scene at 68% of the scene. A stamp that slams late, or a caption that sits on a title, can be missed there. That is why the late stills and the slam stills below exist.

## Scene timing, and how to hit one frame with a still

Everything below uses the timeline from src/lib/durations.ts, the same numbers the renderer uses.

- A scene lasts 0.2 s lead + voEnd + 0.25 s tail, at least 1.8 s, rounded up to whole frames: sceneFrames = ceil(max(1.8, 0.2 + voEnd + 0.25) * fps). voEnd is timing.voEnd of that scene in content/<slug>/reel.json.
- A scene starts at the sum of the frames of the scenes before it. The reel length is the sum of all scene frames, divided by fps.
- Word times in timing.json and reel.json count from the start of the scene's voice, which starts 0.2 s into the scene. A word at start s is at scene frame round((s + 0.2) * fps).

render.mjs takes a still by position inside the scene: node scripts/render.mjs <slug> --stills=<id>@<pos> renders frame sceneStart + floor(sceneFrames * pos) and writes out/<slug>-<id>.png. To land on scene frame k, use pos = (k + 0.5) / sceneFrames.

### Stamp slam frame

A cutout stamp slams with scale(2.2 - 1.2 * st) (src/scenes/index.tsx). A clipping stamp slams with scale(1.9 - 0.9 * st) around its bottom centre (src/components/Clipping.tsx, since 17 Dec 2026). st is a spring that starts at 0 when the stamp is cued.

- The stamp is invisible on the first two frames (it shows only once st > 0.02). The first visible pose is scene frame stampAt + 2, at about 1.84x for a cutout stamp and about 1.63x for a clipping stamp. That is the largest size you can see, so that is the slam peak frame to check.
- The stamp has settled by about stampAt + 16.
- stampAt for a cutout stamp: the scene frame of the word props.stamp.cue (cueFrame, fallback 3 s).
- stampAt for a clipping stamp: the scene frame of props.stampCue, or of the last word of the stamp text (fallback 5 s).
- A cue word matches the first narration word that contains it, letters and digits only, case ignored.

Worked example, reel at (30 fps):

| scene | type | scene start | scene frames | stamp cue | stampAt | slam peak (global frame) | still to take |
|---|---|---|---|---|---|---|---|
| shop | clipping | 158 | 160 | each | 146 | 306 (10.20 s) | shop@0.928 |
| typewriter | cutout | 621 | 174 | typewriters | 119 | 742 (24.73 s) | typewriter@0.698 |
| pick | cutout | 1087 | 299 | meant | 271 | 1360 (45.33 s) | pick@0.915 |
| first | cutout | 1386 | 265 | sitting | 70 | 1458 (48.60 s) | first@0.274 |

The stamps section of out/<slug>-analysis.txt from npm run analyze -- <slug> lists scene, cue, stampAt, peak frame and settled frame for a reel that already has a video. Before a video exists, compute with the rules above.

If stampAt + 2 is past the end of the scene, the scene ends before the stamp shows. If stampAt + 16 is past the end, the stamp never settles inside its scene, as with at shop.

## Before render: the gate, then the eye

Go in this order. Do not start a video render while an error is left.

1. Topic and sources (manual). One question, 4 to 6 beats, each beat a picture this repo can draw (docs/SCRIPT.md section 2). Each claim has two independent sources in docs/SOURCES.md. A disputed fact stays disputed in narration and on screen. When sources disagree on a number or date, say only what they share (the year, a rounded "about") and note it in the storyboard.
2. Script and storyboard. Only content/<slug>/script.json is edited. content/<slug>/storyboard.md has one row per scene (the gate checks the ids) and matches the script, including sticker and stamp positions and removed chips (FIX-RULES 3).
3. Voice. npm run tts -- <slug> (Kokoro audio, word timing, reel.json, then the pronunciation check by ear into asr.json). After a vo or pronounce change run it again.
4. Gate. npm run validate -- <slug>. Fix every ERR line. Fix every WARN line, or explain it in the storyboard when it is a true finding you keep (the kept ones per reel are listed under Reel status in AGENTS.md). Add --pixels (or npm run visual -- <slug>) once the layout is final, for any reel with a cutout stamp, and whenever a stamp or what lies under it moves.
5. After a change in src/ or scripts/: npx tsc --noEmit and npm run selftest (layout, lint, pronounce, asr); npm run visual:selftest after a change to the pixel pass or the stamp model. A src/ layout change also updates the model in scripts/layout-check.mjs.
6. Eye, only what the gate cannot judge (npm run keyframes -- <slug>, one sheet of exact frames):
    - each picture reads at a glance and fits the line it illustrates; no two scenes in a row share a picture idea;
    - a sticker subject without a "subject" box in assets/cutouts.json (a face, a hand, a key detail) is not covered by a stamp or a chip; add the box so the gate checks it next time;
    - a pron-asr warning, and any name or number the recogniser cannot know: listen to that scene;
    - every rule in docs/FIX-RULES.md, including the fixed ones, still holds on the stills.

Only when all pass, and only when the user asks for the video: node scripts/render.mjs <slug> (it runs the same gate first and refuses on errors).

## The gate: what npm run validate checks

One line per finding: LEVEL code scene f<scene frame> got <measured> vs <limit> > fix. --json for machines, --verbose for the full message. Exit 1 on any error. A test or archived reel gets warnings instead of errors. Runtime about 0.3 to 0.5 s per reel (the pixel pass adds 5 to 8 s; asr.json is read, never made here). Thresholds and their evidence sit next to each constant in the scripts; the fixtures are in test/layout, test/visual and test/asr.

| code | level | what |
|---|---|---|
| dup-id, bad-type, no-vo, backdrop, voice | error | script structure, backdrop names, Kokoro as the only voice |
| dash, humanize, slop | error, warn | humanizer (docs/HUMANIZER.md): dash punctuation, AI phrasing, slop at 20 or more |
| stale | error | reel.json props or vo differ from script.json |
| length, silent, no-timing | error, warn | timeline 55 to 70 s after the real voice |
| cue, clip-label | warn | a cue word the narration never says; a clipping not labelled as a recreation |
| sticker-file, sticker-licence, sticker-off | error, warn | cut-paper file, licence record (docs/ASSETS.md), inside the frame |
| storyboard | warn | storyboard.md missing or without a row for a scene |
| pron-raw | warn | a symbol or letter-digit mix left in the spoken text after pronounce.py |
| asr-missing, pron-asr | warn | no current asr.json; a script word the recogniser heard as something else (scripts/asr-check.py) |
| stamp-caption, stamp-subject, stamp-paper, stamp-text, stamp-headline, stamp-frame | error | a stamp under a caption, on a sticker subject, off its paper, on clipping text, under the headline, off the frame |
| stamp-dark, stamp-busy, stamp-safe | warn | stamp on dark or busy mixed sticker paper; stamp letters in the safe zone |
| title-caption, title-side, sub-caption, sub-repeat, sticker-title, headline-sticker | error, warn | hook title, sub chip and hook sticker |
| caption-wide | error | one caption word wider than the 940 px row |
| sticker-caption, text-caption, card-caption, clip-caption, card-top | error, warn | stickers, text lines, list and chart cards, clipping card against captions and the top safe zone |
| headline-side, footer-side | warn | a headline row or footer wider than the side safe zones |
| map-camera, map-clip, map-overlap, map-caption, map-side, tag-side | error, warn | maps: camera range, labels cut by the map edge, labels on each other or under captions, side safe zone, tag width |
| list-fit, chart-fit | error, warn | list card text and chart title, labels and values that do not fit |
| empty-stage, static | warn | only the backdrop on screen for over 90 frames; nothing new for over 210 frames |
| late-cue | warn | a stamp, fate, tag, bar, pin, typed body, highlight, scatter or figure that lands under 20 frames before the cut |
| stamp-busy-px, stamp-dark-px | warn | --pixels only: real rendered pixels under the stamp letters just before it lands |

What it cannot see: whether a picture fits the line, a sticker subject without a box, stress or a slightly off vowel, a name the recogniser does not know, a year read digit by digit when the recogniser itself writes digits (the number pass helps, it is not proof).

### Measuring by hand (rarely needed)

When a finding needs a second look, measure on a still taken at the finding's frame (pos = (f + 0.5) / sceneFrames, see above). Stamp box at the slam peak: settled top T and bottom B with tilt, centre cy = (T + B) / 2, half height h = (B - T) / 2, the 2.2x box reaches cy + 2.2 h; it must end above y 1378 (a wrapped caption reaches about y 1238). Measure on the still, not from props, because the camera push scales the scene a little.

## After render: short checklist

Run the helper:

    npm run analyze -- <slug>

It reads out/<slug>.mp4 (or --video=<path>), runs ffprobe and volumedetect, compares the duration with the timeline from content/<slug>/reel.json, pulls frames from the video and writes:

- out/<slug>-analysis.jpg: contact sheet with labels (scene, kind, frame, seconds)
- out/<slug>-analysis/: the single frames
- out/<slug>-analysis.txt: the report

It exits with 1 when a technical check fails. It never renders.

Frames it takes: every stamp slam peak (stampAt + 2) and settled pose (stampAt + 16), the first and last frame of every caption, and the middle of the hook. A caption is one chunk of the caption logic in src/components/Captions.tsx: up to 3 words or 22 characters, broken after . , ! ?.

Then:

1. Technical report. Pass: 1080x1920, 30 fps, H.264 video, AAC audio at 48 kHz, duration within about 0.1 s of the timeline printed by npm run check.
2. Volume. Pass: max at or below about -0.5 dB. Note: mean more than about 3 dB away from -16 dB. Reference: at.mp4 mean -16.8 dB, max -0.8 dB.
3. Contact sheet. Open out/<slug>-analysis.jpg and look at every cell:
   - slam cells: stamp clear of captions, clear of the sticker subject, on its paper
   - caption cells: caption readable, not covering a title, stamp, label or sticker subject
   - hook cells: title ends above the captions
   - scene starts: the sheet wipe covers the first 14 frames of every scene after the first, so an early caption there can be hidden for a moment
4. Listen. Play the video with sound. Pass: every word is pronounced as intended, @ is spoken "at" while captions keep @, years and names are right, no clipped or missing scene audio, music stays under the voice.
5. Record. Every finding goes into docs/FIX-RULES.md as problem, fix, rule. Also update content/<slug>/storyboard.md if a layout prop changes.

Manual commands, the same ones the helper runs:

    ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate,sample_rate,nb_frames,duration:format=duration -of compact out/<slug>.mp4
    ffmpeg -hide_banner -nostats -i out/<slug>.mp4 -af volumedetect -vn -f null -
    ffmpeg -v error -y -i out/<slug>.mp4 -vf "select=eq(n\,742)" -frames:v 1 /tmp/<slug>-f742.png

### Blocks delivery or only a note

Blocks delivery:
- wrong size, fps, codec or sample rate, or no audio
- duration more than about 0.1 s away from the timeline (often an old video of an older script)
- clipping: max above about -0.5 dB
- a caption, stamp or title covering text or the subject of a sticker, a stamp off its paper, anything unreadable
- a wrong pronunciation of a key word, symbol, year or name
- an open issue in docs/FIX-RULES.md that is still visible

Only a note:
- mean volume off from about -16 dB without clipping
- small cosmetic things that leave every word and subject readable
- a check warning that was explained in the storyboard

Tested 17 Dec 2026: npm run analyze -- at passes the technical checks (69.367 s, 2081 frames, timeline 69.37 s, mean -16.8 dB, max -0.8 dB, 164 frames on the sheet) and the sheet shows the three open at issues. npm run analyze -- ok2 fails on duration: out/ok2.mp4 is an older 42.87 s, 1286 frame video, while the ok2 timeline is 67.57 s.

## When to redo which step

| change | redo |
|---|---|
| narration text (vo) | tts, validate, keyframes |
| layout prop only (position, size, text on screen) | tts (rewrites reel.json, unchanged scenes are cached), storyboard.md, validate (--pixels if a stamp moved), keyframes of the changed scene |
| pronounce map | tts, validate (pron-raw, pron-asr), listen after render |
| sticker added | licence record and subject box in assets/cutouts.json, validate --pixels, keyframes |
| engine fix in src/ | layout model in scripts/layout-check.mjs, tsc, npm run selftest, validate and keyframes of every reel that uses the changed part |
| after a video render | npm run analyze, contact sheet, listen, FIX-RULES |
| a problem found after render | fix it, redo the before render steps for the changed part, and render again only when the user asks |
