/// <reference lib="dom" />
/** A few choices side by side, each a button with its drawing: the one in force is framed. */
import { h } from "../../../../../../libs/web/dom.ts";

export interface Choice {
  label: string;
  on: boolean;
  drawing?: string;
  title?: string;
  data?: Record<string, string>;
  press?(): void;
}

export function choices(name: string, list: Choice[], cls = ""): HTMLElement {
  return h("div", { class: `i2-three n${list.length} ${cls}`.trim(), attrs: { role: "group", "aria-label": name } }, ...list.map((c) => {
    const art = h("span", { class: "art" });
    if (c.drawing) art.innerHTML = c.drawing;
    return h("button", { type: "button", class: c.on ? "on" : "", ...(c.title ? { title: c.title } : {}), attrs: { "aria-pressed": String(c.on) }, dataset: c.data ?? {}, ...(c.press ? { onclick: c.press } : {}) }, c.drawing ? art : null, h("span", {}, c.label));
  }));
}

const svg = (body: string) => `<svg viewBox="0 0 64 30" aria-hidden="true" fill="none" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const path = (color: string, d: string) => `<path d="${d}" stroke="${color}"/>`;
const HOUSE = path("#fff", "M22 26V13L32 4l10 9v13z");
/** The carriers: they let it be, bring here, or take away. */
export const FLOW_ART = {
  normal: svg(`${HOUSE}${path("#c9c9cd", "M4 17h11M49 17h11")}`),
  in: svg(`${HOUSE}${path("#8fe08a", "M3 17h13m-6-6 6 6-6 6M61 17H48m6-6-6 6 6 6")}`),
  out: svg(`${HOUSE}${path("#ffc94a", "M17 17H4m6-6-6 6 6 6M47 17h13m-6-6 6 6-6 6")}`),
};
/** Served after, as the others, before: the place in the line. */
export const RANK_ART = [0, 1, 2].map((r) => svg([0, 1, 2].map((i) => `<circle cx="${14 + i * 18}" cy="15" r="6.5" fill="${i === 2 - r ? "#ffc94a" : "#8a8a90"}"/>`).join("")));
