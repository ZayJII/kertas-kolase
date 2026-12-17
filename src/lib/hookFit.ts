
/**
 * Hook title fit. The hook block (kicker, title lines, sub chip) is centred in y 260 to 1280, so a tall block grows down
 * into the caption band (one caption row starts at y 1378). hookTitleSize returns the largest size <= the requested one
 * for which the bottom of the last title line, with its paper backing (-4% to +9% of the line, rotated -2 deg) and the
 * sub chip, stays at or above HOOK_LIMIT, leaving room for the camera push-in. Mirrors Hook in src/scenes/index.tsx and
 * the hook model in scripts/layout-check.mjs.
 */
// Anton advance widths (em) copied from scripts/font-metrics.json, only for line wrapping.
const ANTON: Record<string, number> = {" ": 0.2344, "!": 0.229, "\"": 0.4287, "#": 0.5464, "$": 0.4619, "%": 1.0566, "&": 0.52, "'": 0.2139, "(": 0.291, ")": 0.291, "*": 0.4521, "+": 0.3555, ",": 0.2363, "-": 0.311, ".": 0.2285, "/": 0.4053, "0": 0.4941, "1": 0.3306, "2": 0.4941, "3": 0.4941, "4": 0.4941, "5": 0.4941, "6": 0.4941, "7": 0.4941, "8": 0.4941, "9": 0.4941, ":": 0.2417, ";": 0.2451, "<": 0.3213, "=": 0.311, ">": 0.3213, "?": 0.4922, "@": 0.8643, "A": 0.4854, "B": 0.4785, "C": 0.4741, "D": 0.4932, "E": 0.4116, "F": 0.3989, "G": 0.4849, "H": 0.499, "I": 0.2266, "J": 0.4663, "K": 0.4722, "L": 0.3975, "M": 0.7461, "N": 0.498, "O": 0.4863, "P": 0.4722, "Q": 0.4937, "R": 0.4766, "S": 0.4614, "T": 0.3955, "U": 0.4736, "V": 0.4692, "W": 0.7119, "X": 0.4839, "Y": 0.4463, "Z": 0.4102, "[": 0.3179, "\\": 0.4053, "]": 0.3179, "^": 0.4736, "_": 0.3652, "`": 0.3174, "a": 0.4834, "b": 0.5015, "c": 0.4912, "d": 0.498, "e": 0.4883, "f": 0.2803, "g": 0.5039, "h": 0.5054, "i": 0.2432, "j": 0.2627, "k": 0.4907, "l": 0.248, "m": 0.7583, "n": 0.4985, "o": 0.4966, "p": 0.5015, "q": 0.498, "r": 0.3467, "s": 0.4746, "t": 0.3052, "u": 0.499, "v": 0.4609, "w": 0.6963, "x": 0.459, "y": 0.4609, "z": 0.3857, "{": 0.3398, "|": 0.2163, "}": 0.3403, "~": 0.4927, "·": 0.2344, "’": 0.2319, "“": 0.4639, "”": 0.4629};
const textW = (size: number, text: string) => [...text].reduce((w, ch) => w + (ANTON[ch] ?? 0.434) * size, 0);
const W = 1080;
export const HOOK_LIMIT = 1362;

export const hookBottom = (size: number, lines: string[], kicker?: string, sub?: string) => {
  const F = size * 1.12;
    const rows = lines.reduce((a, l) => {
    let n = 1, cur = "";
    for (const w of l.split(" ")) { const t = cur ? cur + " " + w : w; if (cur && textW(F, t) > W - 40) { n++; cur = w; } else cur = t; }
    return a + n;
  }, 0);
  const kh = kicker ? 1.482 * 64 + 20 : 0;
  const subH = sub ? 50 + 52 + 16 : 0;
  const total = (kicker ? kh + 40 : 0) + rows * F + subH;
  let bottom = 260 + (1020 - total) / 2 + (kicker ? kh + 40 : 0) + rows * F + 0.09 * F;
  // backing rotated -2 deg: lowest corner is about half the frame width times sin 2 deg lower
  bottom += (W / 2) * Math.sin((2 * Math.PI) / 180);
  if (sub) bottom += subH;
  return bottom;
};

export const hookTitleSize = (lines: string[], kicker?: string, sub?: string, size = 330) => {
  let s = size;
  while (s > 80 && hookBottom(s, lines, kicker, sub) > HOOK_LIMIT) s -= 2;
  return s;
};
