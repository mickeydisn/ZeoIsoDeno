/// <reference lib="dom" />
/** The mini-map in the corner: the same drawing, small; a click opens the map. */
import { h } from "../../dom.ts";
import type { WindowHost } from "../dock/windows.ts";
import { growStamp } from "@iso-engine/game/growing.ts";
import { shapeVersion } from "./growShape.ts";
import { mapData } from "./mapData.ts";
import { basePicture, thingsOf } from "./mapCanvas.ts";
import { mapOpen, miniOn } from "./mapWindow.ts";

export class MiniMap {
  readonly root: HTMLElement;
  private shown = "";
  private wait = 0;

  constructor(open: () => void) {
    this.root = h("button", { type: "button", class: "mp-mini", hidden: true, attrs: { "aria-label": "Ouvrir la carte" }, onclick: open });
    this.root.addEventListener("pointerdown", (e) => e.stopPropagation());
  }

  update({ state, rules }: WindowHost, dt: number): void {
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 3;
    this.root.hidden = !miniOn() || !mapOpen(state, rules);
    if (this.root.hidden) return;
    const d = mapData(state, rules);
    const stamp = JSON.stringify([d.seen.length, d.half, d.marks.map((m) => [m.found, m.known]), d.towns.length, d.links.length, d.trains, state.placed.length, growStamp(state.placed), shapeVersion, Object.keys(state.paths).length]);
    if (stamp === this.shown) return;
    this.shown = stamp;
    const picture = basePicture(d, state, rules, 180), g = picture.getContext("2d")!, k = 180 / (2 * d.half);
    g.font = "14px sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (const t of thingsOf({ ...d, marks: d.marks.filter((m) => m.found) })) {
      g.fillStyle = t.color;
      g.fillText(t.sign, (t.x - d.home.x + d.half) * k, (t.y - d.home.y + d.half) * k);
    }
    this.root.replaceChildren(picture);
  }
}
