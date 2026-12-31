/** The tiles a growing building takes and the parts it opens: what each part gets from the units grown. */

import { startLimit } from "../goods/limits.ts";
import { placedOf } from "../common.ts";
import { placesOf } from "../conf.ts";
import type { Ctx } from "../ctx.ts";
import { courtsChanged } from "../people/detour.ts";
import { dismiss } from "../people/leaving.ts";
import { clearGround } from "../land/clearing.ts";
import { centerOf, tileKey } from "../roads/graph.ts";
import { extractorOf } from "../sites/levels.ts";
import { zoneAt } from "../work/zones.ts";
import { partBuild } from "../work/tableWork.ts";
import { supplyAround } from "../goods/supply.ts";
import { nearSpots } from "../quarters/room.ts";
import type { GrowAnswer, GrowCell, GrowsDef } from "./types.ts";
import { givesItem, harvestRuleFor } from "../rules/lookup.ts";
import type { GameState, Placed, Point, Rules } from "../types.ts";
import { defOf, growsOf, kindOf, baseCells } from "./lookup.ts";
import { growBlocked } from "./land.ts";

export const where = (p: Placed, cells: GrowCell[]): Point[] => cells.map((k) => ({ x: p.x + k[0], y: p.y + k[1] }));

/** Is this answer one the building can take? `free`: what stood may have moved (a unit taken out). */
export function fits(c: Ctx, p: Placed, a: GrowAnswer & { ok: true }, free = false): boolean {
  const g = growsOf(c.rules, p)!, grow = p.grow!;
  if (!Array.isArray(a.names) || !a.names.every((n) => typeof n === "string") || !Array.isArray(a.grown) || !Array.isArray(a.closed)) return false;
  const cell = (k: GrowCell) => Array.isArray(k) && k.length === 5 && k.every(Number.isInteger) && k[2] >= 0 && k[2] < a.names.length && Math.abs(k[0]) <= g.reach && Math.abs(k[1]) <= g.reach;
  if (!a.grown.every(cell) || !a.closed.every(cell) || !a.grown.length) return false;
  if (a.relief && (!Array.isArray(a.relief) || a.relief.length !== a.grown.length + a.closed.length || !a.relief.every((n) => Number.isInteger(n)))) return false;
  // what stood stays, as it was
  const same = (k: GrowCell, i: number) => {
    const n = a.grown[i];
    return !!n && n[0] === k[0] && n[1] === k[1] && a.names[n[2]] === grow.names[k[2]] && n[3] === k[3] && n[4] === k[4] && (a.relief?.[i] ?? 0) === (grow.relief?.[i] ?? 0);
  };
  if ((!free && !grow.grown.every(same)) || !Array.isArray(a.steps)) return false;
  const no = new Set(growBlocked(c.s, c.rules, c.view?.growLand?.(c.s), p.id, grow.grown.length ? undefined : a.gate));
  return [...a.grown, ...a.closed].every((k) => !no.has(`${k[0]},${k[1]}`));
}

/** The building at a tile: the part that holds it, else the building itself. */
export function buildingAt(s: GameState, x: number, y: number): Placed | undefined {
  const here = s.placed.filter((p) => p.cells.some((k) => k.x === x && k.y === y));
  return here.find((p) => p.part) ?? here[0];
}

/** Keeps what a part gets from its building as the rules say it now. */
export function tune(c: Ctx, p: Placed, crew = Infinity): void {
  const of = placedOf(c.s, p.part!.of), g = of && growsOf(c.rules, of), w = g && kindOf(g, p.part!.kind)?.gives?.work, more = p.part!.n - 1;
  // a kind the building no longer grows (the relay of the first depot): its part stands, nobody works there
  if (g && !kindOf(g, p.part!.kind)) p.part!.porters = 0, p.conf = { ...p.conf, off: true };
  if (!w) return;
  // a table that was worked by hand when it grew (an older save) is taken over by the workers
  if (w.worked && p.build === w.build) p.build = partBuild(c.rules, of!.build, p.part!.kind, w.build);
  if (w.porters) p.part!.porters = w.porters * p.part!.n;
  else delete p.part!.porters;
  if (w.radius && more) p.part!.radius = w.radius * more;
  else delete p.part!.radius;
  reachWild(c, g!, p);
  reachPlanted(c, of!, p);
  reachDeposits(c, of!, g!, p);
  trim(c, p, crew);
}

/** More people, or a higher number, than the part has places (an older save): the number comes down, they are free. */
function trim(c: Ctx, p: Placed, crew = Infinity): void {
  const places = placesOf(defOf(c.rules, p.build)!, p);
  // all the places is what a part has when no number is given
  if (p.conf?.crew !== undefined && p.conf.crew > places) {
    delete p.conf.crew;
    if (!Object.keys(p.conf).length) delete p.conf;
  }
  if (crew > places) dismiss(c, p, places);
}

/** The distances from `mid` to a list of spots, sorted; kept while the list is kept (nearSpots keeps its lists). */
const gapsKept = new WeakMap<Point[], { x: number; y: number; gaps: number[] }>();
function gapsTo(list: Point[], mid: Point): number[] {
  const kept = gapsKept.get(list);
  if (kept && kept.x === mid.x && kept.y === mid.y) return kept.gaps;
  const gaps = list.map((t) => Math.hypot(t.x - mid.x, t.y - mid.y)).sort((a, b) => a - b);
  gapsKept.set(list, { x: mid.x, y: mid.y, gaps });
  return gaps;
}

/** A mine reaches from where it stands to the deposits that made it possible, as many as it needs. */
function reachDeposits(c: Ctx, of: Placed, g: GrowsDef, p: Placed): void {
  const k = kindOf(g, p.part!.kind), ex = defOf(c.rules, p.build)?.extractor;
  if (k?.near !== "ore" || !ex || !c.view) return;
  const mid = centerOf(p), gaps = gapsTo(nearSpots(c.s, c.rules, c.view, of, g.reach, k) ?? [], mid);
  const far = Math.ceil((gaps[Math.min(ex.need, gaps.length) - 1] ?? 0) - ex.radius);
  if (far > (p.part!.radius ?? 0)) p.part!.radius = far;
}

/** The posts of the harvest camp stand among its houses and groves, where nothing wild is left: each reaches so many tiles more. */
const AMID: Readonly<Record<string, number>> = { grow_harvest1: 6 };

function reachWild(c: Ctx, g: GrowsDef, p: Placed): void {
  const more = AMID[g.config];
  if (more && defOf(c.rules, p.build)?.extractor) p.part!.radius = (p.part!.radius ?? 0) + more;
}

/** A post of the building reaches all that its nurseries plant of what it takes on (the reaper the wheat). */
function reachPlanted(c: Ctx, of: Placed, p: Placed): void {
  const ex = defOf(c.rules, p.build)?.extractor;
  if (!ex) return;
  const mid = centerOf(p);
  for (const q of c.s.placed) {
    const pl = q.part?.of === of.id ? defOf(c.rules, q.build)?.planter : undefined;
    if (!pl || !givesItem(harvestRuleFor(c.rules, pl.sheet, pl.label), ex.item)) continue;
    const zone = zoneAt(c.s, c.rules, q)!, far = Math.ceil(Math.hypot(zone.mid.x - mid.x, zone.mid.y - mid.y) + zone.radius) - ex.radius;
    if (far > (p.part!.radius ?? 0)) p.part!.radius = far;
  }
}

/**
 * The zone of a part, for the page (zones.ts). `units`: an order being made, `next` is the radius once it is grown.
 */
export function partReach(s: GameState, rules: Rules, part: Placed, units: { kind: string; n: number }[] = []): { x: number; y: number; radius: number; next: number; tiles?: Point[] } | null {
  const zone = zoneAt(s, rules, part), of = part.part && placedOf(s, part.part.of);
  if (!zone) return null;
  const more = of ? (kindOf(growsOf(rules, of)!, part.part!.kind)?.gives?.work?.radius ?? 0) * units.reduce((n, u) => n + (u.kind === part.part!.kind ? u.n : 0), 0) : 0;
  // a part not tuned yet has not got its reach past the camp: it comes with the order
  const past = more && !part.part!.radius ? AMID[growsOf(rules, of!)!.config] ?? 0 : 0;
  return { ...zone.mid, radius: zone.radius, next: zone.radius + more + (extractorOf(defOf(rules, part.build), part) ? past : 0) };
}

/** A post's plants are counted round its middle; with too few it stands all the same (and says so). */
export function resupply(c: Ctx, p: Placed): void {
  const ex = extractorOf(defOf(c.rules, p.build), p);
  if (ex && c.view?.near) p.supply = supplyAround(c.s, c.rules, c.view, ex, centerOf(p));
}

/**
 * A unit that works: the first of a kind opens a part (a building of its own, on the tiles it grew), the next ones
 * raise it and add their tiles.
 */
export function openPart(c: Ctx, p: Placed, kind: string, tiles: GrowCell[]): void {
  const work = kindOf(growsOf(c.rules, p)!, kind)?.gives?.work, cells = where(p, tiles);
  if (work && cells.length) {
    let q = c.s.placed.find((q) => q.part?.of === p.id && q.part.kind === kind);
    if (q) {
      q.part!.n++;
      q.cells = [...q.cells, ...cells];
    } else {
      q = { id: c.s.nextId++, build: partBuild(c.rules, p.build, kind, work.build), part: { of: p.id, kind, n: 1 }, x: cells[0].x, y: cells[0].y, r: p.r, cells, age: c.s.age, progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...(defOf(c.rules, work.build)?.herd ? { heads: 0 } : {}) }; // a pen starts empty, as one placed alone
      // a monument is a site of its own: its first stage came with the block
      if (defOf(c.rules, q.build)?.stages?.length) Object.assign(q, { built: false, progress: 0, stage: 1, ...(p.grow!.price ? { costFactor: p.grow!.price } : {}) });
      startLimit(c.rules, q);
      c.s.placed.push(q);
    }
    c.events.push(q.part!.n === 1 ? { type: "partOpened", id: q.id, of: p.id, kind } : { type: "partGrown", id: q.id, of: p.id, kind, n: q.part!.n });
  }
  tuneParts(c, p);
}

/** Every part of the building gets again what its units give it. */
export function tuneParts(c: Ctx, p: Placed): void {
  for (const q of c.s.placed) if (q.part?.of === p.id) tune(c, q), resupply(c, q);
  shareHands(c, p);
}

/** The places of its halls go to the workshops that ask for more people than they have places; what is left is offered to each. */
export function shareHands(c: Ctx, p: Placed): void {
  const g = growsOf(c.rules, p), shops = c.s.placed.filter((q) => q.part?.of === p.id && defOf(c.rules, q.build)?.workshop);
  let left = (p.grow?.done ?? []).reduce((n, d) => n + d.n * (g && kindOf(g, d.kind)?.gives?.hands || 0), 0);
  const used = shops.map((q) => {
    const n = Math.min(left, Math.max(0, (q.conf?.crew ?? 0) - q.part!.n));
    left -= n;
    return n;
  });
  shops.forEach((q, i) => {
    if (used[i] + left) q.part!.hands = used[i] + left;
    else delete q.part!.hands;
    trim(c, q);
  });
}

/** The tiles of an answer are the building's from now on. */
export function takeTiles(c: Ctx, p: Placed, answer: GrowAnswer & { ok: true }): void {
  const g = p.grow!, base = baseCells(p);
  g.base = base.length;
  g.names = [...answer.names];
  g.grown = answer.grown.map((k) => [...k] as GrowCell);
  g.closed = answer.closed.map((k) => [...k] as GrowCell);
  if (answer.relief?.some((n) => n)) g.relief = [...answer.relief];
  else delete g.relief;
  setCells(p, base);
  courtsChanged(c, p);
}

/** The ground a building holds: its first tiles, and all its growth covers now. */
export function setCells(p: Placed, base = baseCells(p)): void {
  const g = p.grow!, own = new Set(base.map((k) => tileKey(k.x, k.y))), cells = [...base];
  for (const t of where(p, [...g.grown, ...g.closed])) {
    const k = tileKey(t.x, t.y);
    if (!own.has(k)) own.add(k), cells.push(t);
  }
  p.cells = cells;
}

/**
 * What stood where the building now is, is gone: the rocks, trees and bushes of the wild for good (nothing is given, and
 * they do not come back when a piece is taken down), what a nursery planted too. A seam of ore
 * stays under the floor, for the mines around.
 */
export function clearPlants(c: Ctx, p: Placed): void {
  clearGround(c.s, c.view, p.cells);
  if (c.view?.near) p.grow!.cleared = true;
}
