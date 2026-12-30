/// <reference lib="dom" />
/** What the kit does not have: the small pixel marks of a research (what it is, what it gives) and its state. */
import { h } from "../../dom.ts";
import { type Brings, type Gives, givesName, markName } from "./kinds.ts";
import type { Kind } from "./status.ts";

/** 9 x 9 pixels, one line each. */
const SHAPES: Record<Gives | Brings, string> = {
  home: "100000000/100000000/101100000/101111110/111111111/111111111/100000001/100000001",
  work: "011111100/111111110/111111100/000110000/000110000/000110000/000110000/000110000",
  store: "111111111/100010001/111111111/111000111/111010111/111111111/111111111",
  decor: "000111000/010111010/111010111/111101111/111010111/010111010/000111000",
  global: "000010000/000111000/001111100/011111110/000111000/000111000/000111000",
  quarter: "000010000/000111000/001101100/011000110/000010000/000111000/001101100/011000110",
  building: "000010000/000111000/001111100/011111110/111111111/011000110/011010110/011010110",
  path: "000010000/000101000/001000100/010010010/100111001/010010010/001000100/000101000/000010000",
  better: "000010000/000111000/001101100/011000110/110000011",
};
const COLOUR: Record<Gives, string> = { home: "blue", work: "bad", store: "gold", decor: "dim", global: "ok", quarter: "ok" };
/** The frame that says "part of a quarter" when nothing else is known. */
const FRAME = "111111111/100000001/100000001/100000001/100000001/100000001/100000001/100000001/111111111";

function mark(shape: string, colour: string, cls: string, title: string): HTMLElement {
  const d = shape.split("/").map((line, y) => [...line].map((c, x) => c === "1" ? `M${x} ${y}h1v1h-1z` : "").join("")).join("");
  return h("i", { class: cls, title, innerHTML: `<svg class="ui-px" viewBox="-1 -1 11 11" aria-hidden="true"><path fill="var(--line)" d="M-1-1h11v11h-11z"/><path fill="var(--${colour})" d="${d}"/></svg>` });
}

/** What a research is: building, path or improvement; gold when it is part of a quarter. */
export const sign = (k: Brings | null, quarter = false): HTMLElement =>
  mark(k ? SHAPES[k] : quarter ? FRAME : "", quarter ? "gold" : "ink", `kn-sign${k ? ` ${k}` : ""}${quarter ? " inq" : ""}`, [k ? markName(k) : "", quarter ? markName("quarter") : ""].filter(Boolean).join(" · "));

/** The second mark: what it gives. */
export const givesSign = (g: Gives): HTMLElement => mark(SHAPES[g], COLOUR[g], "kn-gives", givesName(g));

export const chip = (kind: Kind | "plain", text: string): HTMLElement => h("span", { class: `kn-chip st-${kind}` }, text);
