# Analysis before and after render

How to check a reel so a video render rarely has to be redone. One full render takes about 19 minutes, a still takes seconds. So the check before render is strict, and the check after render is short.

Written 17 Dec 2026. The condensed checklists are in AGENTS.md; this file has the detail.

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

## Before render: strict checklist

Go in this order. Do not start a video render while any item fails.

1. Topic and sources. The topic passes the fit checks in docs/SCRIPT.md section 2: one question, 4 to 6 beats, each beat has a picture this repo can draw. Each claim has at least two independent sources in docs/SOURCES.md. A disputed fact stays disputed in the narration and on screen (at: the origin of the @ shape). Pass: all of that is written down.

2. Script and storyboard. Only content/<slug>/script.json is edited. content/<slug>/storyboard.md has one row per scene and matches the script, including sticker and stamp positions and removed chips (FIX-RULES 3). Pass: every scene in the script has a row, and no row describes something the script no longer has.

3. npm run check -- <slug>. Pass: exit code 0, slop under 20 (render refuses at 20), no dash punctuation, no "reel.json is stale" error. Warnings about cue words or stickers hanging off the frame are fixed or explained in the storyboard.

4. npx tsc --noEmit and npm run pronounce:test, plus npm run lint:selftest. Pass: all succeed. Needed after any change in src/ or scripts/, and before a render.

5. Voice. npm run tts -- <slug>, then npm run check -- <slug> again. Pass: timeline between 55 and 70 s, measured from the real Kokoro voice, not a silent estimate. Leave room under 70 s (at is 69.37 s). Then print the spoken text with python3 scripts/pronounce.py --script <slug> and read it: @ is spoken "at", years, acronyms and names sound right, and anything Kokoro could misread is in the script pronounce map (docs/TTS.md). If vo text changed, run tts again.

6. Storyboard frames. npm run storyboard -- <slug>, then open out/<slug>-storyboard.jpg. Pass, for every scene: the subject is readable, text is inside the safe zone (220 px top, 380 px bottom, 70 px sides), nothing sits in the caption band (about y 1378 to 1500 for one line, more upward when a caption wraps), map labels stay inside the map, no two scenes in a row share the same picture idea.

7. Late details. For every stamp, winner card, strike, footer or pin that appears late, take node scripts/render.mjs <slug> --stills=<id>@0.95 and look at out/<slug>-<id>.png.

8. Slam peaks. For every stamp, take the slam peak still from the table above (scene frame stampAt + 2), and the settled still at stampAt + 16 if it is inside the scene.

9. Hook with captions. Take a hook still while a caption is on screen, for example node scripts/render.mjs <slug> --stills=hook@0.35 and hook@0.7. Pass: the last line of the title, with its paper backing, ends above y 1378 (FIX-RULES 5).

10. Geometry. `npm run layout -- <slug>` (also run inside npm run check) computes these from reel.json for stamps, the hook title, the sub chip and hook stickers, per frame, with the real slam scale and the caption actually on screen (wrapped rows included), and prints the frame and y values of each finding. Model and limits: the header of scripts/layout-check.mjs. Tested 17 Dec 2026: it finds FIX-RULES 1, 2 and 6 on the fixtures in test/layout/. FIX-RULES 5 (hook title) is now prevented by the hook itself, which shrinks a tall title (src/lib/hookFit.ts), and FIX-RULES 7 (clipping stamp off its paper) by Clipping.tsx. Errors, all blocking: stamp-caption, stamp-subject, title-caption, sub-caption, sticker-title, stamp-paper (clipping stamp, every slam frame from stampAt + 2) and sub-repeat. at and ok2 have no error and no warning. Measure on the stills only what it does not model (maps, lists, cards, footers, unmarked sticker subjects), the same way:
    - Stamp box at 2.2x stays above the caption band. Measure the settled stamp on the still: top T and bottom B of its outer border, including the tilt. Centre cy = (T + B) / 2, half height h = (B - T) / 2. The box at 2.2x reaches cy + 2.2 * h. Pass: cy + 2.2 * h < 1378. Measure on the still, not from props, because the slow camera push scales the scene a little. Example, before the fix: at typewriter "LATE 1800s" settled at about T 1033, B 1276, so the 2.2x box reached about y 1422, inside the caption band. It now sits above the keycap. at pick "@ = AT" settles at about T 897, B 1085 and reaches about y 1198, clear.
    - A stamp never covers the subject of the sticker it labels, at the slam peak or settled (FIX-RULES 6). Before the fix, at typewriter "LATE 1800s" covered the bottom of the @ on the keycap.
    - Nothing hangs off its paper. A clipping stamp stays on the sheet (FIX-RULES 7). Before the fix, at shop "EACH" hung off the ledger. Also look at the slam peak: a clipping stamp must not cover the quote, the note or the source line.
    - A hook sticker is fully visible and not on the title, and no sub chip repeats a caption (FIX-RULES 2).
    - Stickers stay inside the frame (npm run check warns).

11. FIX-RULES. Read docs/FIX-RULES.md and check every rule there against the stills, including the issues marked fixed, which must stay fixed.

Only when all 11 pass, and only when the user asks for the video: node scripts/render.mjs <slug>.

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
| narration text (vo) | check, tts, check again, pronounce script, storyboard, late and slam stills |
| layout prop only (position, size, text on screen) | check (reel.json must not be stale; rerun tts, unchanged scenes are cached), storyboard.md, storyboard, stills of the changed scene |
| pronounce map | tts, pronounce script, listen after render |
| sticker added | licence record in assets/cutouts.json, check, storyboard |
| engine fix in src/ | tsc, lint selftest, storyboard and stills of every reel that uses the changed part (a Clipping.tsx change also affects ok2) |
| after a video render | npm run analyze, contact sheet, listen, FIX-RULES |
| a problem found after render | fix it, redo the before render steps for the changed part, and render again only when the user asks |
