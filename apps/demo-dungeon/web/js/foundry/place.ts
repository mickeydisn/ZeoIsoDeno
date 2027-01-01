/** Where the ways in and out of « La Fonderie » go: beside a building, or beside a kiosk set on free ground. Pure. */
import { back, DIRS, farOf, groundOf, openCell, stepOf } from "./ground.ts";
import type { Dir, Kind, Plant, Port } from "./types.ts";

/** The largest piece of ground one can go about, level by level. */
export function mainGround(p: Plant): Set<number> {
  const seen = new Set<number>();
  let best = new Set<number>();
  for (let i = 0; i < p.grid.level.length; i++) {
    if (seen.has(i) || !openCell(p, i)) continue;
    const part = new Set([i]);
    seen.add(i);
    for (const c of part) {
      for (const d of DIRS) {
        const n = stepOf(p.grid, c, d);
        if (seen.has(n) || !openCell(p, n) || Math.abs(groundOf(p, n) - groundOf(p, c)) > 1) continue;
        seen.add(n), part.add(n);
      }
    }
    if (part.size > best.size) best = part;
  }
  return best;
}
const free = (p: Plant, main: Set<number>, c: number) => c >= 0 && main.has(c) && openCell(p, c) && !p.grid.solid[c] && !p.portAt.has(c);
const exits = (p: Plant, main: Set<number>, cell: number, but = -1) =>
  DIRS.filter((d) => { const n = stepOf(p.grid, cell, d); return n !== but && free(p, main, n) && Math.abs(groundOf(p, n) - groundOf(p, cell)) <= 1; }).length;

/** The tiles beside a building where one more way may go, the best first. */
export function portTiles(p: Plant, main: Set<number>, m: number): { cell: number; toward: Dir }[] {
  const found: { cell: number; toward: Dir; rank: number }[] = [];
  for (const c of p.machines[m].cells) {
    for (const d of DIRS) {
      const cell = stepOf(p.grid, c, d);
      if (!free(p, main, cell) || found.some((f) => f.cell === cell) || Math.abs(groundOf(p, cell) - groundOf(p, c)) > 1) continue;
      const out = exits(p, main, cell);
      // (the ways next to it must keep a way out too)
      const beside = DIRS.map((e) => stepOf(p.grid, cell, e)).filter((n) => p.portAt.has(n));
      if (out < 2 || beside.some((n) => exits(p, main, n, cell) < 1)) continue;
      // (from a tile on the -x or -y side the building is toward +x or +y: those are seen)
      found.push({ cell, toward: back(d), rank: (back(d) < 2 ? 0 : 4) + 3 * beside.length + (out < 3 ? 1 : 0) });
    }
  }
  return found.sort((a, b) => a.rank - b.rank || a.cell - b.cell);
}
/** One more way on this building; its number, or undefined: no room. */
export function addPort(p: Plant, main: Set<number>, m: number, port: Pick<Port, "out" | "gives" | "wants" | "order">): number | undefined {
  const at = portTiles(p, main, m)[0];
  if (!at) return undefined;
  const i = p.ports.length;
  p.portAt.set(at.cell, i), p.ports.push({ m, cell: at.cell, toward: at.toward, held: 0, wait: 0, ...port });
  return i;
}
export function addMachine(p: Plant, kind: Kind, target: string, cells: number[], top: number): number {
  for (const c of cells) p.house.set(c, p.machines.length);
  p.machines.push({ kind, target, cells, top, ready: 0, left: 0, made: 0 });
  return p.machines.length - 1;
}
/** Whether `room` ways really fit beside this building, one after the other (tried, then taken back). */
export function hosts(p: Plant, main: Set<number>, m: number, room: number): boolean {
  const had = p.ports.length;
  let n = 0;
  while (n < room && addPort(p, main, m, { out: false, order: 0 }) !== undefined) n++;
  for (const q of p.ports.splice(had)) p.portAt.delete(q.cell);
  return n === room;
}
/** A free tile on the rim of the ground, the best by `bad`: where a gate of the town stands. */
export function edgeTile(p: Plant, main: Set<number>, bad: (c: number) => number): number {
  let best = -1, score = Infinity, any = -1;
  for (const c of main) {
    if (!free(p, main, c)) continue;
    any = c;
    if (!DIRS.some((d) => { const n = stepOf(p.grid, c, d); return n < 0 || p.grid.level[n] < 0; })) continue;
    const s = bad(c);
    if (s < score) best = c, score = s;
  }
  return best >= 0 ? best : any;
}
/** Room kept clear about an arch of a gate, tiles: the tracks of one must not wall in the next. */
const ROOM = 2;
/** One arch of a gate (`door`: in the door of the fence, then along the fence beside it), the nearest to `near` with all its room; with less of it if the ground is small. Undefined: none. */
export function gatePost(p: Plant, main: Set<number>, near: number, R: () => number, door?: readonly number[]): number | undefined {
  const w = p.grid.w, taken = [...p.house.keys(), ...p.portAt.keys()];
  const apart = (c: number) => taken.reduce((n, o) => Math.min(n, Math.max(Math.abs(c % w - o % w), Math.abs(Math.floor(c / w) - Math.floor(o / w)))), Infinity);
  // (how far in from the line of the door)
  const along = door && Math.floor(door[0] / w) === Math.floor(door[1] / w);
  const inward = (c: number) => 2 * (along ? Math.abs(Math.floor(c / w) - Math.floor(door![0] / w)) : Math.abs(c % w - door![0] % w));
  if (door) {
    // (all of them by the door: a little less room is better than one far along the fence)
    const found = [...main].filter((c) => free(p, main, c) && apart(c) > 0 && exits(p, main, c) >= 2)
      .map((c) => ({ c, s: farOf(p.grid, c, near) + R() + inward(c) + 5 * (ROOM - Math.min(ROOM, apart(c) - 1)) + 3 * Math.max(0, 3 - exits(p, main, c)) })).sort((a, b) => a.s - b.s);
    for (const { c } of found) {
      const m = addMachine(p, "other", "gate", [c], 1);
      if (hosts(p, main, m, 1)) return m;
      p.machines.pop(), p.house.delete(c);
    }
    return;
  }
  for (let room = ROOM; room >= 0; room--) {
    const found = [...main].filter((c) => free(p, main, c) && apart(c) > room && exits(p, main, c) >= (room ? 4 : 2)).map((c) => ({ c, s: farOf(p.grid, c, near) + R() })).sort((a, b) => a.s - b.s);
    for (const { c } of found) {
      const m = addMachine(p, "other", "gate", [c], 1);
      if (hosts(p, main, m, 1)) return m;
      p.machines.pop(), p.house.delete(c);
    }
  }
}
/** A kiosk on a free tile, about `far` tiles from `near`, with `room` ways around it. */
export function kiosk(p: Plant, main: Set<number>, near: number, far: number, kind: Kind, R: () => number, room = 1): number | undefined {
  const found: { c: number; s: number }[] = [];
  for (const c of main) {
    if (!free(p, main, c)) continue;
    const around = DIRS.map((d) => stepOf(p.grid, c, d));
    // (the ways next to it must keep a way out)
    if (around.some((n) => p.portAt.has(n) && exits(p, main, n, c) < 1)) continue;
    // (apart from the other ways and buildings: not against one, nor at its corner)
    let crowd = around.filter((n) => p.portAt.has(n) || p.house.has(n)).length;
    for (const d of DIRS) { const n = around[d] < 0 ? -1 : stepOf(p.grid, around[d], ((d + 1) % 4) as Dir); if (p.portAt.has(n) || p.house.has(n)) crowd++; }
    found.push({ c, s: Math.abs(farOf(p.grid, c, near) - far) + 2 * crowd + 2 * R() });
  }
  for (const { c } of found.sort((a, b) => a.s - b.s)) {
    const m = addMachine(p, kind, "kiosk", [c], 1);
    if (hosts(p, main, m, room)) return m;
    p.machines.pop(), p.house.delete(c);
  }
}
