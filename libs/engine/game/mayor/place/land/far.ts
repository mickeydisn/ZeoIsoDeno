/** Far out: the deposits and the rich patches, and the way a train would take. */
import { Links } from "./links.ts";
import { key } from "./ground.ts";
import { revealed } from "../../../land/fog.ts";
import type { BuildDef, Point } from "../../../types.ts";
import { farWay } from "../farWay.ts";
import { HABITS } from "../../know/habits.ts";
import { RICH, NEXT_SEAM, SPENT, DEPOSITS } from "../landConfig.ts";
import { dist } from "../../../common.ts";
import { patches } from "../../see/atlas.ts";

export class Far extends Links {
  protected far = new Map<string, Point | null>();

  /** The deposits by which no quarter of mines finds its room: the next one, farther, is looked at. */
  protected shut = new Map<string, Point[]>();

  protected turn = -1;

  /** The things looked for however far, with no train (act/unstick.ts). */
  private readonly sought = new Set<string>();

  seekFar(item: string): void {
    this.sought.add(item);
    this.far.delete(`${item} seam`);
  }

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
    const sought = this.sought.has(item);
    if (!sought && (!trains || p.s.age < trainFrom || !p.rules.settings.mono)) return null;
    const shut = this.shut.get(item) ?? [], left = (t: Point) => p.world.around(t.x, t.y, 6).filter((z) => z.item === item && p.s.harvested[key(z.x, z.y)] !== null).length;
    // (one tile of each deposit, the nearest first)
    const list: Point[] = [];
    for (const t of patches(p.s, item, this.camp)) {
      if (t.amount && !t.study && this.beyond(t) && ![...shut, ...list].some((q) => dist(q, t) < NEXT_SEAM) && !p.s.placed.some((q) => q.grow && !q.part && dist(q, t) < NEXT_SEAM)) list.push({ x: t.x, y: t.y });
    }
    if (sought) return list[0] ?? null;
    return list.slice(0, DEPOSITS).filter((t) => left(t) >= 4 && this.pass(t)).sort((a, b) => this.pass(a)!.length - this.pass(b)!.length)[0] ?? null;
  }

  /** The way a train would take from there to the city, by the passes; null: none. Kept with the atlas, searched again only when something is built on it, away from its two ends. */
  pass(from: Point): Point[] | null {
    const k = key(from.x, from.y), { p } = this, had = p.s.atlas?.ways[k];
    if (had === null) return null;
    const way = had && Array.from({ length: had.length / 2 }, (_, i) => ({ x: had[2 * i], y: had[2 * i + 1] }));
    const built = new Set(p.s.placed.flatMap((q) => q.cells.map((c) => key(c.x, c.y))));
    const taken = (t: Point) => this.beyond(t) && dist(t, from) > 2 * NEXT_SEAM && built.has(key(t.x, t.y));
    if (way && !way.some(taken)) return way;
    const found = farWay({ level: p.world.view.growLand!(p.s).level, water: p.world.water, shut: (x, y) => taken({ x, y }) }, from, this.camp);
    if (p.s.atlas) p.send({ type: "atlas", atlas: { ...p.s.atlas, ways: { ...p.s.atlas.ways, [k]: found?.flatMap((t) => [t.x, t.y]) ?? null } } });
    return found;
  }

  /** The deposit a quarter of mines would dig, when nobody has seen it yet. */
  hidden(def: BuildDef, item = "stone"): Point | null {
    const at = def.grows?.kinds.some((k) => k.near === "ore") ? this.source(item, true) : null;
    return at && !revealed(this.p.s, this.p.rules, at.x, at.y) ? at : null;
  }
}
