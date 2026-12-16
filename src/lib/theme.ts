import { loadFont as loadArchivo } from "@remotion/google-fonts/ArchivoBlack";
import { loadFont as loadTypewriter } from "@remotion/google-fonts/SpecialElite";
import { loadFont as loadSerif } from "@remotion/google-fonts/PlayfairDisplay";
import { loadFont as loadCondensed } from "@remotion/google-fonts/Oswald";

export const fonts = {
  display: loadArchivo().fontFamily,
  typewriter: loadTypewriter().fontFamily,
  serif: loadSerif("normal", { weights: ["900"] }).fontFamily,
  condensed: loadCondensed("normal", { weights: ["600", "700"] }).fontFamily,
};

export const C = {
  paper: "#efe6d2",
  paperDark: "#d8cbaa",
  ink: "#151311",
  red: "#d7261e",
  yellow: "#ffd93b",
  blue: "#2a5bd7",
  green: "#2f8f5b",
  white: "#fbf7ee",
};

// Instagram/Reels safe zone (1080x1920): keep text away from the top ~220px and the bottom ~380px.
export const SAFE = { top: 220, bottom: 380, side: 70 };
