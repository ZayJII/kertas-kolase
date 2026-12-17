# Sources for the demo reels

## ok / ok2 ("Why do we say OK?"): fact check done 29 Nov 2026
Checked against: Grammarphobia (Pat & Stewart, 2008), Dennis Baron "The Web of Language" / OUPblog (2011), History.com "OK enters national vernacular",
and Encyclopedia.com "American English / The story of OK". All four agree on the points used:
- First known print use: Boston Morning Post, 23 March 1839, as "o.k.", a joke abbreviation of the deliberate misspelling "oll korrect" (all correct). (all four)
- Verbatim line, as transcribed by Allen Walker Read (1963-64, American Speech): "...would have the 'contribution box,' et ceteras, o.k.- all correct -and cause the corks to fly, like sparks, upward." The editor was Charles Gordon Greene. (Baron, Grammarphobia)
- It came out of a Boston fad of comic initialisms and misspellings: O.W. "oll wright", K.Y. "know yuse", K.G. "know go/good", O.F.M. "our first men". (Grammarphobia, Baron, Encyclopedia.com)
  v1 of this demo used "N.G. = no go". Encyclopedia.com does list "ng for no go/no good", but the other sources use K.G., so v2 uses O.W. and K.Y. which all sources share.
- 1840: Martin Van Buren, born in Kinderhook NY, nickname "Old Kinderhook"; the pun fed the "O.K. Club" campaign organisation. He lost that election and the word survived. (History.com, Encyclopedia.com)
- "Used everywhere" line is soft on purpose; Baron calls OK a "lexical universal" and "the world's most popular word". Not a precise count.
- 1840 rivals: the Whigs used O.K. against Van Buren's mentor Andrew Jackson, claiming Jackson was such a poor speller that he wrote "O.K." for "all correct" (the New York Morning Herald's editor wrote that Jackson thought "ole kurrek" was the spelling). (History.com "How OK became America's favorite word", Wordorigins.org; checked 16 Dec 2026)
- For more than a century the origin was disputed; guesses included a Choctaw word "okeh" (Woodrow Wilson believed it), Orrin Kendall army biscuits, Aux Cayes and "open key". Allen Walker Read traced it to the Boston Morning Post in a series of articles in American Speech, 1963-64. (History.com, Wordorigins.org, Smithsonian Magazine "How one man discovered the obscure origins of the word OK"; checked 16 Dec 2026)
  ok2 names only two of the guesses (Choctaw word, biscuit brand) and only as guesses that turned out wrong.
- Not used on purpose: the "band of thugs" claim (History.com wording), Wilson's "okeh" story as a fact, and the Apollo "first word on the moon" trivia.
On screen the clipping is labelled RECREATION with the note "illustration: text as transcribed by Allen Walker Read". It is not a scan of the newspaper.
ok2 scene `lost` shows Van Buren as a cut-paper portrait from the public-domain Brady daguerreotype (c. 1855-58, so about 15 years after the 1840 election). The generic gentleman drawing stays in the sticker set; it is not a portrait of anyone.

## at ("Why is @ in every email address?"): fact check done 16 Dec 2026
Checked against: Smithsonian Magazine "The Accidental History of the @ Symbol" (Allman, Sept 2012), BBC News Magazine "The mystery over the @ sign" (2016), BBC Future "How do you say @ in other languages?" (Chatfield, 2016), World Wide Words "Where it's at" (Quinion), Guinness World Records "First instance of @ (at sign)", Wikipedia "At sign" and "Ray Tomlinson", Today I Found Out "The Origin of the @ Symbol and the First Email Message" (2016, quotes Tomlinson), Internet Hall of Fame "Raymond Tomlinson".
- Before email, @ was a commerce and accounting sign for "at the rate of", e.g. "20 loaves @ 10 cents" = 10 cents each. (BBC Future, BBC News "a business tool", Wikipedia) The shop ledger on screen is labelled RECREATION, "illustration, not a real ledger".
- Where the shape came from is disputed. Theory 1: monks or scribes shortening Latin "ad". (Smithsonian, World Wide Words, Guinness "arguably") Theory 2: a 4 May 1536 letter by the Florentine merchant Francesco Lapi uses @ for an amphora, a jar and unit of wine, found by historian Giorgio Stabile. (Smithsonian, Guinness, Wikipedia, World Wide Words) Wikipedia also lists older shapes (1345 Bulgarian chronicle, 1448 Aragon register), so the reel never calls 1536 the first use and never picks a winner: "people still argue", "some say", "others point to".
- Typewriters: the earliest machines (Sholes 1873) lacked @; it was on some typewriter keyboards from the 1880s, and the Underwood models had it. (World Wide Words, Guinness "1880s", Wikipedia "at least one 1889 model", BBC News "before the end of the 19th Century") Narration: "by the late 1800s, some typewriters gave it its own key."
- 1971: Ray Tomlinson, engineer at BBN (Bolt Beranek and Newman) in Cambridge, Massachusetts, working on ARPANET, an early network. (Smithsonian, Wikipedia, Internet Hall of Fame)
- He wanted messages to reach users on another computer, not just the same machine (SNDMSG + CPYNET). (Wikipedia, Today I Found Out, Smithsonian)
- He picked @ by looking at his keyboard (a Teletype Model 33) for a sign that does not appear in names; it also meant "at". (Today I Found Out, quoting Tomlinson: "@ didn't appear in names"; Smithsonian: "his eyes fell on @"; BBC News: rarely used in computing; Wikipedia)
- First test message went between two computers side by side; he did not keep it and called the test messages "entirely forgettable". (Today I Found Out quote, Wikipedia, BBC News "didn't bother writing it down", Smithsonian "doesn't remember") The often repeated "QWERTYUIOP" is left out on purpose (Wikipedia: often misquoted).
- Names in other languages: Italian chiocciola "snail" (Smithsonian, BBC Future, Wikipedia); Russian sobachka "little dog" (World Wide Words, Wikipedia); Taiwan xiao laoshu "little mouse" (BBC Future, Wikipedia).
- Not used on purpose: Kazakh "moon's ear" (BBC Future) vs "earlobe" (Wikipedia) disagree; German Klammeraffe dropped for map label space; Tomlinson's portrait (no clearly licensed picture checked, so no face).
- "Tomlinson just grabbed the key almost nobody was using": soft wording of "rarely used in computing" (BBC News) and "not used in usernames or in TENEX programming" (Wikipedia).
- Stickers at_keycap, at_terminal, at_envelope: own drawings (scripts/make-at-stickers.py), licence "own" in assets/cutouts.json.

## Stickers from pictures
- `vanburen_brady`: Martin Van Buren, daguerreotype by the Mathew Brady studio, c. 1855-58, public domain, https://commons.wikimedia.org/wiki/File:Martin_Van_Buren_by_Mathew_Brady_c1855-58.jpg, cut into paper by scripts/cutout-photo.py in portrait mode. Used in ok2 scene `lost`. Original kept in assets/originals/.
- Licence records for every sticker: assets/cutouts.json. Rules: docs/ASSETS.md.

- Textures and SFX: generated by scripts in this repo (no external assets).
- Face detector for portrait cut-outs: YuNet (OpenCV Zoo, MIT). Background removal: rembg (MIT), u2net_human_seg.
- Maps: `us-atlas` (US Census boundaries, ISC) and `world-atlas` (Natural Earth, public domain) via topojson.
- Cut-outs: own drawings (`scripts/make-cutouts.py`) chroma-keyed by `scripts/chromakey.py`, plus licensed pictures (above). Music: own code-generated bed (`scripts/make-music.py`).
- Fonts: Google Fonts (OFL): Anton, Special Elite, Playfair Display, Oswald.
- Voice: Kokoro-82M (Apache-2.0), local, no key.

## hello ("Why do we say hello on the phone?"): fact check done 17 Dec 2026
- Bell wanted "ahoy" for answering the phone. Wordorigins.org (Dave Wilton), Etymonline ("hello"), Hagley Museum ("Ahoy, ahoy"), New York Times 5 Mar 1992 (William Grimes, "Great 'Hello' Mystery Is Solved"), Vox (says "reportedly"). Kept as "his own idea", not as a dated quote.
- Edison to T.B.A. David, president of the Central District and Printing Telegraph Company, Pittsburgh, 15 Aug 1877: "Friend David, I don't think we shall need a call bell as Hello! can be heard 10 to 20 feet away. What do you think?" Wording as in the NYT 1992 article, quoted on friendsofthephonograph.org (the NYT page fetch got a 403). Wordorigins gives "I do not think ... What you think?", a transcription variant; Allen Koenigsberg found the letter (Antique Phonograph Monthly). The clipping is a recreation and says so.
- "Hello" is older than the phone: first known print in the Norwich Courier, Connecticut, 1826, mostly as a shout to get attention (Etymonline, Wordorigins). The day is disputed: 18 Oct 1826 (Wordorigins, NEHS citing the OED) vs 18 Jan 1826 (BBC Culture, 2026). Only the year is used.
- 1878 New Haven directory (first exchange opened 28 Jan 1878; list of 50 subscribers dated 21 Feb 1878): calls start with "Hulloa!" and end with "That is all!" NPR (2008), Gizmodo on the Christie's sale; exchange dates from UConn, ConnecticutHistory.org, Smithsonian. The NYT line "What is wanted?" is not used (one source).
- US telephones: 1880 is 48 thousand (Historical Statistics of the US, 1960, series R1) and 54,319 receiving telephones "approximately" (1880 Census, vol. 4); Vox says about 130,000. 1900 is 1,356 thousand (HSUS) and 1.4 million (Vox). Narration: "about fifty thousand" and "around 1.4 million". 1910 skipped (HSUS 7,635 thousand vs Vox nearly 6 million).
- "Hello girls" for operators: by 1880 (Etymonline, Canton Advocate 14 Oct 1880); Green's Dictionary of Slang cites 1889 (Twain, A Connecticut Yankee) through 1948; Library of Congress: "as early as the late 19th century". "Stuck around for decades" rests on those citations.
