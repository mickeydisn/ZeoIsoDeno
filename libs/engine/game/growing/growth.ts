/**
 * Houses that grow where they stand: now and then, one home whose street, food and warmth are right becomes the
 * next one (hut > timbered house > Paris block). The same building is kept, so its people stay;
 * a scaffold stands for a while (`Placed.scaffoldUntil`). The player may turn it off (`GameState.noGrowth`).
 * It pays the usual upgrade bill, and only from a bag that holds it twice. Pure.
 */
import type { Ctx } from "../ctx.ts";
import { Refusal } from "../common.ts";
import { footprintOf } from "../sites/footprints.ts";
import { tileKey } from "../roads/graph.ts";
import { count } from "../goods/inventory.ts";
import { buildOf } from "../rules/lookup.ts";
import type { BuildDef, Placed, Point } from "../types.ts";
import { change, tooFar, upgradeBill } from "../sites/upgrade.ts";
import { monoTaken } from "../mono/look.ts";
import { changeCheck } from "../sites/upgradeChange.ts";

/** Seconds between two houses, seconds the scaffold stays, reach of the fountain a Paris block asks for. */
export const GROW_EVERY = 45, SCAFFOLD = 40, FOUNTAIN_REACH = 14;
const PARIS = "townblock", FOUNTAIN = "townfountain";
/** What each home becomes. Kept here: the file of an age may not name a build of a later age. */
const GROWS: Record<string, string> = { hut: "timberhouse", cabane_a: "timberhouse", cabane_b: "timberhouse", timberhouse: PARIS, brickhouse: PARIS };

/** The cells of the bigger house on the old spot (its corner kept, or slid back), free of others and of paths; else null. */
function room(c: Ctx, p: Placed, into: BuildDef): Point[] | null {
  const size = footprintOf(into.building);
  if (!size) return null;
  const taken = new Set(c.s.placed.filter((q) => q.id !== p.id).flatMap((q) => q.cells.map((k) => tileKey(k.x, k.y))));
  for (const dy of [0, -1]) {
    for (const dx of [0, -1]) {
      const cells: Point[] = [];
      for (let j = 0; j < size.h; j++) for (let i = 0; i < size.w; i++) cells.push({ x: p.x + dx + i, y: p.y + dy + j });
      if (!cells.every((k) => !taken.has(tileKey(k.x, k.y)) && !c.s.paths[tileKey(k.x, k.y)] && !monoTaken(c.s).has(tileKey(k.x, k.y)))) continue;
      // where the land is graded, a house does not grow onto too steep a plot
      if (!c.view?.plot?.(cells, { ...c.s, placed: c.s.placed.filter((q) => q.id !== p.id) }, p.r).refused) return cells;
    }
  }
  return null;
}

/** A path runs along one side of the house. */
const onStreet = (c: Ctx, p: Placed) => p.cells.some((k) => [[0, 1], [1, 0], [0, -1], [-1, 0]].some(([dx, dy]) => !!c.s.paths[tileKey(k.x + dx, k.y + dy)]));

const refused = (check: () => unknown): boolean => {
  try {
    check();
    return false;
  } catch (e) {
    if (e instanceof Refusal) return true;
    throw e;
  }
};

/** Grows the first house that is ready (oldest first). */
export function growOne(c: Ctx, available: (id: string) => boolean): boolean {
  const { s, rules } = c;
  if (s.noGrowth || (s.needs && (s.needs.food < 1 || s.needs.warmth < 1))) return false;
  for (const p of s.placed) {
    const def = buildOf(rules, p.build), into = GROWS[p.build];
    const next = into ? buildOf(rules, into) : undefined;
    if (!def || !next || !p.built || !available(next.id) || !onStreet(c, p)) continue;
    if (next.id === PARIS && !s.placed.some((q) => q.built && q.build === FOUNTAIN && Math.hypot(q.x - p.x, q.y - p.y) <= FOUNTAIN_REACH)) continue;
    if (!upgradeBill(rules, def, next).pay.every((x) => count(s.inventory, x.id) >= x.n * 2)) continue;
    const cells = room(c, p, next);
    // nobody asked for this change: a house that cannot take it now is passed over (a refusal here would undo the whole tick)
    if (!cells || tooFar(c, p) || refused(() => changeCheck(c, p, next, cells))) continue;
    change(c, p, next, cells);
    c.events.push({ type: "upgraded", id: p.id, build: next.id });
    p.scaffoldUntil = s.time + SCAFFOLD;
    return true;
  }
  return false;
}

/** Called each tick: one house at most every `GROW_EVERY` game seconds. */
export function stepGrowth(c: Ctx, step: number, available: () => (id: string) => boolean): void {
  if (Math.floor(c.s.time / GROW_EVERY) !== Math.floor((c.s.time - step) / GROW_EVERY)) growOne(c, available());
}
