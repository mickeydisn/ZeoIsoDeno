/// <reference lib="dom" />
/** A name, a figure, − and + (the kit has no such line). `data`: what names each of the two buttons. */
import { h } from "../../../../../../libs/web/dom.ts";
import { button, grow } from "../../../../../../libs/web/gameUi/kit/pieces.ts";

export interface StepperOptions {
  name: string;
  value: string;
  /** Null: it cannot go that way. */
  less: (() => void) | null;
  more: (() => void) | null;
  /** Why it cannot go up. */
  why?: string;
  /** What the two buttons say to who cannot see them; else "<name> : moins" and "plus". */
  said?: [less: string, more: string];
  data?(way: "less" | "more"): Record<string, string>;
}

export function stepper(o: StepperOptions): HTMLElement {
  const [less, more] = o.said ?? [`${o.name} : moins`, `${o.name} : plus`];
  const one = (way: "less" | "more", said: string, press: (() => void) | null) =>
    button({ text: way === "less" ? "−" : "+", mini: true, title: said, off: !press && (way === "more" && o.why || "pas plus loin"), data: o.data?.(way), attrs: { "aria-label": said }, press: press ?? undefined });
  return h("div", { class: "ui-row" }, grow(o.name), one("less", less, o.less), h("b", { class: "ui-num" }, o.value), one("more", more, o.more));
}
