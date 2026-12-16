# Image prompts for AI generators

Ready-to-use prompts for agents that make new pictures with an AI image generator. The look itself is defined in docs/STYLES.md, the backdrops in docs/BACKDROPS.md, and faces and licences in docs/ASSETS.md. This file turns those rules into prompts and gives the steps after generation.

## 1. AI generation or the code paths

All paper visuals in this repo are made by code. Use the code first and generate only when the code cannot give you the picture.

| you need | use first | AI generation |
|---|---|---|
| paper fibre, grain | public/textures/ (scripts/make-textures.py, scripts/make-cutpaper-stickers.py) | only for a new texture the code does not have (template d) |
| backdrops | src/cutpaper/Backdrops.tsx draws all six | never a full backdrop. Only a single extra scene element as a sticker (template c) |
| demo objects (button, dresses, razor, magazine, newspaper, gentleman) | scripts/make-cutouts.py | not needed |
| at reel objects (keycap, envelope, terminal) | scripts/make-at-stickers.py | not needed |
| a new simple object | draw it with code on green if it is simple shapes, then cut it like the at stickers | fine for an object that is hard to draw with code (template a) |
| a generic person | the gentleman drawing | fine as a cut-paper illustration with no likeness of a real person (template b) |
| a real person's face | a licensed photo through scripts/cutout-photo.py in portrait mode (docs/ASSETS.md) | never |

### Forbidden
- No fake photos of real people, and no AI likeness of a real person in any style. A real face comes only from a licensed photo, cut into paper by the portrait path (scripts/cutpaper_portrait.py).
- No logos, brand marks, trademarks or copyrighted characters.
- No text inside the image: no words, letters, numbers, labels, signatures or watermarks. All on-screen text is rendered by Remotion with the repo fonts. The one exception is a symbol that is the subject itself, like the @ on the at keycap; ask before adding one.
- Only one look. No other art style, no photo realism, no 3D render, no painterly or vector-gloss look.
- No green or green-tinted parts on the subject, because the green key removes them.

## 2. House palette and material

Use these colours only. Exact values from src/cutpaper/CutPaper.tsx and the CP table in scripts/make-cutpaper-stickers.py.

| name | hex | use in prompts |
|---|---|---|
| dusty blue | #556F86 | night base, blue pieces |
| dusty blue light | #7892A3 | far skyline, light blue pieces |
| pale dusty blue | #9CB0B9 | hills sky |
| khaki | #A3926A | kraft desk, khaki pieces |
| light khaki | #C3B189 | city sky |
| dark khaki | #8A7A55 | khaki shade |
| slate teal | #44646B | text bands, caption chips, teal pieces |
| slate teal mid | #5B7A7C | map sea |
| dark teal | #38545B | teal shade |
| sage green | #8F977E | sage pieces, hills |
| light sage | #AAB197 | interior wall |
| cream | #E7D6BC | paper, land, light pieces |
| cream light | #F1E6D2 | lighter paper, collars |
| coral | #C9573C | accent only, one or two small parts |
| ink | #1D2A33 | small dark details |
| mustard | #DCBD62 | winner card, map tag, chart circle |
| skin paper | #D0AC8F | faces and hands of figures |
| hair paper | #ACA496 | grey hair |

Material words to keep in every prompt: flat matte construction paper, slightly irregular scissor-cut edges, a thin lighter cut rim along each edge, fine paper fibre grain on every face, soft drop shadows between stacked paper layers, flat shapes, no gradients, no 3D render, no photo realism.

## 3. Templates

Copy a template and fill the placeholders in angle brackets. If the generator has no separate negative prompt field, add the negative prompt to the end as "Do not include: ...". Save the final prompt text to assets/prompts/<name>.txt, because the licence record points to that file.

If the generator accepts reference images, attach one or two existing stickers from public/cutouts-cutpaper-art/ (for example at_terminal.png and at_keycap.png). In the test below this made the result much flatter and closer to the house stickers.

### (a) Single object sticker on chroma green

Background green: pure chroma green #00FF00. This is the default key colour of scripts/chromakey.py, which scripts/cutout-photo.py --mask green uses, and the plate colour of the demo drawings in assets/green/. The key removes pixels close to #00FF00 and any pixel where green clearly dominates (green channel more than 40 above the other two and above 150). A generator rarely paints exactly #00FF00, so asking for it keeps the background inside that range. The house colours are far from it: sage #8F977E is only slightly greener than its red and blue, so it stays.

Size: 1:1, about 1024 px. Use 4:3 or 3:4 only for a clearly wide or tall object.

Prompt:
~~~text
Flat cut-paper collage sticker of a single <object>, <view, e.g. straight front view>, like shapes cut from matte construction paper with scissors and glued on top of each other. Simple and bold, a few large shapes, no small details. Colours only from this palette: <2 to 4 house colours with hex, e.g. khaki #A3926A, cream #E7D6BC, slate teal #44646B>, ink #1D2A33 only for small dark details, coral #C9573C only as one small accent. Each paper shape is one solid flat colour with fine paper fibre grain, slightly irregular scissor-cut edges and a thin lighter cut rim, with soft drop shadows between the stacked layers. No perspective, no gradients, no shading, no highlights, no 3D render, no photo realism. Centered, with a wide empty margin on all sides. The background is a perfectly flat, uniform, solid chroma key green #00FF00 filling the whole frame, with no shadow cast on it. No text, no letters, no numbers, no logo, no watermark.
~~~

Negative prompt:
~~~text
text, letters, numbers, words, label, signature, watermark, logo, brand, gradient, shading, glossy, plastic, 3D render, CGI, perspective, depth of field, photo, photorealistic, outline drawing, cartoon ink lines, green object, green tint, shadow on background, textured background, vignette, frame, border, multiple objects
~~~

Example, at reel, typewriter (the at typewriter scene):
~~~text
Flat cut-paper collage sticker of a single vintage manual typewriter, straight front view, like shapes cut from matte construction paper with scissors and glued on top of each other. Simple and bold, a few large shapes, no small details. Colours only from this palette: khaki #A3926A body, cream #E7D6BC sheet of paper in the carriage, slate teal #44646B keyboard block with plain round dusty blue #7892A3 keys with no letters, ink #1D2A33 only for small dark details, coral #C9573C only as one small round knob. Each paper shape is one solid flat colour with fine paper fibre grain, slightly irregular scissor-cut edges and a thin lighter cut rim, with soft drop shadows between the stacked layers. No perspective, no gradients, no shading, no highlights, no 3D render, no photo realism. Centered, with a wide empty margin on all sides. The background is a perfectly flat, uniform, solid chroma key green #00FF00 filling the whole frame, with no shadow cast on it. No text, no letters, no numbers, no logo, no watermark.
~~~

Example, at reel, envelope (the at hook sticker):
~~~text
Flat cut-paper collage sticker of a single closed paper envelope seen from the back, straight front view, like shapes cut from matte construction paper with scissors and glued on top of each other. Simple and bold, a few large shapes, no small details. Colours only from this palette: cream #E7D6BC envelope, light cream #F1E6D2 flap, khaki #A3926A fold lines as thin paper strips, one small coral #C9573C round seal in the middle. Each paper shape is one solid flat colour with fine paper fibre grain, slightly irregular scissor-cut edges and a thin lighter cut rim, with soft drop shadows between the stacked layers. No perspective, no gradients, no shading, no highlights, no 3D render, no photo realism. Centered, with a wide empty margin on all sides. The background is a perfectly flat, uniform, solid chroma key green #00FF00 filling the whole frame, with no shadow cast on it. No text, no letters, no numbers, no stamp markings, no logo, no watermark.
~~~

### (b) Historical figure or generic person as a cut-paper illustration

Only for generic people or a period figure that must not look like the real person. For a real face use a licensed photo and the portrait path instead (docs/ASSETS.md). Say in the prompt that it is a generic figure, and never put a real person's name in the prompt. Do not caption the result as a real person.

Size: 3:4, about 900 px wide.

Prompt:
~~~text
Flat cut-paper collage sticker of a generic <period and role, e.g. 1830s gentleman>, <full figure or head and shoulders>, straight front view, a made-up fictional person with simple friendly cut-paper features, not a likeness of any real person. Built from a few stacked shapes of matte construction paper: skin paper #D0AC8F face and hands, <coat colour, e.g. slate teal #44646B> coat, light cream #F1E6D2 shirt and collar, <hair, e.g. hair paper #ACA496> hair, ink #1D2A33 small dot eyes and brows, coral #C9573C only as one small accent such as a cravat or hat band. Each paper shape is one solid flat colour with fine paper fibre grain, slightly irregular scissor-cut edges and a thin lighter cut rim, with soft drop shadows between the stacked layers. No gradients, no shading, no 3D render, no photo realism, no detailed facial features. Centered, with a wide empty margin on all sides. The background is a perfectly flat, uniform, solid chroma key green #00FF00 filling the whole frame, with no shadow cast on it. No text, no letters, no logo, no watermark.
~~~

Negative prompt:
~~~text
portrait of a real person, celebrity, recognisable likeness, photograph, photorealistic face, realistic skin, 3D render, anime, cartoon ink outlines, gradient, shading, text, letters, signature, watermark, logo, green clothing, shadow on background, frame
~~~

Example, ok2, generic 1830s gentleman (like the existing gentleman sticker, not a portrait of anyone):
~~~text
Flat cut-paper collage sticker of a generic 1830s gentleman, head and shoulders, straight front view, a made-up fictional person with simple friendly cut-paper features, not a likeness of any real person. Built from a few stacked shapes of matte construction paper: skin paper #D0AC8F face, slate teal #44646B coat, light cream #F1E6D2 shirt and collar, hair paper #ACA496 side whiskers, ink #1D2A33 top hat and small dot eyes, coral #C9573C cravat and hat band. Each paper shape is one solid flat colour with fine paper fibre grain, slightly irregular scissor-cut edges and a thin lighter cut rim, with soft drop shadows between the stacked layers. No gradients, no shading, no 3D render, no photo realism, no detailed facial features. Centered, with a wide empty margin on all sides. The background is a perfectly flat, uniform, solid chroma key green #00FF00 filling the whole frame, with no shadow cast on it. No text, no letters, no logo, no watermark.
~~~

### (c) Backdrop or scene element

Full backdrops are always drawn by code (src/cutpaper/Backdrops.tsx), with depth, parallax and settle-in. Never generate a full background. Generate one extra scene element as a sticker on green, in the colours of the backdrop it will sit on, and place it like any other sticker, inside the frame and clear of the headline chips and the middle content (docs/BACKDROPS.md, docs/ASSETS.md).

| backdrop | base sheet | element colours and pieces |
|---|---|---|
| night | dusty blue #556F86 | crescent moon and clouds in cream, small stars, hill ridges in slate teal and dusty blue light, last ridge coral |
| city | light khaki #C3B189 | coral sun, cream cloud strips, far skyline dusty blue light, near buildings slate teal or khaki with cut-out windows |
| desk | khaki #A3926A | ruled cream sheet with coral margin, dusty blue index card, note cards, cream envelope with coral seal, coral pencil |
| hills | pale dusty blue #9CB0B9 | coral sun, cream clouds, layered sage, teal and khaki hills, cut pines |
| interior | light sage #AAB197 | window with sky, framed picture, cream rail, wainscot, oval rug, potted plant |
| map | slate teal mid #5B7A7C | cream land, cream wave strips, coral dashed route, compass rose |

Size: 1:1, or 4:3 for a wide element.

Prompt:
~~~text
Flat cut-paper collage sticker of a single <scene element, e.g. potted plant>, a small decorative piece for a <backdrop name> cut-paper backdrop, straight front view. Built from a few stacked shapes of matte construction paper in these colours only: <element colours with hex from the table>. Each paper shape is one solid flat colour with fine paper fibre grain, slightly irregular scissor-cut edges and a thin lighter cut rim, with soft drop shadows between the stacked layers. Calm and simple, no small details. No gradients, no shading, no 3D render, no photo realism. Centered, with a wide empty margin on all sides. The background is a perfectly flat, uniform, solid chroma key green #00FF00 filling the whole frame, with no shadow cast on it. No text, no letters, no numbers, no logo, no watermark.
~~~

Negative prompt: the same as template (a), plus "full scene, landscape background, room background".

Example, at reel desk backdrop, coral pencil:
~~~text
Flat cut-paper collage sticker of a single coral pencil lying diagonally, a small decorative piece for a desk cut-paper backdrop, straight front view. Built from a few stacked shapes of matte construction paper in these colours only: coral #C9573C pencil body, cream #E7D6BC sharpened wood tip, ink #1D2A33 small lead point, dusty blue #556F86 end band. Each paper shape is one solid flat colour with fine paper fibre grain, slightly irregular scissor-cut edges and a thin lighter cut rim, with soft drop shadows between the stacked layers. Calm and simple, no small details. No gradients, no shading, no 3D render, no photo realism. Centered, with a wide empty margin on all sides. The background is a perfectly flat, uniform, solid chroma key green #00FF00 filling the whole frame, with no shadow cast on it. No text, no letters, no numbers, no logo, no watermark.
~~~

Example, interior backdrop, potted plant:
~~~text
Flat cut-paper collage sticker of a single potted plant, a small decorative piece for an interior cut-paper backdrop, straight front view. Built from a few stacked shapes of matte construction paper in these colours only: sage green #8F977E and dark teal #38545B leaves, khaki #A3926A pot, cream #E7D6BC pot rim. Each paper shape is one solid flat colour with fine paper fibre grain, slightly irregular scissor-cut edges and a thin lighter cut rim, with soft drop shadows between the stacked layers. Calm and simple, no small details. No gradients, no shading, no 3D render, no photo realism. Centered, with a wide empty margin on all sides. The background is a perfectly flat, uniform, solid chroma key green #00FF00 filling the whole frame, with no shadow cast on it. No text, no letters, no numbers, no logo, no watermark.
~~~

### (d) Texture tile

The shared fibre (public/textures/cutpaper-fibre.png, 1024 px, grey) and grain are already made by code and laid over every paper face. Generate a texture only when a new surface is really needed, and do not replace the shared fibre unless the user asks.

Size: 1:1, 1024 px. No green background: the tile is the whole image.

Prompt:
~~~text
Seamless tileable texture of <surface, e.g. fine construction paper fibre>, flat top-down view, even lighting, subtle and fine detail, low contrast, neutral grey tones so it can be laid over coloured paper, edges tile without seams. No objects, no shadows, no folds, no stains, no text, no watermark.
~~~

Negative prompt:
~~~text
objects, pattern motif, drawing, text, watermark, strong contrast, directional light, shadows, folds, creases, stains, vignette, visible seams, colour cast
~~~

Example, fine paper fibre:
~~~text
Seamless tileable texture of fine construction paper fibre, flat top-down view, even lighting, subtle and fine detail, low contrast, neutral grey tones so it can be laid over coloured paper, edges tile without seams. No objects, no shadows, no folds, no stains, no text, no watermark.
~~~

## 4. After generation

1. Save the generated image as assets/green/<name>.png (convert to PNG if the generator returns JPEG, to avoid JPEG noise at the edge) and the exact prompt as assets/prompts/<name>.txt. Use a new name that is not already in assets/cutouts.json.
2. Check the background before cutting: it must be one flat green with no shadow, and the subject must not touch the image edge.
3. Cut it into paper and record the licence in one step:

~~~bash
.venv-cutout/bin/python3 scripts/cutout-photo.py assets/green/<name>.png <name> --mask green --portrait off \
  --license ai-generated --source "AI generated, assets/green/<name>.png" --author "<generator name>" \
  --note "tool: <generator name>, <YYYY-MM-DD>, prompt: assets/prompts/<name>.txt"
~~~

Use --portrait off for every AI image, including figures, so a drawn face is not rebuilt by the photo portrait path. Add --k <n> to change how many colour clusters the cut uses (default 9).

This writes public/cutouts/<name>.png (keyed, transparent, cream sticker rim), public/cutouts-cutpaper-art/<name>.png (the flat cut-paper version made by stylize_generic, which snaps every colour to the nearest house paper) and the record in assets/cutouts.json. In script.json use cutouts/<name>.png.

Licence: AI images use "license": "ai-generated". The note must name the tool (tool: ...), the date (YYYY-MM-DD) and the prompt file (prompt: ...txt). scripts/cutout-photo.py refuses ai-generated without such a note, and npm run check fails when a reel uses an ai-generated sticker whose note is missing one of the three. The other allowed values stay own, public-domain, cc0, cc-by, cc-by-sa and permission (docs/ASSETS.md). Before using a generator, check that its terms allow this use of its images.

Texture tiles are not keyed. Make the tile grey and seamless, compare it with public/textures/cutpaper-fibre.png, and keep it out of public/textures/ unless the user asks for a new texture.

## 5. Checklist before use

- [ ] Palette: only house colours, coral only as a small accent, no green parts.
- [ ] Material: flat matte paper, fibre grain, cut rim, soft shadows. No gradients, no 3D look, no photo realism.
- [ ] No text, letters, numbers, signature or watermark in the image.
- [ ] No real likeness, no logo, no copyrighted character.
- [ ] Clean key edge: keyed on green with no green fringe or dark halo. Put the keyed PNG on a coral background and look at the outline.
- [ ] Belongs next to the existing stickers: put the cut-paper PNG beside at_keycap.png, at_terminal.png or gentleman.png on a dusty blue #556F86 sheet, at the same height, and compare. Regenerate with a flatter prompt or reference stickers if it looks busier or more 3D.
- [ ] Licence record exists in assets/cutouts.json with ai-generated and a note naming the tool, the date and the prompt file.
- [ ] Look at a still of the scene before using it (docs/ANALYSIS.md).

## 6. Test of template (a), 17 Dec 2026

One typewriter sticker was generated twice and cut with the command above under a temporary name. Nothing was committed.
- First try, without reference images: the generator made a 3D paper model in perspective with many small shaded parts. After the cut, the khaki body turned into skin paper and the shading stayed as blotches. It did not fit.
- Second try, with the wording "flat, straight front view, a few large shapes, one solid colour per shape, no shading" and at_terminal.png and at_keycap.png as reference images: flat, house colours (khaki, cream, teal, light blue), clean cream rim with no green fringe. It fits next to the at stickers. The generator painted the background a darker green (about #339D2F), which the key still removed.
- Template (a) now uses the second wording and suggests reference stickers.
