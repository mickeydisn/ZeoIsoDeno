/**
 * Where the mayor builds. The quarters take most of the ground: each one keeps a box of land for all it may grow,
 * on ground flat enough for it, and the boxes do not overlap. The single buildings go between them, the monuments on
 * a square kept beside the fire. Everything is joined by paths to the paths of the fire.
 */
import { newGraphIndex, routeSpan } from "../../graph.ts";
import { courtOf, courtTiles, opensOn } from "../../courts.ts";
import { growStamp, levelsOf } from "../../quarterGround.ts";
import { askOf, firstAsk, GROW_GAP, type GrowGround, growRoom, growsOf, merged, newGrow, setCells, startAsk, unitsOf } from "../../growing.ts";
import { roomContext } from "../../quarterRoom.ts";
import type { Ctx } from "../../ctx.ts";
import { withFarm } from "../../nourriture.ts";
import { givesItem, harvestRuleFor } from "../../rules.ts";
import { footprintOf } from "../../footprints.ts";
import { campRefusal } from "../../quarterRoom.ts";
import { bridgeLimit } from "../../effects.ts";
import { revealed } from "../../fog.ts";
import { bridgeCost } from "../../paths.ts";
import type { BuildDef, Placed, Point } from "../../types.ts";
import { CityPlan } from "./cityPlan.ts";
import { Islets } from "./islets.ts";
import { crowded, familyOf, gap, likely, livingLand, misfit, ofTown } from "../../cityMayor/quarters.ts";
import { boundsOf, claimFor, MINES } from "../../cityMayor/ground.ts";
import { claimOf, leavesRoom, offStreets, reservedOf } from "../../cityMayor/room.ts";
import { countryRoad, SHORT } from "./countryRoad.ts";
import { farWay } from "./farWay.ts";
import type { Hands } from "../act/hands.ts";
import { HABITS } from "../know/habits.ts";
import { monoTaken } from "../../mono/look.ts";
import { MONUMENTS, PLAZA } from "./square.ts";
import { goesRound } from "./walkFar.ts";
import { type Box, box, cross, landAt, within } from "../../streets/plots.ts";

const key = (x: number, y: number) => `${x},${y}`;
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** Farther than this from the fire it is an outpost, not the city. */
export const CITY = 88;
/** A patch with this many plants is rich: more of them count no more. */
const RICH = 30;
/** A quarter of mines: it stands where its deposit is. */
const digsOre = (def: BuildDef) => !!def.grows?.kinds.some((k) => k.near === "ore");
/** Tiles from a deposit without room to the next one. */
const NEXT_SEAM = 16;
/** No street goes farther from the city; a deposit worth less than this has nothing left (`source`). */
const STREETS = 260, SPENT = -300;
/** Deposits tried at one search. */
const DEPOSITS = 3;
/** Quarters start at this distance of the fire at most. */
const QUARTERS = 80;
/** From age 4 the city spreads: this many tiles more at each age, once nothing is left nearer. */
const SPREAD = 24;
/** The same when the city is full, so many times at most. */
const WIDEST = 3;
/** When the city is full: how much of a new quarter's box may lie on land another one keeps for its growth. */
const SQUEEZE = 0.1;
/** The same for a quarter of mines. */
const CROWDED = 0.35;
/** Places tried about one deposit, at most. */
const MINE_TRIES = 60;
/** What a second deposit in reach of the same mines is worth, in tiles. */
const TWICE = 15;
/** At one search of a place: the growths tried in vain, and the answers of the generator, at most. */
const TRIALS = 5, ANSWERS = 120;
/** The same when all those were in vain: the search goes on rather than the city waits. */
const ALL_TRIALS = 60, ALL_ANSWERS = 1500;
/** Put up even where their medium size is not sure: the city cannot wait for them. */
const VITAL = ["home", "store", "farm", "harvest"];
/** What a lone building loses on the ground kept for a quarter, in tiles. */
const KEPT = 300;
/** How much worse a plot along a street may be than a box of the town without one, in tiles. */
const BY_STREET = 20;
/** A town quarter with more ground than this to the others is out of town: its street leads to a mine or a field. */
const LINK = 8;
/** The land a quarter takes from its start tile at its second size, measured with the generator on ten seeds (a street before its door, to the north). */
export const BOXES: Record<string, Box> = {
  grow_home1: box(-11, 10, -2, 14), grow_research1: box(-11, 11, -2, 11), grow_harvest1: box(-11, 11, -2, 11), grow_craft1: box(-9, 9, -2, 11), grow_store1: box(-7, 3, -2, 7),
  grow_home2: box(-14, 14, -2, 15), grow_craft2: box(-13, 14, -2, 15), grow_farm2: box(-14, 15, -2, 15), grow_store2: box(-6, 11, -3, 9), grow_research2: box(-13, 13, -2, 14),
  grow_mine2: box(-9, 9, -2, 13), grow_stone: box(-17, 3, -3, 11), grow_home3: box(-9, 10, -2, 17), grow_craft3: box(-13, 14, -2, 15), grow_research3: box(-10, 11, -2, 16),
  grow_home4: box(-11, 13, -2, 19), grow_store4: box(-13, 16, -8, 20), grow_research4: box(-10, 15, -2, 20), grow_craft4: box(-11, 13, -2, 19),
};
export const BIG = box(-12, 15, -2, 20);
/** An outpost needs beds for its miners only. */
export const HAMLET = box(-7, 7, -2, 11);
export const boxOf = (id: string, at: Point, out = false): Box => {
  const b = out ? HAMLET : BOXES[id] ?? BIG;
  return box(at.x + b.x0, at.x + b.x1, at.y + b.y0, at.y + b.y1);
};

export interface Spot extends Point {
  cells: Point[];
  road: Point[];
}

export class Land {
  /** The middle of the city: where the first fire burns; a planet may have its own landing (colony.ts). */
  camp: Point = { x: 2, y: 2 };
  /** Places the rules refused. */
  readonly bad = new Set<string>();
  private sizes = new Map<string, { w: number; h: number }>();
  private far = new Map<string, Point | null>();
  /** The deposits by which no quarter of mines finds its room: the next one, farther, is looked at. */
  private shut = new Map<string, Point[]>();
  private turn = -1;

  /** The streets and the quarters follow the plan of the mayor. */
  readonly plan: CityPlan;

  /** The town quarters stand in the middle of a block of streets. */
  readonly islets: Islets;

  constructor(private p: Hands) {
    this.islets = new Islets(p, {
      ok: (def, at) => !this.isOutpost(at) && !this.bad.has(`${def.id} ${at.x},${at.y}`) && !this.overOre(def, at) && this.allowed(def, at, this.held().cells) && this.stands(def, at, false) && this.reachesMedium(def, at),
      town: () => this.townLands(),
      plaza: () => this.plaza(PLAZA),
      reserved: (but) => this.reserved(but),
      centre: () => this.plan.pull ?? this.camp,
    });
    this.plan = new CityPlan(p, (def, at) => !this.isOutpost(at) && !this.bad.has(`${def.id} ${at.x},${at.y}`) && !this.overOre(def, at) && this.allowed(def, at, this.held().cells) && this.stands(def, at, false) && this.reachesMedium(def, at), () => {
      const square = this.plaza(MONUMENTS), edge = CITY + this.spread(), held = this.reserved();
      return (x, y) => within(square, x, y) || held.has(key(x, y)) || dist({ x, y }, this.camp) > edge;
    });
  }

  /** Far from the city? A piece stands where its quarter starts, however far that one has grown. */
  isOutpost = (q: Point & { part?: Placed["part"] }): boolean => dist((q.part && this.p.at(q.part!.of)) ?? q, this.camp) > CITY + this.spread();

  /** How many times the city was let go farther out, because it was full. */
  wide = 0;
  private spread = (): number => (Math.max(0, this.p.s.age - 3) + this.wide) * SPREAD;

  size(def: BuildDef) {
    let s = this.sizes.get(def.id);
    if (!s) {
      s = footprintOf(def.building) ?? { w: 3, h: 3 }; // a look without a model of its own
      this.sizes.set(def.id, s);
    }
    return s;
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
  private vein(item: string): Point | null {
    const { p } = this, { trains, trainFrom } = HABITS.lever;
    if (!trains || p.s.age < trainFrom || !p.rules.settings.mono) return null;
    const shut = this.shut.get(item) ?? [], left = (t: Point) => p.world.around(t.x, t.y, 6).filter((z) => z.item === item && p.s.harvested[key(z.x, z.y)] !== null).length;
    const list = [...p.world.veins?.(item) ?? []].filter((t) => this.beyond(t) && !shut.some((q) => dist(q, t) < NEXT_SEAM)).sort((a, b) => dist(a, this.camp) - dist(b, this.camp));
    return list.slice(0, DEPOSITS).filter((t) => left(t) >= 4 && this.pass(t)).sort((a, b) => this.pass(a)!.length - this.pass(b)!.length)[0] ?? null;
  }

  /** The way a train would take from there to the city, by the passes; null: none. The land does not change: asked once for each place. */
  pass(from: Point): Point[] | null {
    const k = key(from.x, from.y), { p } = this;
    let way = this.passes.get(k);
    if (way === undefined) this.passes.set(k, way = farWay({ level: p.world.view.growLand!(p.s).level, water: p.world.water, shut: () => false }, from, this.camp));
    return way;
  }
  private passes = new Map<string, Point[] | null>();

  /** So far that no street goes there: only a train. */
  beyond = (q: Point & { part?: Placed["part"] }): boolean => dist((q.part && this.p.at(q.part!.of)) ?? q, this.camp) > STREETS;

  /** Does a path or a court join these two? */
  meets = (a: Placed, b: Placed): boolean => routeSpan(this.p.s, a.id, b.id, this.p.rules, this.p.world.view, newGraphIndex()) !== null;

  /** The path between two quarters of a hamlet, from court to court. */
  between(a: Placed, b: Placed): Point[] | null {
    const held = this.held(), goal = new Set(this.gates(b, held.cells).map((t) => key(t.x, t.y))), from = this.gates(a, held.cells);
    const shared = from.find((t) => goal.has(key(t.x, t.y)));
    return shared ? [shared] : goal.size ? this.road(from, held.cells, [], true, 0, goal) : null;
  }
  /** The deposits of `item`: what a mine digs, not the loose rocks. */
  /** A mine found its deposit on the other side of the water: a bridge is worth its research. */
  overWater = false;
  /** Would this quarter stand over a deposit? What lies under it could not be dug any more. */
  private overOre(def: BuildDef, at: Point): boolean {
    if (digsOre(def)) return false;
    const own = this.planned(def, at, false);
    this.ores ??= [...new Set(this.p.rules.builds.filter(digsOre).flatMap((b) => b.grows!.kinds.flatMap((k) => k.near === "ore" ? this.p.def(k.gives!.work!.build).extractor?.item ?? [] : [])))].flatMap((item) => this.seams(item));
    return this.ores.some((q) => within(own, q.x, q.y));
  }
  private seams = (item: string): readonly Point[] => {
    const { p } = this, all = p.world.of(item), was = this.seen.get(item);
    // (where they are never changes, but the page may know more of the land later)
    if (was && was.all === all && was.n === all.length) return was.list;
    const list = all.filter((t) => p.world.view.amount?.(t.x, t.y) !== undefined);
    this.seen.set(item, { all, n: all.length, list });
    this.ores = undefined;
    return list;
  };
  private seen = new Map<string, { all: readonly Point[]; n: number; list: Point[] }>();
  /** All the deposits a quarter of mines digs. */
  private ores?: readonly Point[];
  /** The plants giving `item` around, those the fields have grown included (as the rules count them). */
  standing(mid: Point, radius: number, item: string): number {
    const { p } = this, view = withFarm(p.world.view, p.s)!;
    return view.near!(mid.x, mid.y, radius).filter((q) => givesItem(harvestRuleFor(p.rules, q.sheet, q.label), item) && p.s.harvested[key(q.x, q.y)] !== null).length;
  }

  private plaza = (b: Box): Box => box(this.camp.x + b.x0, this.camp.x + b.x1, this.camp.y + b.y0, this.camp.y + b.y1);

  /** The tiles under the buildings, and the boxes the quarters keep. */
  private held(): { cells: Set<string>; boxes: Box[] } {
    const cells = new Set<string>(monoTaken(this.p.s)), boxes: Box[] = [];
    for (const q of this.p.s.placed) {
      for (const c of q.cells) cells.add(key(c.x, c.y));
      if (q.grow) boxes.push(boxOf(q.build, q, this.isOutpost(q)));
    }
    return { cells, boxes };
  }

  /** The best place for a building, with the path that joins it. `to`: see `polePlace`. */
  spot(def: BuildDef, at: Point, outpost = false, to?: Point, item?: string): Spot | null {
    const { p } = this, held = this.held();
    if (to) return this.polePlace(def, at, to, held.cells);
    if (def.grows) return this.growSpot(def, at, held, outpost, item);
    const { w, h } = this.size(def), near = def.near && p.all(def.near.of).find((q) => q.built), ex = def.extractor;
    const from = near ? { x: near.x, y: near.y } : at, reach = near ? def.near!.radius : ex ? 14 : 40;
    const monument = def.ageUp !== undefined || def.role === "launchpad", kept = this.plaza(MONUMENTS);
    const mine = ex ? p.all(def.id) : [];
    const list: { x: number; y: number; value: number }[] = [], saved = this.reserved();
    for (let x = Math.floor(from.x - reach); x <= from.x + reach; x++) {
      for (let y = Math.floor(from.y - reach); y <= from.y + reach; y++) {
        const mid = { x: x + (w - 1) / 2, y: y + (h - 1) / 2 }, d = dist(mid, from);
        if (d > reach || this.bad.has(`${def.id} ${x},${y}`)) continue;
        const own = box(x, x + w - 1, y, y + h - 1);
        // the monuments prefer their square, the others leave it free
        let value = -d - (cross(own, kept) !== monument ? monument ? 20 : 60 : 0);
        for (const b of held.boxes) if (cross(own, b)) value -= monument ? 200 : 30;
        // never on what a quarter still has to take, but when there is nowhere else
        const onKept = () => Array.from({ length: w * h }, (_, i) => key(x + i % w, y + Math.floor(i / w))).some((k) => saved.has(k));
        if (saved.size && onKept()) value -= KEPT;
        if (ex) {
          if (mine.some((q) => dist(q, mid) < Math.min(6, ex.radius * 1.4))) continue;
          const n = ex.item === "meat" || ex.item === "hide" ? 6 : this.standing(mid, ex.radius, ex.item);
          if (n < ex.need) continue;
          value += Math.min(n, 24) * 1.5;
        }
        list.push({ x, y, value });
      }
    }
    let tries = 0;
    for (const { x, y } of list.sort((a, b) => b.value - a.value)) {
      const cells: Point[] = [], ring: Point[] = [];
      for (let a = -1; a <= w; a++) {
        for (let b = -1; b <= h; b++) {
          const t = { x: x + a, y: y + b }, inside = a >= 0 && b >= 0 && a < w && b < h;
          if (inside) cells.push(t);
          else if ((a >= 0 && a < w) || (b >= 0 && b < h)) ring.push(t);
        }
      }
      if (cells.some((c) => held.cells.has(key(c.x, c.y)) || p.s.paths[key(c.x, c.y)] || !revealed(p.s, p.rules, c.x, c.y)) || p.world.view.blocked!(cells)) continue;
      // a way round it, so that nothing is shut in
      if (ring.some((t) => held.cells.has(key(t.x, t.y)))) continue;
      const dry = ring.filter((t) => !p.world.water(t.x, t.y));
      if (def.needWater ? dry.length === ring.length : dry.length < ring.length / 2) continue;
      const road = this.road(dry, new Set([...held.cells, ...cells.map((c) => key(c.x, c.y))]), held.boxes, outpost);
      if (road) return { x, y, cells, road };
      if (++tries > 25) return null;
    }
    return null;
  }

  /**
   * A quarter: flat and free ground for all its box, near the fire; the camp of the pickers beside its trees and rocks.
   * No box left: farther out, then a little of another quarter's land is taken (it grows less there) rather than none at all.
   */
  private growSpot(def: BuildDef, from: Point, held: { cells: Set<string>; boxes: Box[] }, outpost: boolean, asked?: string): Spot | null {
    const stamp = this.ground();
    if (this.waits.get(def.id) === stamp) return null;
    this.search = { failed: 0, answers: 0, best: undefined };
    this.limit = { trials: TRIALS, answers: ANSWERS, more: 0 };
    let spot = this.seek(def, from, held, outpost, asked);
    // no luck near: every place in turn, the nearest first, and farther than usual
    if (!spot && this.search.best && !VITAL.includes(familyOf(def.id))) {
      this.limit = { trials: ALL_TRIALS, answers: ALL_ANSWERS, more: SPREAD };
      spot = this.seek(def, from, held, outpost, asked);
    }
    // not one place even to try: the city is full, it goes a little farther out
    while (!spot && !this.search.best && !outpost && from === this.camp && !digsOre(def) && this.wide < WIDEST) {
      this.wide++;
      spot = this.seek(def, from, held, outpost, asked);
    }
    const { failed, best } = this.search;
    if (spot || !best) {
      if (spot) this.stuck.delete(def.id);
      return spot;
    }
    // no place surely holds its medium size: the best one all the same for what cannot wait
    if (VITAL.includes(familyOf(def.id))) return { x: best.x, y: best.y, cells: [best], road: [] };
    this.waits.set(def.id, stamp);
    this.stuck.set(def.id, `je ne sais pas quoi faire : aucune place où ${def.id} atteint sa taille moyenne (${failed} essayées)`);
    return null;
  }

  /** The quarters that wait for a place, with the cause. */
  readonly stuck = new Map<string, string>();
  private waits = new Map<string, string>();
  private search: { failed: number; answers: number; best?: Point } = { failed: 0, answers: 0 };
  private limit = { trials: TRIALS, answers: ANSWERS, more: 0 };
  private tried = { stamp: "", of: new Map<string, boolean>() };
  /** Changes when a street or a building does. */
  private ground = (): string => `${Object.keys(this.p.s.paths).length} ${this.stamp()}`;

  /** Grows the quarter for nothing at `t`, piece by piece: does it reach its medium size? Past the limit of one search: no. */
  private reachesMedium(def: BuildDef, t: Point): boolean {
    const stamp = this.ground(), k = `${def.id} ${t.x},${t.y}${this.lit ? " lit" : ""}`;
    if (this.tried.stamp !== stamp) this.tried = { stamp, of: new Map() };
    let yes = this.tried.of.get(k);
    if (yes === undefined) {
      const spent = this.search.failed >= this.limit.trials || this.search.answers >= this.limit.answers;
      if (!spent) this.tried.of.set(k, yes = this.grownThere(def, t));
      if (!yes) this.search.failed++;
    }
    if (!yes) this.search.best ??= { x: t.x, y: t.y };
    return !!yes;
  }

  private grownThere(def: BuildDef, t: Point): boolean {
    const { p } = this, { s, rules, world: { view } } = p, target = def.grows!.sizes?.[1];
    if (!p.answer || !target) return true;
    this.search.answers++;
    const start = p.answer(def, startAsk(s, rules, view.growLand!(s), def.id, 0, [t])!);
    if (!start.ok) return false;
    const { names, grown, closed, relief, gate } = start, id = s.nextId;
    const q = {
      id, build: def.id, x: t.x, y: t.y, r: 0, cells: [t], gift: { site: true, units: [] },
      grow: { ...newGrow((s.seed + id * 7919) >>> 0, view.growLand!(s).level(t.x, t.y), 1), names, grown, closed, ...(relief?.some((n) => n) ? { relief } : {}), ...(gate !== undefined ? { gate } : {}) },
    } as unknown as Placed;
    setCells(q);
    const g = growsOf(rules, q)!, kept = [...this.reserved()].map((k) => k.split(",").map(Number)).filter(([x, y]) => Math.abs(x - t.x) <= g.reach && Math.abs(y - t.y) <= g.reach).map(([x, y]) => `${x - t.x},${y - t.y}`);
    // (those a research still has to open need their ground as well)
    const opened = [...new Set([...s.unlocks, ...g.kinds.flatMap((k) => this.lit?.kinds.includes(k.id) && k.unlock ? [k.unlock] : [])])];
    let state = { ...s, unlocks: opened, placed: [...s.placed, q] };
    const units = () => q.grow!.done.reduce((n, u) => n + (g.kinds.find((k) => k.id === u.kind)?.way ? 0 : u.n), 0);
    const count = (kind: string) => q.grow!.done.reduce((n, u) => n + (u.kind === kind ? u.n : 0), 0);
    // the machines it is founded for come first, and the place is worth nothing without them
    const first = (k: { id: string }) => this.lit?.kinds.includes(k.id) && !count(k.id) ? 1 : 0;
    while (units() < target) {
      const ctx = roomContext(state, rules, q, view), room = growRoom(g, q.grow!.done, [], opened, target, ctx && { ...ctx, age: Math.max(ctx.age, 1), short: () => undefined });
      const list = room.next.map((n) => g.kinds.find((k) => k.id === n)!).filter((k) => !k.way && k.role !== "monument").sort((a, b) => first(b) - first(a) || (a.role ? 1 : 0) - (b.role ? 1 : 0) || count(a.id) - count(b.id));
      // nothing may be added for another reason than the ground
      if (!list.length) return true;
      let more = false;
      for (const kind of list) {
        // the limit of one search, not the ground: what has grown so far is trusted
        if (this.search.answers >= this.limit.answers) return true;
        q.grow!.order = { units: [{ kind: kind.id, n: 1 }], got: [] } as unknown as NonNullable<Placed["grow"]>["order"];
        const ask = askOf({ s: state, rules, view } as unknown as Ctx, q);
        this.search.answers++;
        const a = p.answer(def, { ...ask, blocked: [...ask.blocked, ...kept] });
        delete q.grow!.order;
        if ((!a.ok || !a.steps.length) && first(kind)) return false;
        if (!a.ok || !a.steps.length) continue;
        Object.assign(q.grow!, { names: a.names, grown: a.grown, closed: a.closed, ...(a.relief ? { relief: a.relief } : {}) });
        q.grow!.done = merged([...unitsOf(q.grow!.done), kind.id]);
        setCells(q);
        state = { ...state, placed: [...s.placed, q] };
        more = true;
        break;
      }
      if (!more) return false;
    }
    return true;
  }

  /** Poles one of which must reach the next quarter (lever/power.ts), how far each reaches, and the machines it is founded for. */
  lit?: { poles: Point[]; radius: number; kinds: string[] };

  /** The start nearest to one of these poles with a tile in its reach. */
  private byPole(def: BuildDef, held: { cells: Set<string>; boxes: Box[] }): Spot | null {
    const { poles, radius } = this.lit!, land = this.p.world.view.growLand!(this.p.s), far = radius + 4;
    const list = poles.flatMap((at) => Array.from({ length: (2 * far + 1) ** 2 }, (_, i) => ({ x: Math.round(at.x) - far + i % (2 * far + 1), y: Math.round(at.y) - far + Math.floor(i / (2 * far + 1)), at })));
    this.search.failed = 0;
    for (const t of list.sort((a, b) => dist(a, a.at) - dist(b, b.at))) {
      if (this.bad.has(`${def.id} ${t.x},${t.y}`) || this.overOre(def, t) || !this.allowed(def, t, held.cells)) continue;
      if (!this.startOf(def, t, land)?.some((c) => dist(c, t.at) < radius) || !this.stands(def, t, false, held) || !this.reachesMedium(def, t)) continue;
      return { x: t.x, y: t.y, cells: [{ x: t.x, y: t.y }], road: [] };
    }
    return null;
  }

  private seek(def: BuildDef, from: Point, held: { cells: Set<string>; boxes: Box[] }, outpost: boolean, asked?: string): Spot | null {
    if (this.lit) return this.byPole(def, held);
    // the pickers stand by what they take, the street comes to them
    if (def.id.startsWith("grow_harvest") && !outpost && from === this.camp) {
      const spot = this.boxSpot(def, from, held, outpost, asked, 0, QUARTERS);
      if (spot) return spot;
    }
    const town = ofTown(def.id) && !outpost && from === this.camp;
    const touches = (t: Point) => this.townLands().some((o) => gap(o, this.planned(def, t, false)) <= LINK);
    const islet = outpost || from !== this.camp ? null : this.islets.find(def);
    if (islet && (!town || touches(islet)) && !this.round(islet)) return { ...islet, cells: [islet], road: [] };
    const planned = outpost || from !== this.camp || def.grows!.kinds.some((k) => k.near === "ore") ? null : this.plan.quarter(def, asked);
    const along = planned && { ...planned, cells: [planned], road: [] };
    // one far round the water is compared with the free ground instead
    if (along && (!town || touches(along)) && !this.round(along)) {
      // a street far out is worth less than free ground against the town
      const boxed = town ? this.boxSpot(def, from, held, outpost, asked, 0, QUARTERS) : null;
      return boxed && this.scattered(def, boxed) + BY_STREET < this.scattered(def, along) ? boxed : along;
    }
    // the places refused out of town do not count against those of the town
    this.search.failed = 0;
    const far = QUARTERS + this.spread() + this.limit.more, at = (reach: number, lap: number) => this.boxSpot(def, from, held, outpost, asked, lap, reach);
    // a mine has no choice: its deposit is where it is
    const mines = def.grows!.kinds.some((k) => k.near === "ore"), item = asked ?? "stone";
    let boxed = at(QUARTERS, 0) ?? (far > QUARTERS && !mines ? at(far, 0) : null) ?? at(far, mines ? CROWDED : SQUEEZE);
    // no room by this deposit: the next one, farther, with its road (one still in the fog is seen first: `hidden`)
    for (let k = 0; mines && !boxed && k < DEPOSITS; k++) {
      const ore = this.source(item, true);
      if (!ore || !revealed(this.p.s, this.p.rules, ore.x, ore.y)) break;
      this.shut.set(item, [...this.shut.get(item) ?? [], ore]);
      this.far.delete(`${item} seam`);
      boxed = at(QUARTERS, 0) ?? at(far, CROWDED);
    }
    // out of town along a road only when that is the nearer of the two
    return along && (!boxed || this.scattered(def, along) < this.scattered(def, boxed)) ? along : boxed;
  }

  /** The land the city counts for a quarter that stands: far out all of it, else what it is likely to take and has grown on. */
  private living = (q: Placed): Box => this.isOutpost(q) ? boxOf(q.build, q, true) : livingLand({ build: q.build, x: q.x, y: q.y, side: q.grow!.gate, grown: boundsOf(this.p.s, q) });
  /** The land planned for a new one. */
  private planned(def: BuildDef, at: Point, outpost: boolean): Box {
    return outpost ? boxOf(def.id, at, true) : landAt(likely(def.id, BOXES[def.id] ?? BIG), at);
  }

  /** What the quarters of the city, but `but`, still lack of their medium size. */
  private claims = (but?: number) => this.p.s.placed.filter((q) => q.grow && !q.part && q.id !== but && !this.isOutpost(q)).map((q) => claimFor(this.p.s, this.p.rules, q));
  /** May a quarter whose start is `c` grow on this tile? */
  private growable(cells: Set<string>): (x: number, y: number, c: Point) => boolean {
    const { s, world } = this.p, land = world.view.growLand!(s), street = (k: string) => !!s.paths[k];
    return (x, y, c) => !cells.has(key(x, y)) && offStreets(street, x, y) && !land.water(x, y) && Math.abs(land.level(x, y) - land.level(c.x, c.y)) <= GROW_GAP;
  }

  /** The ground kept for them: streets, short cuts and lone buildings go round it. */
  reserved(but?: number): ReadonlySet<string> {
    const { paths } = this.p.s, stamp = `${this.stamp()} ${but}`;
    if (this.saved.paths !== paths || this.saved.stamp !== stamp) this.saved = { paths, stamp, tiles: reservedOf(this.claims(but), this.growable(this.held().cells)) };
    return this.saved.tiles;
  }
  private saved = { paths: {} as object, stamp: "", tiles: new Set<string>() as ReadonlySet<string> };

  /** Does a new quarter there, and those about it, still find their medium size (../cityMayor/room.ts)? */
  private roomFor(def: BuildDef, cells: Set<string>): (at: Point) => boolean {
    const claims = this.claims(), open = this.growable(cells);
    return (at) => leavesRoom(claims, claimOf(def.id, at), open);
  }

  /** Tiles from the camp to the land of a town quarter there, and what it stands apart from the others. */
  private scattered(def: BuildDef, t: Point): number {
    const land = this.planned(def, t, false), mid = { x: (land.x0 + land.x1) / 2, y: (land.y0 + land.y1) / 2 };
    return dist(mid, this.camp) + misfit(this.townLands(), land, this.unbridged) + this.round(t);
  }
  private round = (t: Point): number => goesRound(this.p, this.camp, t);
  private unbridged = (x: number, y: number): boolean => this.p.world.water(x, y) && !this.p.s.paths[key(x, y)];
  private townLands = (): Box[] => [this.plaza(PLAZA), ...this.p.s.placed.filter((q) => q.grow && !q.part && ofTown(q.build) && !this.isOutpost(q)).map((q) => this.living(q))];

  /** `lap`: the share of the box that may lie on the boxes of the others. */
  private boxSpot(def: BuildDef, from: Point, held: { cells: Set<string>; boxes: Box[] }, outpost: boolean, asked: string | undefined, lap: number, most: number): Spot | null {
    const { p } = this, land = p.world.view.growLand!(p.s), picks = def.id.startsWith("grow_harvest"), plaza = this.plaza(PLAZA);
    // a quarter of mines is founded beside a deposit, never on one (campRefusal)
    const mines = def.grows!.kinds.some((k) => k.near === "ore"), ore = mines ? this.source(asked ?? "stone", true) : null;
    if (mines && !ore) return null;
    const near = def.grows!.reach - 4, about = (item: string) => (this.beyond(ore!) ? p.world.around(ore!.x, ore!.y, 60).filter((s) => s.item === item && p.world.view.amount?.(s.x, s.y) !== undefined) : this.seams(item)).filter((s) => dist(s, ore!) < 60);
    const seams = mines ? about(asked ?? "stone") : [], digs = (list: Point[], t: Point) => list.some((s) => Math.abs(s.x - t.x) <= near && Math.abs(s.y - t.y) <= near);
    // the other deposits this quarter could dig from the same place
    const also = mines ? [...new Set(def.grows!.kinds.flatMap((k) => k.near === "ore" ? this.p.def(k.gives!.work!.build).extractor?.item ?? [] : []))].filter((i) => i !== (asked ?? "stone")).map(about).filter((l) => l.length) : [];
    if (ore) from = ore, outpost ||= this.isOutpost(ore);
    // room is left about the deposits for a mine, but by those who want that very thing
    const keep = picks ? [...new Set(p.rules.builds.flatMap((b) => b.age <= p.s.age + 1 && b.extractor && b.extractor.item !== asked ? [b.extractor.item] : []))].flatMap(this.seams).filter((s) => dist(s, from) < 90) : [];
    const town = ofTown(def.id) && !outpost ? this.townLands() : null;
    const keptBoxes = this.p.s.placed.filter((q) => q.grow && !q.part).map((q) => {
      const b = this.living(q);
      return town && ofTown(q.build) ? crowded(b) : b;
    });
    const reach = mines ? 26 : outpost ? 20 : picks ? 58 : most, step = outpost ? 1 : 2, list: { x: number; y: number; value: number }[] = [];
    for (let x = Math.floor(from.x) - reach; x <= from.x + reach; x += step) {
      for (let y = Math.floor(from.y) - reach; y <= from.y + reach; y += step) {
        const d = dist({ x, y }, from), own = this.planned(def, { x, y }, outpost);
        if (d > reach || this.bad.has(`${def.id} ${x},${y}`) || (!outpost && cross(own, plaza))) continue;
        const others = keptBoxes.filter((b) => cross(own, b));
        if (others.length && !lap) continue;
        if (!mines && !outpost && this.overOre(def, { x, y })) continue;
        if (keep.some((s) => within(box(own.x0 - MINES, own.x1 + MINES, own.y0 - MINES, own.y1 + MINES), s.x, s.y))) continue;
        const level = land.level(x, y);
        let good = 0, all = 0, over = 0;
        for (let a = own.x0; a <= own.x1; a += 2) {
          for (let b = own.y0; b <= own.y1; b += 2) {
            const k = key(a, b);
            all++;
            if (others.some((o) => within(o, a, b))) over++;
            if (!land.water(a, b) && Math.abs(land.level(a, b) - level) <= 4 && !held.cells.has(k) && !p.s.paths[k]) good++;
          }
        }
        const share = good / all;
        if (share < (outpost || mines ? 0.4 : 0.6) || over / all > lap) continue;
        // the middle of the box is what must be near, not the door
        let value = -dist({ x: (own.x0 + own.x1) / 2, y: (own.y0 + own.y1) / 2 }, from) - 70 * (1 - share) - 200 * over / all;
        for (const l of also) if (digs(l, { x, y })) value += TWICE;
        if (town) value -= misfit(town, own, this.unbridged);
        // across the water it is as far as the walk there
        if (!outpost && !mines) value -= this.round({ x, y });
        if (picks) {
          for (const [item, want, worth] of [["wood", 16, 2], ["stone", 9, 2.5], ["fiber", 10, 0.7], ["meat", 4, 1.5], ["hide", 3, 1]] as const) {
            const n = Math.min(want, this.standing({ x, y: y - 2 }, item === "meat" || item === "hide" ? 9 : 5, item));
            // the thing this camp is put up for comes before all the others
            value += worth * n * (!asked ? 1 : item === asked ? 6 : 0.3);
          }
          if (asked) {
            const n = this.standing({ x, y: y - 2 }, asked === "meat" || asked === "hide" ? 9 : 5, asked);
            if (n < (p.rules.builds.find((b) => b.extractor?.item === asked)?.extractor?.need ?? 3)) continue;
            value += 10 * Math.min(12, n);
          }
        }
        list.push({ x, y, value });
      }
    }
    let tries = 0;
    const shut: Point[] = [], mine = `${def.id} ${asked ?? "stone"}`, was = mines ? this.dug.get(mine) : undefined;
    // (the place found a moment ago, before the mayor went for the pieces: still good, it is the one)
    if (was && digs(seams, was) && this.allowed(def, was, held.cells) && this.stands(def, was, outpost, held) && this.reaches(def, was, asked ?? "stone")) return { x: was.x, y: was.y, cells: [{ x: was.x, y: was.y }], road: [] };
    const room = this.roomFor(def, held.cells);
    for (const t of list.sort((a, b) => b.value - a.value)) {
      if (!mines && !outpost && !room(t)) continue;
      // no way to the deposit from there: none from the tiles beside either
      if (mines && (!digs(seams, t) || shut.some((q) => dist(q, t) < 4))) continue;
      if (!this.allowed(def, t, held.cells)) continue;
      const stands = this.stands(def, t, outpost, held);
      if (stands && (!mines || this.reaches(def, t, asked ?? "stone"))) {
        if (!mines && !outpost && !this.reachesMedium(def, t)) {
          if (this.search.failed >= this.limit.trials) return null;
          continue;
        }
        if (mines) this.dug.set(mine, { x: t.x, y: t.y });
        return { x: t.x, y: t.y, cells: [{ x: t.x, y: t.y }], road: [] };
      }
      // (a mine that stands and does not reach the ore says nothing of the tiles beside: from two tiles on it may)
      if (!stands || !mines) this.bad.add(`${def.id} ${t.x},${t.y}`), shut.push(t);
      if (++tries > (mines ? MINE_TRIES : 30)) return null;
    }
    return null;
  }

  /** Where a quarter of mines was last found to stand, for each thing it digs. */
  private dug = new Map<string, Point>();

  /** The deposit a quarter of mines would dig, when nobody has seen it yet. */
  hidden(def: BuildDef, item = "stone"): Point | null {
    const at = def.grows?.kinds.some((k) => k.near === "ore") ? this.source(item, true) : null;
    return at && !revealed(this.p.s, this.p.rules, at.x, at.y) ? at : null;
  }

  /** May a quarter be founded on this tile? */
  private allowed(def: BuildDef, t: Point, taken: Set<string>): boolean {
    const { s, rules, world: { view } } = this.p;
    return !taken.has(key(t.x, t.y)) && !view.blocked!([t]) && revealed(s, rules, t.x, t.y) && !campRefusal(s, rules, view, def, [t]);
  }

  /** Does its start find its room there, with a way to the city? The path comes once it stands (`connect`). */
  private stands(def: BuildDef, t: Point, outpost: boolean, held = this.held()): boolean {
    const start = this.startOf(def, t, this.p.world.view.growLand!(this.p.s));
    if (!start) return false;
    const mine = new Set([...held.cells, ...start.map((c) => key(c.x, c.y))]);
    if (outpost || this.road(this.around(start, mine), mine, held.boxes, false)) return true;
    if (!digsOre(def)) return false;
    // a deposit over the water: its bridge, when the rules allow one that long, else the research of it (`overWater`)
    const over = this.road(this.around(start, mine), mine, held.boxes, false, 1), { s, rules, world } = this.p;
    if (!over || over.filter((c) => world.water(c.x, c.y)).length > bridgeLimit(s, rules)) return false;
    this.overWater = true;
    return bridgeCost(s, rules) !== undefined;
  }

  /** Would a quarter of mines founded at `t` grow a mine of `item`? Tried with the generator: the way to a deposit may be shut. */
  private reaches(def: BuildDef, t: Point, item: string): boolean {
    const { p } = this, { s, rules, world: { view } } = p;
    const kind = def.grows!.kinds.find((k) => k.near === "ore" && p.def(k.gives!.work!.build).extractor?.item === item);
    if (!p.answer || !kind) return true;
    const start = p.answer(def, startAsk(s, rules, view.growLand!(s), def.id, 0, [t])!);
    return start.ok && p.answer(def, firstAsk(s, rules, view, def.id, t, start, kind.id)).ok;
  }

  /** The tiles the start of a quarter takes at `t`, or null: no room. Nobody to ask the generator at once: its first tile. */
  private startOf(def: BuildDef, t: Point, land: GrowGround): Point[] | null {
    const { p } = this;
    if (!p.answer) return [t];
    const answer = p.answer(def, startAsk(p.s, p.rules, land, def.id, 0, [t])!);
    return answer.ok ? [...answer.grown, ...answer.closed].map((c) => ({ x: t.x + c[0], y: t.y + c[1] })) : null;
  }

  /** Is this tile on the land kept for a quarter? */
  kept = (t: Point) => this.held().boxes.some((b) => within(b, t.x, t.y));

  /** The free dry tiles that touch these cells. */
  private around(cells: Point[], taken: Set<string>): Point[] {
    const out = new Map<string, Point>();
    for (const c of cells) {
      for (const [dx, dy] of SIDES) {
        const t = { x: c.x + dx, y: c.y + dy }, k = key(t.x, t.y);
        if (!taken.has(k) && !this.p.world.water(t.x, t.y)) out.set(k, t);
      }
    }
    return [...out.values()];
  }

  /** The tiles from which a path enters: beside a quarter, those at a level its courts open on. */
  private gates(q: Placed, taken: Set<string>): Point[] {
    const list = this.around(q.cells, taken);
    if (!q.grow?.grown.length || !courtOf(q).size) return list;
    const court = courtOf(q), levels = levelsOf(q), at = this.p.world.view.growLand!(this.p.s).level;
    const good = list.filter((t) => [-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => {
      const k = key(t.x + dx, t.y + dy);
      return court.has(k) && opensOn(at(t.x, t.y), levels.get(k)!);
    })));
    return good.length ? good : list;
  }

  /** A pole needs no path: any free tile, in reach of the pole at `at` and the nearest to `to`. */
  private polePlace(def: BuildDef, at: Point, to: Point, taken: Set<string>): Spot | null {
    const { p } = this, reach = def.pole!.radius * 2 - 1.5;
    let best: Spot | null = null, left = dist(at, to) - 1;
    for (let x = Math.ceil(at.x - reach); x <= at.x + reach; x++) {
      for (let y = Math.ceil(at.y - reach); y <= at.y + reach; y++) {
        const cells = [{ x, y }], d = dist({ x, y }, to);
        if (d >= left || dist({ x, y }, at) > reach || taken.has(key(x, y)) || p.s.paths[key(x, y)] || this.bad.has(`${def.id} ${x},${y}`) || !revealed(p.s, p.rules, x, y) || p.world.view.blocked!(cells)) continue;
        [best, left] = [{ x, y, cells, road: [] }, d];
      }
    }
    return best ?? this.poleRound(def, at, to, taken);
  }

  /** No tile nearer to `to`: the first pole of the shortest line round what is in the way, from any pole joined to `at`. */
  private poleRound(def: BuildDef, at: Point, to: Point, taken: Set<string>): Spot | null {
    const { p } = this, reach = def.pole!.radius * 2 - 1.5, near = def.pole!.radius - 0.5, PAD = 40, STEP = 2;
    const line: Point[] = [at], rest = p.all(def.id).filter((q) => q.x !== at.x || q.y !== at.y);
    for (let i = 0; i < line.length; i++) for (const q of [...rest]) if (dist(q, line[i]) <= def.pole!.radius * 2) line.push(...rest.splice(rest.indexOf(q), 1));
    let left: Point[] = [];
    for (let x = Math.min(at.x, to.x) - PAD; x <= Math.max(at.x, to.x) + PAD; x += STEP) {
      for (let y = Math.min(at.y, to.y) - PAD; y <= Math.max(at.y, to.y) + PAD; y += STEP) {
        const t = { x: Math.round(x), y: Math.round(y) }, k = key(t.x, t.y);
        if (!taken.has(k) && !p.s.paths[k] && !this.bad.has(`${def.id} ${k}`) && revealed(p.s, p.rules, t.x, t.y) && !p.world.view.blocked!([t])) left.push(t);
      }
    }
    // pole by pole, each tile with the first pole of its line
    let front = line.map((q) => ({ at: q, first: null as Point | null }));
    while (front.length) {
      const next: typeof front = [];
      for (const f of front) {
        left = left.filter((t) => {
          if (dist(t, f.at) > reach) return true;
          next.push({ at: t, first: f.first ?? t });
          return false;
        });
      }
      const end = next.filter((f) => dist(f.at, to) < near)[0]?.first;
      if (end) return { ...end, cells: [end], road: [] };
      front = next;
    }
    return null;
  }

  /** What the paths of the city are joined to: the first homes, before them the fire (a fire may touch two paths that do not meet). */
  private heart(): Placed | undefined {
    const near = this.p.s.placed.filter((b) => !b.part && dist(b, this.camp) < 40 && !this.p.def(b.build).salvage);
    const home = near.find((b) => b.build === "grow_home1" && b.grow?.grown.length);
    // the first path starts at the fire
    return home?.cells.some((c) => [-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => this.p.s.paths[key(c.x + dx, c.y + dy)]))) ? home : near.find((b) => !b.grow && dist(b, this.camp) < 20);
  }

  /** All the quarters as they stand, for what is kept from them: worked out once for each list of buildings. */
  private stamp(): string {
    const { placed } = this.p.s;
    if (this.stamped.placed !== placed) this.stamped = { placed, stamp: `${placed.length} ${growStamp(placed)}` };
    return this.stamped.stamp;
  }
  private stamped = { placed: [] as readonly Placed[], stamp: "" };

  private net = { stamp: "", paths: {} as object, tiles: new Set<string>() };

  /** The tiles of path joined to the first home, by paths and by the courts of the quarters (as graph.ts joins them). */
  streets(): Set<string> {
    const { s, world } = this.p, { paths, placed } = s, stamp = this.stamp();
    if (this.net.paths === paths && this.net.stamp === stamp) return this.net.tiles;
    const first = this.heart(), line: Point[] = [];
    const courts = courtTiles(s), built = new Set(placed.flatMap((q) => q.cells.map((c) => key(c.x, c.y)))), at = world.view.growLand!(s).level, seen = new Set<string>();
    const wall = (x: number, y: number) => !paths[key(x, y)] && !courts.has(key(x, y)) && (built.has(key(x, y)) || world.water(x, y));
    const grow = (x: number, y: number, door: boolean) => {
      const from = courts.get(key(x, y));
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const k = key(x + dx, y + dy), court = courts.get(k);
          if (seen.has(k) || (!paths[k] && court === undefined)) continue;
          // never through the corner between two buildings
          if (!door && dx && dy && wall(x + dx, y) && wall(x, y + dy)) continue;
          if (from !== undefined && court !== undefined ? Math.abs(from - court) > 1 : from !== undefined ? !opensOn(at(x + dx, y + dy), from) : court !== undefined && !opensOn(at(x, y), court)) continue;
          seen.add(k), line.push({ x: x + dx, y: y + dy });
        }
      }
    };
    for (const c of first?.cells ?? []) grow(c.x, c.y, true);
    for (let i = 0; i < line.length; i++) grow(line[i].x, line[i].y, false);
    this.net = { stamp, paths, tiles: new Set([...seen].filter((k) => paths[k])) };
    return this.net.tiles;
  }

  private routes = { stamp: "", paths: {} as object, index: newGraphIndex(), known: new Map<number, boolean>() };

  /** Is this building joined to the first home by the paths of the city, for the people of the game? A piece of a quarter is reached by its quarter. */
  linked(q: Placed): boolean {
    const { s, rules, world } = this.p, id = q.part?.of ?? q.id, r = this.routes, stamp = this.stamp();
    if (r.stamp !== stamp || r.paths !== s.paths) this.routes = { stamp, paths: s.paths, index: newGraphIndex(), known: new Map() };
    const { known, index } = this.routes, was = known.get(id);
    if (was !== undefined) return was;
    const heart = this.heart();
    const yes = !!heart && (heart.id === id ? this.streets().size > 0 : routeSpan(s, heart.id, id, rules, world.view, index) !== null);
    known.set(id, yes);
    return yes;
  }

  /**
   * The tiles to lay from one of `starts` to the nearest path of the city (of the outpost). A first building gets a
   * path round it. Null: no way on dry land. `wet`: tiles of water a bridge may cross.
   */
  private road(starts: Point[], taken: Set<string>, boxes: Box[], outpost: boolean, wet = 0, to?: Set<string>): Point[] | null {
    const { p } = this, free = starts.filter((t) => !taken.has(key(t.x, t.y)));
    // toward one place: a new tile costs little more than one that stands, else the way round would always win
    const [old, fresh, crossed] = to ? [3, 4, 24] : [1, 2, 8];
    const goal = to ?? this.ends(starts, outpost);
    if (!goal.size) return free;
    if (free.some((t) => goal.has(key(t.x, t.y)))) return [];
    const cost = new Map<string, number>(), from = new Map<string, Point>(), rows: Point[][] = [free], saved = this.reserved();
    for (const t of free) cost.set(key(t.x, t.y), 0);
    // round the city, or round the hamlet
    const [mid, most] = free.length && this.beyond(free[0]) ? [free[0], 80] : [this.camp, STREETS];
    for (let c = 0; c < rows.length && c < 700; c++) {
      for (const t of rows[c] ?? []) {
        const k = key(t.x, t.y);
        if (cost.get(k) !== c) continue;
        if (goal.has(k)) {
          const way: Point[] = [];
          for (let q: Point | undefined = t; q; q = from.get(key(q.x, q.y))) if (!p.s.paths[key(q.x, q.y)]) way.push(q);
          return way;
        }
        for (const [dx, dy] of SIDES) {
          const q = { x: t.x + dx, y: t.y + dy }, kq = key(q.x, q.y), water = p.world.water(q.x, q.y);
          if (taken.has(kq) || (water && !wet) || dist(q, mid) > most || !revealed(p.s, p.rules, q.x, q.y)) continue;
          // a path across the land of a quarter would stop its growth
          const next = c + (p.s.paths[kq] ? old : (water ? 7 : fresh) + (saved.has(kq) ? 2 * crossed : boxes.some((b) => within(b, q.x, q.y)) ? crossed : 0));
          if (next >= (cost.get(kq) ?? Infinity)) continue;
          cost.set(kq, next);
          (rows[next] ??= []).push(q);
          from.set(kq, t);
        }
      }
      delete rows[c];
    }
    return null;
  }

  /** The paths a new building may be joined to: those of the city, or of its outpost. */
  private ends(starts: Point[], outpost: boolean): Set<string> {
    return outpost ? new Set(Object.keys(this.p.s.paths).filter((k) => {
      const [x, y] = k.split(",").map(Number);
      return dist({ x, y }, starts[0] ?? this.camp) < 30;
    })) : this.streets();
  }

  /** A long way becomes a street of the city (countryRoad.ts); a short one, or none for a street: `way` as it is. */
  private street(starts: Point[], way: Point[], held: { cells: Set<string>; boxes: Box[] }, outpost: boolean, bridge = false): Point[] {
    if (way.length < SHORT) return way;
    const free = starts.filter((t) => !held.cells.has(key(t.x, t.y)));
    return countryRoad(this.p, { starts: free, goal: this.ends(starts, outpost), taken: held.cells, boxes: held.boxes, saved: this.reserved(), centre: this.camp, bridge }) ?? way;
  }

  /** The path to lay for a building put up at `spot`: traced once the place is chosen, `spot.road` only finds it. */
  roadTo(spot: Spot, outpost: boolean): Point[] {
    const held = this.held();
    for (const c of spot.cells) held.cells.add(key(c.x, c.y));
    return this.street(this.around(spot.cells, held.cells), spot.road, held, outpost);
  }

  /** The tiles that make the way from `a` to `b` more direct; empty or null: nothing to gain, or no way on dry land. */
  shortcut(a: Placed, b: Placed): Point[] | null {
    const { p } = this, held = this.held(), goal = new Set(this.around(b.cells, held.cells).map((t) => key(t.x, t.y)).filter((k) => p.s.paths[k]));
    return goal.size ? this.road(this.gates(a, held.cells), held.cells, held.boxes, false, 0, goal) : null;
  }

  /** The path that joins a building to the city, with a bridge when it must be (`wet` tiles of water); null: joined already, or no way. */
  link(q: Placed, bridge = false): { tiles: Point[]; wet: number } | null {
    if (this.linked(q)) return null;
    const held = this.held(), gates = this.gates(q, held.cells), way = this.road(gates, held.cells, held.boxes, false, bridge ? 1 : 0);
    if (!way?.length) return null;
    const tiles = this.street(gates, way, held, false, bridge);
    return { tiles, wet: tiles.filter((t) => !this.p.s.paths[key(t.x, t.y)] && this.p.world.water(t.x, t.y)).length };
  }
}
