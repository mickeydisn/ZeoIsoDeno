/**
 * The nurseries: their people take a seed from the reserves, walk to a free tile of the ground round their post, plant
 * it and come back (phases gather -> toPlant -> cut -> fromPlant, as a harvester). Pure.
 *
 *  - `stepNurseries` the clock of each nursery: one seed ready every `60 / perMin` seconds;
 *  - `stepPlanter`   one of its people;
 *  - `freeTile`      where the next plant goes.
 */
import { builtTiles } from "../sites/built.ts";
import { isOff, placesOf } from "../conf.ts";
import type { Ctx } from "../ctx.ts";
import { mine, setCut } from "../land/cutPlants.ts";
import { fedFactor } from "../research/effects.ts";
import { centerOf, tileKey } from "../roads/graph.ts";
import { crossesWater } from "./harvestPlants.ts";
import { placedOf } from "../kinds.ts";
import { release } from "../people/leaving.ts";
import { levelSpeed } from "../sites/levels.ts";
import { GAME_SHEET, plantedPace } from "../day/nourriture.ts";
import { amountOf } from "../goods/piles.ts";
import { ofKind } from "../kinds.ts";
import { buildOf } from "../rules/lookup.ts";
import { villageKeep } from "../land/terraform.ts";
import type { Citizen, Placed, PlanterDef, Point } from "../types.ts";
import { wayFrom } from "../people/inside.ts";
import { goTo, walk, why } from "../people/walking.ts";
import { fieldPace } from "../day/weather.ts";
import { tilesWithin, zoneAt } from "./zones.ts";
import { monoTaken } from "../mono/look.ts";
import { EWSN } from "../../core/sides.ts";

/** Seconds on the knees for one plant. */
const PLANT_SECONDS = 3;
/** With no free tile, a nursery looks again after so many seconds. */
const LOOK_AGAIN = 20;
/** Tiles kept bare round a growing building: it grows there. */
const GROWTH_ROOM = 2;

const depotWith = (c: Ctx, item: string) => ofKind(c.s, c.rules, "depot").find((p) => p.built && amountOf(p.store, item) > 0);
export const hasSeed = (c: Ctx, item: string) => !!depotWith(c, item);

/**
 * The clocks of the nurseries: faster fed, and bigger (more people, a level), stopped in winter for some. A seed not
 * taken yet waits, one for each place at most.
 */
export function stepNurseries(c: Ctx, dt: number) {
  const { s, rules } = c;
  if (!c.view?.near || !s.citizens.length) return;
  const speed = fedFactor(s, rules);
  for (const p of s.placed) {
    const def = buildOf(rules, p.build), pl = def?.planter;
    if (!p.built || !pl || isOff(p)) continue;
    const gained = dt * speed * levelSpeed(def, p) * fieldPace(s, rules, pl.winterStop) * (p.part?.n ?? 1);
    p.cycle = Math.min((60 / pl.perMin) * placesOf(def, p), (p.cycle ?? 0) + gained);
  }
}

/** A person of a nursery, at its post, on its way out, or planting. */
export function stepPlanter(c: Ctx, cit: Citizen, post: Placed, pl: PlanterDef, dt: number) {
  if (isOff(post)) return release(c, cit);
  if (cit.phase === "toPlant") {
    if (walk(c, cit, dt)) cit.phase = "cut", cit.timer = 0;
  } else if (cit.phase === "cut") {
    cit.timer += dt;
    if (cit.timer >= PLANT_SECONDS) plant(c, cit, post, pl);
  } else setOut(c, cit, post, pl);
}

/** At the post: leaves with a seed once one is ready and there is a tile for it. */
function setOut(c: Ctx, cit: Citizen, post: Placed, pl: PlanterDef) {
  if (cit.quit) return release(c, cit);
  const every = 60 / pl.perMin, held = cit.carry?.id === pl.item && cit.carry.n > 0;
  if ((post.cycle ?? 0) < every) return;
  const depot = held ? undefined : depotWith(c, pl.item);
  if (!held && !depot) { // waits at its post, as at a workshop short of goods
    cit.why = why("no_seed", { item: c.rules.items.find((i) => i.id === pl.item)!.name });
    return;
  }
  const to = freeTile(c, post);
  if (!to) {
    post.cycle = every - LOOK_AGAIN;
    cit.why = why("grove_full");
    return;
  }
  if (depot) {
    depot.store = depot.store.map((x) => x.id === pl.item ? { id: x.id, n: x.n - 1 } : x).filter((x) => x.n > 0);
    cit.carry = { id: pl.item, n: 1 };
  }
  post.cycle! -= every;
  cit.why = null;
  cit.timer = 0;
  cit.target = to;
  const out = wayFrom(c.s, post, centerOf(post), to, false);
  goTo(c, cit, "toPlant", [{ x: cit.x, y: cit.y }, ...out?.slice(1) ?? [], to]);
}

/** The seed goes in the ground (kept if something came there meanwhile), and the person walks back. */
function plant(c: Ctx, cit: Citizen, post: Placed, pl: PlanterDef) {
  const { s } = c, at = cit.target, k = at && tileKey(at.x, at.y);
  delete cit.target;
  if (at && k && !(k in s.paths) && !(s.planted && k in s.planted) && !builtTiles(s.placed).has(k) && !monoTaken(s).has(k)) {
    const t = s.time + pl.grow / plantedPace(s, c.rules);
    s.planted = { ...(s.planted ?? {}), [k]: { t, sheet: pl.sheet, label: pl.label } };
    setCut(s, k, undefined);
    delete mine(s, "hits")[k];
    cit.carry = null;
    c.events.push({ type: "planted", x: at.x, y: at.y, sheet: pl.sheet, label: pl.label, t });
  }
  const into = wayFrom(s, post, centerOf(post), cit, false)?.reverse();
  goTo(c, cit, "fromPlant", [{ x: cit.x, y: cit.y }, ...into ?? [centerOf(post)]]);
}

/** The planter of the post of `cit`, when it works at a nursery. */
export function sowsAt(c: Ctx, cit: Citizen): { post: Placed; pl: PlanterDef } | null {
  const post = cit.job === null ? undefined : placedOf(c.s, cit.job), pl = post && buildOf(c.rules, post.build)?.planter;
  return post && pl ? { post, pl } : null;
}

/**
 * The nearest free tile of the zone of the nursery `p`: no path, canal or building, not the ground a quarter grows on
 * or a village keeps, no water or cliff, no live plant and no deposit, and nobody on the way to it. Null: none.
 */
export function freeTile(c: Ctx, p: Placed): Point | null {
  const { s, rules, view } = c;
  const { mid, radius } = zoneAt(s, rules, p)!;
  const built = builtTiles(s.placed), village = villageKeep(s, rules), no = new Set<string>();
  for (const b of s.belts ?? []) for (const k of b.tiles) no.add(k);
  for (const k of monoTaken(s)) no.add(k);
  for (const z of s.citizens) if (z.target) no.add(tileKey(z.target.x, z.target.y));
  const room = growthRoom(s.placed);
  // a plant alive or coming back holds its tile (not the stump of a tree cut for good), a deposit always does
  for (const q of view?.near?.(mid.x, mid.y, radius) ?? []) {
    const k = tileKey(q.x, q.y);
    if (q.sheet !== GAME_SHEET && (s.harvested[k] !== null || q.label.includes("_ore_"))) no.add(k);
  }
  const level = view?.growLand?.(s)?.level;
  const cliff = ({ x, y }: Point) => !!level && EWSN.some(([a, b]) => Math.abs(level(x + a, y + b) - level(x, y)) > 1);
  return nearFirst(mid, radius).find((t) => {
    const k = tileKey(t.x, t.y);
    return !room.has(k) && !no.has(k) && !built.has(k) && !(k in s.paths) && !(s.planted && k in s.planted) && s.canals?.[k] === undefined &&
      s.banks?.[k] === undefined && !village(t.x, t.y) && !view?.blocked?.([t]) && !cliff(t) && !crossesWater(c, mid, t);
  }) ?? null;
}

const ROOMS = new WeakMap<Point[], ReadonlySet<string>>();
/** The tiles kept bare round one of them, kept while its cells are the same list. */
function roomOf(cells: Point[]): ReadonlySet<string> {
  let out = ROOMS.get(cells) as Set<string> | undefined;
  if (out) return out;
  ROOMS.set(cells, out = new Set());
  for (const k of cells) for (let dx = -GROWTH_ROOM; dx <= GROWTH_ROOM; dx++) for (let dy = -GROWTH_ROOM; dy <= GROWTH_ROOM; dy++) out.add(tileKey(k.x + dx, k.y + dy));
  return out;
}

let lastRoom: { cells: Point[][]; keys: ReadonlySet<string> } | null = null;
/** The tiles kept bare round the growing buildings: worked out again only when one grows or moves. */
function growthRoom(placed: readonly Placed[]): ReadonlySet<string> {
  const cells = placed.filter((q) => q.grow).map((q) => q.cells);
  if (lastRoom && lastRoom.cells.length === cells.length && cells.every((x, i) => x === lastRoom!.cells[i])) return lastRoom.keys;
  const keys = new Set<string>();
  for (const list of cells) for (const k of roomOf(list)) keys.add(k);
  lastRoom = { cells, keys };
  return keys;
}

const ZONES = new Map<string, readonly Point[]>();
/** The tiles of a zone, the nearest of its middle first: sorted once for a zone. Not to be changed. */
function nearFirst(mid: Point, radius: number): readonly Point[] {
  const key = `${mid.x},${mid.y},${radius}`;
  let tiles = ZONES.get(key);
  if (!tiles) {
    const far = (q: Point) => Math.hypot(q.x - mid.x, q.y - mid.y);
    if (ZONES.size > 200) ZONES.clear();
    ZONES.set(key, tiles = tilesWithin(mid, radius).sort((a, b) => far(a) - far(b) || a.x - b.x || a.y - b.y));
  }
  return tiles;
}
