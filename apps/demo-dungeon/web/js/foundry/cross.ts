/// <reference lib="dom" />
/**
 * « La Fonderie », under the right thumb: « Construire » and « Démolir », and below them the cross, four tiles lying on the
 * ground as the picture shows it. It walks, goes along the track, and turns its end; it never builds.
 */
import { h } from "../../../../../libs/web/dom.ts";
import type { Acts } from "./acts.ts";
import type { Dir } from "./types.ts";

/** Px from the middle of the cross to the middle of a tile of it, along its way. */
const REACH = 58;
/** Ms a finger rests before it repeats, and between two repeats. */
const HOLD = 320, EVERY = { go: 110, build: 190 };
const DIRS: readonly Dir[] = [0, 1, 2, 3];
const NS = "http://www.w3.org/2000/svg";

const ico = (body: string) => {
  const s = h("span", { class: "fico" });
  s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
  return s;
};

export class Cross {
  readonly el = h("div", { class: "fhand" });
  private pad = document.createElementNS(NS, "svg");
  private arms = DIRS.map(() => {
    const g = document.createElementNS(NS, "g"), tile = document.createElementNS(NS, "polygon"), head = document.createElementNS(NS, "polygon");
    head.setAttribute("class", "head"), g.append(tile, head), this.pad.append(g);
    return { g, tile, head };
  });
  private label = h("span", {}, "Construire");
  private price = h("small", { class: "fcoin", hidden: true });
  private build = h("button", { type: "button", class: "fbuild" }, ico('<path d="M12 4v16M4 12h16"/>'), this.label, this.price);
  private wreck = h("button", { type: "button", class: "fwreck" }, ico('<path d="M5 12h14"/>'), h("span", {}, "Démolir"));
  private angles: number[] = [];
  private placed = "";
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private acts: Acts) {
    this.pad.classList.add("fcross");
    this.pad.setAttribute("aria-label", "Croix de direction");
    this.hold(this.pad, EVERY.go, (e) => {
      const r = this.pad.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
      if (Math.hypot(x, y) < 10) return undefined;
      const a = Math.atan2(y, x), d = DIRS.reduce((p, q) => Math.cos(this.angles[q] - a) > Math.cos(this.angles[p] - a) ? q : p);
      let move = "";
      // (it stops as soon as the way would do another thing)
      return () => {
        if (move && this.acts.drive.tell(d).move !== move) return false;
        const got = this.acts.go(d);
        return move = got.move, got.again;
      };
    });
    this.hold(this.build, EVERY.build, () => () => this.acts.main().press());
    this.hold(this.wreck, EVERY.build, () => () => this.acts.erase());
    this.el.append(h("div", { class: "fdeeds" }, this.wreck, this.build), this.pad);
  }
  /** `begin` gives what a press does, and does again while it says true. */
  private hold(el: HTMLElement | SVGElement, every: number, begin: (e: PointerEvent) => (() => boolean) | undefined): void {
    const on = (type: string, f: (e: Event) => void) => el.addEventListener(type, f);
    on("pointerdown", (e) => {
      e.preventDefault(), this.stop();
      try {
        el.setPointerCapture((e as PointerEvent).pointerId);
      } catch { /* the finger is gone already */ }
      const press = begin(e as PointerEvent);
      if (!press || !press()) return;
      const again = () => void (press() && (this.timer = setTimeout(again, every)));
      this.timer = setTimeout(again, HOLD);
    });
    for (const off of ["pointerup", "pointercancel", "lostpointercapture"]) on(off, () => this.stop());
    on("contextmenu", (e) => e.preventDefault());
  }
  stop(): void {
    clearTimeout(this.timer);
  }

  /** What each way and each button does now. */
  refresh(): void {
    const { drive } = this.acts, main = this.acts.main();
    DIRS.forEach((d) => this.arms[d].g.setAttribute("class", `m-${drive.tell(d).move}${drive.track && drive.facing === d ? " on" : ""}`));
    if (this.label.textContent !== main.label) this.label.textContent = main.label;
    this.price.hidden = main.gold === undefined, this.price.textContent = String(main.gold ?? "");
    this.build.classList.toggle("off", main.off);
    this.wreck.classList.toggle("off", !drive.track && !this.acts.under());
  }
  /** An arrow on a tile of the cross, pointing its way on the screen. */
  private head([x, y]: number[]): [number, number][] {
    const px = -y / REACH * 12, py = x / REACH * 12;
    return [[x * 0.72 + px, y * 0.72 + py], [x * 1.34, y * 1.34], [x * 0.72 - px, y * 0.72 - py], [x * 0.86, y * 0.86]];
  }
  /** The four tiles about the middle, laid as the ways go on the screen now (radians, 0 right, y down). */
  place(angles: number[]): void {
    const key = angles.map((a) => a.toFixed(2)).join();
    if (key === this.placed) return;
    this.placed = key, this.angles = angles;
    const u = angles.map((a) => [Math.cos(a) * REACH, Math.sin(a) * REACH]);
    const at = (d: number, along: number, side: number): [number, number] => [u[d][0] * along + u[(d + 1) % 4][0] * side, u[d][1] * along + u[(d + 1) % 4][1] * side];
    const text = (list: [number, number][]) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
    const all: [number, number][] = [];
    for (const d of DIRS) {
      const corners = [at(d, 0.52, -0.48), at(d, 1.48, -0.48), at(d, 1.48, 0.48), at(d, 0.52, 0.48)];
      all.push(...corners);
      this.arms[d].tile.setAttribute("points", text(corners));
      this.arms[d].head.setAttribute("points", text(this.head(u[d])));
    }
    const w = Math.ceil(Math.max(...all.map(([x]) => Math.abs(x)))) + 3, tall = Math.ceil(Math.max(...all.map(([, y]) => Math.abs(y)))) + 3;
    this.pad.setAttribute("viewBox", `${-w} ${-tall} ${w * 2} ${tall * 2}`);
    this.pad.setAttribute("width", String(w * 2)), this.pad.setAttribute("height", String(tall * 2));
  }
}
