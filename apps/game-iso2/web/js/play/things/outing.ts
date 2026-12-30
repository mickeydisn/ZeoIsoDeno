/** The thing of the outing of the moment in the iso world, and the seconds worked on its spot (as the 3D outingScene.ts). Pure. */
import { fxLabel, OUTING_RUN, outingLook } from "../../../../../../libs/engine/registry/drawnLabels.ts";
import type { Outing } from "../../../../../../libs/engine/game/towns/outings.ts";
import type { Point } from "../../../../../../libs/engine/game/types.ts";
import type { SceneThing } from "../../../../../../iso-game/protocol/scene.ts";
import { dirOf } from "../people/walk.ts";
import { castLabel } from "../people/cast.ts";

/** Seconds the deer runs to its next place, and the star falls: nothing can be touched before. */
const RUN = 2.5, FALL = 2.2;
export const lookOf = (o: Parameters<typeof outingLook>[0]): string => castLabel(outingLook(o));

export class OutingIso {
  held = 0;
  things: SceneThing[] = [];
  private key = "";
  private since = 0;

  /** Once per frame, `me` the player's place. True when the work of the step is done. */
  update(o: Outing | null, me: Point, dt: number): boolean {
    const key = o ? `${o.n}:${o.done}` : "";
    if (key !== this.key) this.key = key, this.held = this.since = 0;
    if (!o) return this.things = [], false;
    this.since += dt;
    const busy = (o.verb === "catch" && this.since < RUN) || (o.kind === "star" && o.done === 0 && this.since < FALL);
    const near = Math.hypot(me.x - o.at.x, me.y - o.at.y) < o.reach;
    this.held = near && !busy ? this.held + dt : 0;
    this.things = this.draw(o);
    return near && !busy && this.held >= o.hold;
  }

  private draw(o: Outing): SceneThing[] {
    const at = { x: o.at.x, y: o.at.y, w: 1, h: 1 }, runs = o.verb === "catch" && this.since < RUN;
    const k = runs ? this.since / RUN : 1, x = o.from.x + (o.at.x - o.from.x) * k, y = o.from.y + (o.at.y - o.from.y) * k;
    return [
      { kind: "sprite", id: "outing", label: runs ? OUTING_RUN : lookOf(o), ...at, ...(runs ? { x, y } : {}), dir: runs ? dirOf(o.at.x - o.from.x, o.at.y - o.from.y) : "S", ...(runs ? { fps: 10 } : {}) },
      ...(o.kind === "wreck" ? [{ kind: "sprite", id: "outing-smoke", label: fxLabel("smoke"), ...at, dir: "NE", fps: 5, lift: 0.5 } as const] : []),
      ...(o.kind === "star" || o.kind === "seam" ? [{ kind: "sprite", id: "outing-star", label: fxLabel("star"), ...at, dir: "NE", fps: 6 } as const] : []),
      { kind: "mark", id: "outing-ring", shape: "radius", x: o.at.x + 0.5, y: o.at.y + 0.5, r: o.reach, color: "#ffc94a" },
    ];
  }
}
