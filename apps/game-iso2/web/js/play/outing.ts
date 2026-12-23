/** The thing of the outing of the moment in the iso world, and the seconds worked on its spot (as the 3D outingScene.ts). Pure. */
import type { Outing } from "../../../../../libs/engine/game/outings.ts";
import type { Point } from "../../../../../libs/engine/game/types.ts";
import type { SceneThing } from "../../../../../iso-game/protocol/scene.ts";
import { dirOf } from "./walk.ts";

/** Seconds the deer runs to its next place, and the star falls: nothing can be touched before. */
const RUN = 2.5, FALL = 2.2;
/** What shows each kind of outing. No drawing of its own yet for the wreck, the seam and the stock: a thing of the land that looks like it. */
const LOOK: Record<string, string> = { hunt: "beast_deer_stand", lost: "man_none_f_stand", star: "rock_ore_iron", wreck: "good_crate", storm: "good_crate" };

/** The ores that have a drawing: a seam shows what it gives. */
const ORES = /^(stone|coal|iron|copper|clay|oil)/;
export const lookOf = (o: Pick<Outing, "kind" | "reward">): string =>
  o.kind === "seam" ? `rock_ore_${ORES.exec(o.reward.id)?.[1] ?? "stone"}` : LOOK[o.kind] ?? "good_crate";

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
      { kind: "sprite", id: "outing", label: runs ? "beast_deer_walk" : lookOf(o), ...at, ...(runs ? { x, y } : {}), dir: runs ? dirOf(o.at.x - o.from.x, o.at.y - o.from.y) : "S", ...(runs ? { fps: 10 } : {}) },
      ...(o.kind === "wreck" ? [{ kind: "sprite", id: "outing-smoke", label: "fx_smoke", ...at, dir: "NE", fps: 5, lift: 0.5 } as const] : []),
      ...(o.kind === "star" || o.kind === "seam" ? [{ kind: "sprite", id: "outing-star", label: "fx_star", ...at, dir: "NE", fps: 6 } as const] : []),
      { kind: "mark", id: "outing-ring", shape: "radius", x: o.at.x + 0.5, y: o.at.y + 0.5, r: o.reach, color: "#ffc94a" },
    ];
  }
}
