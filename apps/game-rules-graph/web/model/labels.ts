/**
 * The names of the dots of the map: whole, on one or two lines, under their dot. The grid is sized
 * from them (regions.ts), so they never run into each other. Pure, no DOM.
 */

/** At zoom 1: the width of a letter (generous), the height of a line. */
export const CHAR_W = 6.6, LINE_H = 13;
/** From this zoom on every name is written; further out, only those that find room. */
export const ALL_NAMES = 0.67;

/** A name, never cut: on two lines, as even as its words allow, when it is long. */
export function labelLines(name: string): string[] {
  const words = name.split(" ");
  if (name.length <= 11 || words.length < 2) return [name];
  const splits = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
  const longest = (lines: string[]) => Math.max(...lines.map((l) => l.length));
  return splits.reduce((a, b) => longest(b) < longest(a) ? b : a);
}

export const labelWidth = (name: string): number => Math.max(...labelLines(name).map((l) => l.length)) * CHAR_W;

/** The box of the name under a dot at x,y, at zoom 1. */
export function labelBox(x: number, y: number, r: number, name: string): { x: number; y: number; w: number; h: number } {
  const w = labelWidth(name);
  return { x: x - w / 2, y: y + r + 3, w, h: labelLines(name).length * LINE_H };
}
