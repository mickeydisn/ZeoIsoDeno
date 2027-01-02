/// <reference lib="dom" />
/** Words drawn in pixels (titles, the hour): 5 x 7 letters, one figure in base 32 for each row, the accents above. */

const LETTERS: Record<string, string> = {
  A: "EHHVHHH", B: "UHHUHHU", C: "EHGGGHE", D: "UHHHHHU", E: "VGGUGGV", F: "VGGUGGG", G: "EHGNHHF", H: "HHHVHHH", I: "E44444E", J: "72222IC",
  K: "HIKOKIH", L: "GGGGGGV", M: "HRLLHHH", N: "HHPLJHH", O: "EHHHHHE", P: "UHHUGGG", Q: "EHHHLID", R: "UHHUKIH", S: "FGGE11U", T: "V444444",
  U: "HHHHHHE", V: "HHHHHA4", W: "HHHLLLA", X: "HHA4AHH", Y: "HHHA444", Z: "V1248GV", 0: "EHJLPHE", 1: "4C4444E", 2: "EH1248V", 3: "V2421HE",
  4: "26AIV22", 5: "VGU11HE", 6: "68GUHHE", 7: "V124888", 8: "EHHEHHE", 9: "EHHF12C", ":": "0400040", ".": "0000004", ",": "0000048", "/": "1124GGG",
  "'": "4400000", "+": "044V440", "-": "000E000", "%": "OP248J3", "×": "00HA4AH", "!": "4444404", "?": "EH12404", "→": "048V840",
};
/** Two rows above the letter: acute, grave, circumflex, diaeresis. */
const ABOVE: Record<string, string> = { "\u0301": "24", "\u0300": "84", "\u0302": "4A", "\u0308": "0A" };
const CEDILLA = "\u0327";
const HIGH = 11;
const rowsOf = (code: string): number[] => [...code].map((c) => parseInt(c, 32));

/** The squares of a text and how wide it is, in pixels of the drawing. A sign without a drawing is left out. */
export function pixelPath(text: string): { d: string; wide: number } {
  let x = 0, d = "";
  for (const sign of text.replace(/’/g, "'").replace(/−/g, "-").toUpperCase()) {
    if (sign === " " || sign === "\u00a0") {
      x += 3;
      continue;
    }
    const [letter, accent] = sign.normalize("NFD"), code = LETTERS[letter];
    if (!code) continue;
    const rows = rowsOf(code), all = rows.reduce((a, b) => a | b, 0), used = [0, 1, 2, 3, 4].filter((c) => all & (16 >> c));
    const from = used[0], lines = [...rowsOf(ABOVE[accent] ?? "00"), ...rows, ...(accent === CEDILLA ? [4, 8] : [])];
    lines.forEach((bits, y) => {
      for (let c = 0; c < 5; c++) if (bits & (16 >> c)) d += `M${x + c - from} ${y}h1v1h-1z`;
    });
    x += used.at(-1)! - from + 2;
  }
  return { d, wide: Math.max(1, x - 1) };
}

/** `size`: pixels of the screen for one of the drawing, at the normal text size. */
export function pixelText(text: string, size = 1.5): HTMLElement {
  const box = document.createElement("span"), { d, wide } = pixelPath(text);
  box.className = "ui-px";
  box.setAttribute("role", "img");
  box.setAttribute("aria-label", text);
  box.innerHTML = `<svg viewBox="0 0 ${wide} ${HIGH}" style="display:block;width:calc(${wide * size} * var(--u));height:calc(${HIGH * size} * var(--u))"><path d="${d}"/></svg>`;
  return box;
}
