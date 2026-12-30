/** Far out: the deposits and the rich patches, and the way a train would take. */
import { Links } from "./links.ts";
import { key } from "./ground.ts";
import { revealed } from "../../../land/fog.ts";
import type { BuildDef, Point } from "../../../types.ts";
import { farWay } from "../farWay.ts";
import { HABITS } from "../../know/habits.ts";
import { RICH, NEXT_SEAM, SPENT, DEPOSITS } from "../landConfig.ts";
import { dist } from "../../../common.ts";

export class Far extends Links {
  protected far = new Map<string, Point | null>();

  /** The deposits by which no quarter of mines finds its room: the next one, farther, is looked at. */
  protected shut = new Map<string, Point[]>();

  protected turn = -1;

  /** The best place for `item`: a rich patch, as near the camp as possible, where something is left (looked at again every ten minutes). `seam`: a deposit only. */
  source(item: string, seam = false): Point | null {
    const { p } = this, name = seam ? `${item} seam` : item, turn = Math.floor(p.s.time / 600);
    if (turn !== this.turn) {
      [this.turn, this.far, this.shut] = [turn, new Map(), new Map()];
      // the city has changed: what was refused by a deposit is tried again
      for (const k of this.bad) if (k.startsWith("grow_mine")) this.bad.delete(k);
    }
    let at = this.far.get(name);
    if (at !== undefined) return at;
    at = null;
    let best = -Infinity;
    const built = new Set(p.s.placed.flatMap((q) => q.cells.map((c) => key(c.x, c.y)))), shut = seam ? this.shut.get(item) ?? [] : [];
    // (a few are all looked at, or the only one far out would not be seen)
    const all = seam ? this.seams(item) : p.world.of(item), half = all.length > 400;
    for (const q of all) {
      const d = dist(q, this.camp);
      // full of it, it would not be better than the best one: not looked at
      if (d > 280 || (half && (q.x + q.y) % 2) || RICH * 4 - d <= best || shut.some((t) => dist(t, q) < NEXT_SEAM)) continue;
      const left = p.world.around(q.x, q.y, 5).filter((z) => (z.item === item || z.also === item) && p.s.harvested[key(z.x, z.y)] !== null && !built.has(key(z.x, z.y))).length;
      const worth = Math.min(RICH, left) * 4 - d - (left < 4 ? 500 : 0);
      if (worth > best) [best, at] = [worth, { x: q.x, y: q.y }];
    }
    // nothing left of it round the city: the nearest deposit a train could come from
    if (seam && best < SPENT) at = this.vein(item) ?? at;
    this.far.set(name, at);
    return at;
  }

  /** The nearest deposit past the land of the streets, for a hamlet and its train (act/hamlets.ts). */
  protected vein(item: string): Point | null {
    const { p } = this, { trains, trainFrom } = HABITS.lever;
    if (!trains || p.s.age < trainFrom || !p.rules.settings.mono) return null;
    const shut = this.shut.get(item) ?? [], left = (t: Point) => p.world.around(t.x, t.y, 6).filter((z) => z.item === item && p.s.harvested[key(z.x, z.y)] !== null).length;
    const list = [...p.world.veins?.(item) ?? []].filter((t) => this.beyond(t) && !shut.some((q) => dist(q, t) < NEXT_SEAM) && !p.s.placed.some((q) => q.grow && !q.part && dist(q, t) < NEXT_SEAM)).sort((a, b) => dist(a, this.camp) - dist(b, this.camp));
    return list.slice(0, DEPOSITS).filter((t) => left(t) >= 4 && this.pass(t)).sort((a, b) => this.pass(a)!.length - this.pass(b)!.length)[0] ?? null;
  }

  /** The way a train would take from there to the city, by the passes; null: none. The land does not change: asked once for each place. */
  pass(from: Point): Point[] | null {
    const k = key(from.x, from.y), { p } = this;
    let way = this.passes.get(k);
    if (way === undefined) this.passes.set(k, way = farWay({ level: p.world.view.growLand!(p.s).level, water: p.world.water, shut: () => false }, from, this.camp));
    return way;
  }

  protected passes = new Map<string, Point[] | null>();

  /** The deposit a quarter of mines would dig, when nobody has seen it yet. */
  hidden(def: BuildDef, item = "stone"): Point | null {
    const at = def.grows?.kinds.some((k) => k.near === "ore") ? this.source(item, true) : null;
    return at && !revealed(this.p.s, this.p.rules, at.x, at.y) ? at : null;
  }
}
