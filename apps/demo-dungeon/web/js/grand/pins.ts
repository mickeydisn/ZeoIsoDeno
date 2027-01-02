/// <reference lib="dom" />
/** « La Grande Arène » in 3D: what one relies on and is not on the screen shows at its edge, with a point toward it: where one is led, the nearest goal of each game, every house on fire; the guards as in a mission (stealth/watchers.ts). */
import { h } from "../../../../../libs/web/dom.ts";
import { glyph } from "../ending.ts";
import { glyphOf, type Look, LOOKS, type What } from "../shared/guide.ts";
import { Watchers } from "../stealth/watchers.ts";
import type { Contest } from "./contest.ts";

const EDGE = { side: 36, top: 150, bottom: 190 };
interface Mark { look: Look; what?: What; x: number; y: number; z: number; first?: boolean }

/** What may need a pin, where one is led first; no two at one place. */
export function marksOf(c: Contest): Mark[] {
  const out: Mark[] = [], add = (m: Mark) => out.some((o) => Math.hypot(o.x - m.x, o.y - m.y) < 1.5) || out.push(m);
  const d = (a: { x: number; y: number }) => Math.hypot(a.x - c.hero.x, a.y - c.hero.y), { aim } = c;
  if (aim) add({ look: aim.look, what: aim.what, x: aim.x, y: aim.y, z: aim.z, first: true });
  const lots = new Set<number>();
  for (const o of c.blaze.cells) if (o.state === "fire" && !lots.has(o.lot)) lots.add(o.lot), add({ look: "fire", x: o.x, y: o.y, z: o.z + o.top });
  for (const look of new Set(c.goals.map((g) => g.look))) {
    if (look === aim?.look) continue;
    const near = c.goals.flatMap((g) => g.look === look && g.target ? [g.target] : []).sort((a, b) => d(a) - d(b))[0];
    if (near) add({ look, what: near.what, x: near.x, y: near.y, z: near.z });
  }
  return out;
}

export class GrandPins {
  readonly el = h("div", { class: "pins watchers grand-pins" });
  readonly watchers = new Watchers();
  private on: HTMLElement[] = [];

  clear(): void {
    this.on = [], this.el.replaceChildren(), this.watchers.clear();
  }
  show(c: Contest, seen: (x: number, y: number, z: number) => [number, number]): void {
    if (c.awake.mission) this.watchers.show(c.watch, seen);
    const marks = c.over ? [] : marksOf(c);
    for (let i = marks.length; i < this.on.length; i++) this.on[i].hidden = true;
    marks.forEach((m, i) => {
      let el = this.on[i];
      if (!el) this.el.append(el = this.on[i] = h("div", {}, h("div", { class: "face" }), h("i", { class: "tip" })));
      const [x, y] = seen(m.x, m.y, m.z + 1), px = Math.max(EDGE.side, Math.min(innerWidth - EDGE.side, x)), py = Math.max(Math.min(EDGE.top, innerHeight * 0.3), Math.min(innerHeight - Math.min(EDGE.bottom, innerHeight * 0.3), y));
      el.hidden = x >= 0 && x <= innerWidth && y >= 0 && y <= innerHeight;
      if (el.hidden) return;
      const [face, tip] = el.children as unknown as HTMLElement[], sign = glyphOf(m.look, m.what);
      el.className = `pin${m.first ? " first" : ""}`;
      if (face.dataset.sign !== sign) face.dataset.sign = sign, face.replaceChildren(glyph(sign));
      el.style.setProperty("--own", LOOKS[m.look]);
      el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;
      tip.style.transform = `rotate(${Math.atan2(y - py, x - px) - Math.PI / 2}rad) translateY(27px)`;
    });
  }
}
