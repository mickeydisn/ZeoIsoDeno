/**
 * The village of « Les Foyers », from the arena of its sector: the buildings the ride must pass (homes, canteen, study, fields)
 * and the ground it may run on. It is shaped as the « plant » of « La Fonderie », so that its tracks and its test ride work on it. Pure.
 */
import type { ArenaGround, ArenaHouse, DeckId } from "../decks/types.ts";
import { addMachine, addPort, gatePost, hosts, mainGround as openGround } from "../foundry/place.ts";
import type { Plant, Want, Parcel } from "../foundry/types.ts";
import { inYard } from "../foundry/ground.ts";
import { layRides } from "../foundry/sections.ts";
import { ridesOf } from "./rides.ts";
import type { Grid } from "../walk.ts";

export type Kind = "maison" | "cantine" | "etude" | "champ";
export const KINDS: Record<Kind, { name: string; sign: string }> = {
  maison: { name: "Maison", sign: "🏠" }, cantine: { name: "Cantine", sign: "🍲" }, etude: { name: "Salle d’étude", sign: "📚" }, champ: { name: "Champ", sign: "🌾" },
};
export interface Stop { kind: Kind; cells: number[]; top: number; /** The deck its building is of; a field is of none. */ deck?: DeckId }
/** A building of the town the ride may light: it only has to pass near. */
export interface Roof { cells: number[]; top: number }
export interface Town { plant: Plant; stops: Stop[]; /** All the buildings one can get near to: what the ride covers of the town. */ roofs: Roof[]; /** The tile of the station; -1: no room at all. */ station: number; /** Where the train comes in again: the other gate of the fence, or the station itself. */ last: number; /** Its way out, where the track begins, and its way in, where it ends: ports of the plant. */ out: number; in: number }
/** What runs on the track: the only « thing » the station hands out and takes back. */
const WAGON = "wagon";

/** Tiles between two stops of a fenced town: further apart brings nothing more. */
const SPREAD = 16;

export const chance = (seed: number): () => number => {
  let s = (seed >>> 0) || 1;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
};
export const xy = (g: Grid, c: number): [number, number] => [c % g.w, Math.floor(c / g.w)];
/** The four tiles beside one. */
export function beside(g: Grid, c: number): number[] {
  const [x, y] = xy(g, c);
  return [[x + 1, y], [x, y + 1], [x - 1, y], [x, y - 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < g.w && b < g.h).map(([a, b]) => b * g.w + a);
}
/** Steps between two tiles, the slant ones counted once. */
export const near = (g: Grid, a: number, b: number): number => {
  const [ax, ay] = xy(g, a), [bx, by] = xy(g, b);
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
};
/** Whether the track may stand on a tile. */
export const free = (t: Pick<Town, "plant">, c: number): boolean => c >= 0 && t.plant.grid.level[c] >= 0 && !t.plant.grid.solid[c] && !t.plant.house.has(c) && inYard(t.plant, c);
/** Whether it may go from one tile to the next. */
export const goes = (t: Pick<Town, "plant">, a: number, b: number): boolean => free(t, b) && Math.abs(t.plant.grid.level[a] - t.plant.grid.level[b]) <= 1 && beside(t.plant.grid, a).includes(b);

/** The largest piece of open ground one can walk. */
function mainGround(t: Pick<Town, "plant">): Set<number> {
  const g = t.plant.grid, seen = new Set<number>();
  let best = new Set<number>();
  for (let c = 0; c < g.w * g.h; c++) {
    if (seen.has(c) || !free(t, c)) continue;
    const part = new Set([c]), todo = [c];
    seen.add(c);
    while (todo.length) {
      const a = todo.pop()!;
      for (const b of beside(g, a)) if (!seen.has(b) && goes(t, a, b)) seen.add(b), part.add(b), todo.push(b);
    }
    if (part.size > best.size) best = part;
  }
  return best;
}

export function townOf(grid: Grid, houses: readonly ArenaHouse[], seed: number, fenced?: Pick<ArenaGround, "yard" | "doors"> & Partial<Pick<ArenaGround, "decks">>): Town {
  const R = chance(seed);
  const plant = { grid, machines: [], house: new Map<number, number>(), ports: [], portAt: new Map(), tracks: [], nextId: 1, orders: [], rank: 0, time: 0, delivered: 0, earned: 0, last: [], events: [], ...(fenced?.yard && { yard: new Set(fenced.yard) }) } as unknown as Plant;
  const town: Town = { plant, stops: [], roofs: [], station: -1, last: -1, out: -1, in: -1 };
  const built = houses.map((h) => ({ ...h, cells: h.cells.filter((c) => c >= 0 && grid.level[c] >= 0) })).filter((h) => h.cells.length);
  built.forEach((h, i) => h.cells.forEach((c) => plant.house.set(c, i)));
  const main = mainGround(town);
  if (!main.size) return town;
  // (within a fence: between its two gates, which the ride joins)
  const list = [...main], [enter, leave] = fenced?.doors ?? [], between = enter && leave && [enter[0], leave[0]].map((c) => xy(grid, c));
  const centre: [number, number] = between ? [(between[0][0] + between[1][0]) / 2, (between[0][1] + between[1][1]) / 2] : [list.reduce((s, c) => s + xy(grid, c)[0], 0) / list.length, list.reduce((s, c) => s + xy(grid, c)[1], 0) / list.length];
  const off = (cells: number[]) => { const [x, y] = xy(grid, cells[0]); return Math.hypot(x - centre[0], y - centre[1]); };
  // (those one can reach, not too far out: the ride stays a ride round the quarter)
  const reach = built.filter((h) => h.cells.some((c) => beside(grid, c).some((b) => main.has(b))));
  let pool = reach.filter((h) => !h.roles.includes("decor") && off(h.cells) <= 10);
  if (pool.length < 4) pool = [...reach].sort((a, b) => off(a.cells) - off(b.cells)).slice(0, 8);
  town.roofs = reach.filter((h) => !h.roles.includes("decor")).map((h) => ({ cells: h.cells, top: h.top }));
  // (within a fence the stops are spread over all of it, away from the gates and from each other: the ride must go round the town)
  const wide = !!between, gates = enter && leave ? [enter[0], leave[0]] : [];
  if (wide) pool = reach.filter((h) => !h.roles.includes("decor"));
  const apart = (cells: number[]) => Math.min(SPREAD, ...[...gates, ...taken.map((s) => s.cells[0])].map((c) => near(grid, c, cells[0])));
  const taken: Stop[] = [];
  const far = (cells: number[]) => taken.length ? Math.min(...taken.map((s) => near(grid, s.cells[0], cells[0]))) : 0;
  const pick = (kind: Kind, likes: (h: ArenaHouse) => number) => {
    // (the ones it likes, and away from those taken: 5 to 9 tiles is best)
    const best = pool.filter((h) => !taken.some((s) => s.cells[0] === h.cells[0])).map((h) => ({ h, s: likes(h) + (wide ? apart(h.cells) * 1.2 : -Math.abs(far(h.cells) - 5) * 0.6 - off(h.cells) * 0.5) + R() })).sort((a, b) => b.s - a.s)[0];
    if (best) taken.push({ kind, cells: best.h.cells, top: best.h.top, ...(best.h.deck && { deck: best.h.deck }) });
  };
  pick("maison", (h) => h.roles.includes("home") ? 10 : 0);
  pick("cantine", (h) => h.roles.includes("store") ? 6 : 0);
  pick("maison", (h) => h.roles.includes("home") ? 10 : 0);
  pick("etude", (h) => h.roles.includes("landmark") ? 8 : h.roles.includes("work") ? 2 : 0);
  // (the fields: two squares of open flat ground)
  for (let n = 0; n < 2; n++) {
    const spots: { cells: number[]; s: number }[] = [];
    for (const c of main) {
      const [x, y] = xy(grid, c);
      if (x + 1 >= grid.w || y + 1 >= grid.h) continue;
      const cells = [c, c + 1, c + grid.w, c + grid.w + 1];
      if (!cells.every((d) => main.has(d) && !plant.house.has(d) && grid.level[d] === grid.level[c])) continue;
      // (within a fence the ride comes and goes: not at the bottom of a dead end)
      if (wide && [-2, 3].some((a) => [0, 1].some((b) => !main.has((y + b) * grid.w + x + a) && !main.has((y + a) * grid.w + x + b)))) continue;
      const d = far(cells);
      if (wide) { if (d >= 5) spots.push({ cells, s: apart(cells) + R() * 2 }); }
      else if (d >= 3 && off(cells) <= 10) spots.push({ cells, s: -Math.abs(d - 5) - off(cells) * 0.5 + R() * 2 });
    }
    const got = spots.sort((a, b) => b.s - a.s)[0];
    if (!got) break;
    taken.push({ kind: "champ", cells: got.cells, top: 0 });
    got.cells.forEach((c) => plant.house.set(c, built.length + n));
  }
  town.stops = taken;
  // (the station: one free tile beside the first home, with a way out and a way back in, as a gate of « La Fonderie »)
  const ground = openGround(plant), home = taken[0], wagon = { item: WAGON, paint: 0, stamp: false, ribbon: false, pep: 0 } as Parcel;
  // (within a fence: it leaves by the gate of what comes in, loaded, and ends at the gate of what goes out)
  if (enter && leave) {
    const from = gatePost(plant, ground, enter[0], R, enter), to = from === undefined ? undefined : gatePost(plant, ground, leave[0], R, leave);
    if (from !== undefined && to !== undefined) {
      plant.machines[to].kind = "goal";
      town.out = addPort(plant, ground, from, { out: true, gives: wagon, order: -1 })!, town.in = addPort(plant, ground, to, { out: false, wants: { item: WAGON } as Want, order: -1 })!;
      town.station = plant.machines[from].cells[0], town.last = plant.machines[to].cells[0];
      // (then the attractions of its decks, away from the gates, and not in the way of a stop)
      const round = (c: number, by: number) => Array.from({ length: (2 * by + 1) ** 2 }, (_, i) => c + i % (2 * by + 1) - by + (Math.floor(i / (2 * by + 1)) - by) * grid.w);
      const keep = new Set([...[town.station, town.last].flatMap((c) => round(c, 3)), ...taken.flatMap((s) => s.cells.flatMap((c) => round(c, 1)))]);
      layRides(plant, ground, ridesOf(fenced?.decks ?? []), keep, [town.station, town.last], R);
      return town;
    }
  }
  const doors = [...ground].filter((c) => !grid.solid[c]).sort((a, b) => (home ? Math.min(...home.cells.map((h) => near(grid, h, a))) - Math.min(...home.cells.map((h) => near(grid, h, b))) : 0) || a - b);
  for (const c of doors) {
    const m = addMachine(plant, "other", "gate", [c], 1);
    if (hosts(plant, ground, m, 2)) {
      town.out = addPort(plant, ground, m, { out: true, gives: wagon, order: -1 })!;
      town.in = addPort(plant, ground, m, { out: false, wants: { item: WAGON } as Want, order: -1 })!;
      town.station = town.last = c;
      break;
    }
    plant.machines.pop(), plant.house.delete(c);
  }
  return town;
}
