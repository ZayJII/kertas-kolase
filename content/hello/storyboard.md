# Storyboard: hello ("Why do we say hello on the phone?")

Rough plan, one row per scene (docs/SCRIPT.md section 4). 9 scenes, 186 words, timeline 67.60 s after the real Kokoro run (af_heart, speed 1.0).
Check with real frames: `npm run storyboard -- hello` and `npm run keyframes -- hello` (out/hello-keyframes.jpg). Not rendered as a video.

| id | type | backdrop | subject (middle) | foreground / stickers | on-screen text | cue word |
|---|---|---|---|---|---|---|
| hook | hook | interior | title band "WHY DO WE SAY / HELLO?" (auto size 298) | wall phone sticker, lower right, below the captions | no sub chip | ahoy (accent) |
| older | text | interior | kinetic words | | "Older than / the phone.", footer "in print since 1826" | older, phone |
| bell | cutout | interior | wall phone sticker (AI), centred under the headline at y 770 | stamp AHOY! on the tan body of the phone, below the mouthpiece | "Bell's / pick." | alexander, idea, ahoy (stamp) |
| pittsburgh | map | city | US map, pin on Pittsburgh | | label PITTSBURGH 1877, tag "LETTER TO T.B.A. DAVID" | pittsburgh |
| letter | clipping | desk | recreated letter, "Hello!" marked | | RECREATION, 15 AUG 1877, EDISON TO DAVID, quote, stamp NO BELL inside the lower right, note "illustration: wording as quoted by the New York Times, 1992" | wrote (marker), heard (stamp) |
| rivals | list | interior | two cards AHOY! "Bell's pick", HELLO! "Edison's pick" | | LOST on AHOY!, STUCK on HELLO! (winner) | ahoy, hello, lost (both fates) |
| spread | chart | desk | bars 1880: 50 and 1900: 1400 (thousands) | | title US PHONES (THOUSANDS), note "rounded, from US Census counts" | fifty, 1900 |
| girls | cutout | interior | switchboard sticker (AI) at y 780 | stamp HELLO GIRLS on the cream panel, above the cords | "A new / nickname." | operators, called, girls (stamp) |
| outro | text | interior | kinetic words | | "Still / hello.", footer "hello · on the phone since 1877" | bells, nobody |

Notes
- Facts and sources: docs/SOURCES.md. The first print of "hello" (Norwich Courier) is dated 18 Oct 1826 by Wordorigins and NEHS (citing the OED) and 18 Jan 1826 by BBC Culture, so only the year is said.
- Phone counts differ by source (1880: 48 thousand in Historical Statistics, 54,319 in the 1880 Census, about 130,000 in Vox). The narration says "about fifty thousand" and "around 1.4 million" (1900: 1,356 thousand); 1910 is skipped because the sources disagree.
- Bell's "ahoy" is reported by several sources but rests on later accounts, so it is framed as his pick, not a quote. Edison's wording follows the New York Times, 5 Mar 1992; the clipping is labelled RECREATION.
- "Hello girls" is framed only as a nickname (by 1880, Etymonline; cited to 1948 in Green's Dictionary of Slang). The WWI Signal Corps operators are left out.
- Stickers hello_phone and hello_switchboard are AI generated (Grok Bot GenerateImage, 17 Dec 2026), prompts and failed tries in assets/prompts/, licence records in assets/cutouts.json. No real faces.
- "US" is spoken "you ess"; years and "1.4" use the `pronounce` map. Phonemes checked with `pronounce.py --script hello`.
- Stamps blend with multiply, so they sit on light paper (tan phone body, cream switchboard panel), not on the dark cords or handset.
