import { loadFont as loadAnton } from "@remotion/google-fonts/Anton";
import { loadFont as loadTypewriter } from "@remotion/google-fonts/SpecialElite";
import { loadFont as loadSerif } from "@remotion/google-fonts/PlayfairDisplay";
import { loadFont as loadCondensed } from "@remotion/google-fonts/Oswald";

export const fonts = {
  display: loadAnton().fontFamily,
  typewriter: loadTypewriter().fontFamily,
  serif: loadSerif("normal", { weights: ["900"] }).fontFamily,
  condensed: loadCondensed("normal", { weights: ["600", "700"] }).fontFamily,
};

/** Text ink and the "white" card marker. A card with bg C.white is drawn as cream paper (CutCard). Paper colours live in CP (src/cutpaper/CutPaper.tsx). */
export const C = {
  ink: "#151311",
  white: "#fbf7ee",
};

// Instagram/Reels safe zone (1080x1920): keep text away from the top ~220px and the bottom ~380px.
export const SAFE = { top: 220, bottom: 380, side: 70 };
