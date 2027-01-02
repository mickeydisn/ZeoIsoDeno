/**
 * The fence of the town and its two gates, those of the outposts (outpostGraph.ts, outpostScene.ts) laid on the stage of an
 * arena before it is packed: round the streets and all that stands, open at the arena's way in and at its way out. Pure.
 */
import { OUTPOSTS, type OutpostPeople } from "@iso-engine/generator/building/grow/outposts/outpostConfig.ts";
import { type Outpost, outline, smooth } from "@iso-engine/generator/building/grow/outposts/outpostGraph.ts";
import { LEVEL_Z } from "@iso-engine/generator/voxelBuilding/places/dungeonScene.ts";
import { outpostTiles } from "@iso-engine/generator/voxelBuilding/places/outpostScene.ts";
import { DECKS } from "../decks/decks.ts";
import type { ArenaStage } from "../decks/ground.ts";
import type { DeckId } from "../decks/types.ts";

type Tile = ArenaStage["tiles"][number];
const key = (x: number, y: number) => `${x},${y}`;

/** Whose fence: that of the deck if it is an outpost, else of the people nearest in age. */
export function peopleOf(deck: DeckId): OutpostPeople {
  const { from, age } = DECKS[deck];
  if (Object.hasOwn(OUTPOSTS, from)) return from as OutpostPeople;
  return (Object.keys(OUTPOSTS) as OutpostPeople[]).reduce((a, b) => Math.abs(OUTPOSTS[b].age - age) < Math.abs(OUTPOSTS[a].age - age) ? b : a);
}

/** Of the linked games: room left about all that stands, tiles, the yard then being one plain shape; how far the way out is from the way in, more or less, on any side; and so many doors more, for those who come from outside. `facing`: the two ways of the goods at the top of the picture (+y, then +x), those from outside at its bottom, the first right across the middle. */
export interface Wider { room: number; across: number; doors: number; facing?: boolean }
/** A door: its two tiles, just inside, and the way out of it. */
export interface Door { cells: { x: number; y: number }[]; out: readonly [number, number] }
/** Tiles between two doors, at least. Those from outside look on a place `HEART` tiles in from the way in, about `LANE` tiles away. */
const ASIDE = 9;
export const HEART = 12;
const LANE = 17;
/** Off every arena: a gate asked for there is not laid. */
const NOWHERE = 9999;
/** Every row and every column without a gap: no nook to be lost in, and a fence that is short. */
function plain(floor: Set<string>): void {
  for (let again = true, n = 0; again && n < 6; n++) {
    again = false;
    for (const i of [0, 1]) {
      const spans = new Map<number, [number, number]>();
      for (const k of floor) { const c = k.split(",").map(Number), s = spans.get(c[i]); spans.set(c[i], s ? [Math.min(s[0], c[1 - i]), Math.max(s[1], c[1 - i])] : [c[1 - i], c[1 - i]]); }
      for (const [line, [a, b]] of spans) for (let v = a; v <= b; v++) { const k = i ? key(v, line) : key(line, v); if (!floor.has(k)) floor.add(k), again = true; }
    }
  }
}
/** Lays it on the stage (its tiles change); the tiles inside, x then y. */
export function fence(stage: ArenaStage, people: OutpostPeople, seed: number, wider?: Wider): number[] {
  const tiles = new Map(stage.tiles.map((t) => [key(t.x, t.y), t])), [front] = stage.entrances, [back] = stage.out;
  const floor = new Set<string>(), about = wider?.room ?? 1;
  // nothing within lies past the two gates
  const add = (x: number, y: number) => void (y >= front.y && y <= back.y && floor.add(key(x, y)));
  for (const w of stage.ways) add(w.x, w.y);
  for (const s of [...stage.tiles.filter((t) => t.solid === "house"), ...stage.houses.flatMap((h) => h.cells)]) for (let dy = -about; dy <= about; dy++) for (let dx = -about; dx <= about; dx++) add(s.x + dx, s.y + dy);
  for (const [gate, inward] of [[front, 1], [back, -1]] as const) {
    for (let x = gate.x - 1; x <= gate.x + 2; x++) add(x, gate.y), add(x, gate.y + inward);
    // and the way from it to the rest
    for (let y = gate.y + 2 * inward; y >= front.y && y <= back.y && !(floor.has(key(gate.x, y)) && floor.has(key(gate.x + 1, y))); y += inward) add(gate.x, y), add(gate.x + 1, y);
  }
  if (wider) plain(floor);
  smooth(floor);
  for (const k of floor) { const y = Number(k.split(",")[1]); if (y < front.y || y > back.y) floor.delete(k); }
  const inside = [...floor].map((k) => k.split(",").map(Number) as [number, number]);

  // ground under all of the floor
  for (let left = inside.filter(([x, y]) => !tiles.has(key(x, y))), round = 0; left.length && round < (wider ? 40 : 8); round++) left = left.filter(([x, y]) => {
    const by = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => tiles.get(key(x + dx, y + dy))).find((t) => t);
    if (!by) return true;
    const z = by.level * LEVEL_Z - 0.02, t: Tile = { x, y, level: by.level, solid: null, faces: [{ pts: [[-0.5, -0.5, z], [0.5, -0.5, z], [0.5, 0.5, z], [-0.5, 0.5, z]], color: by.faces[0].color }] };
    tiles.set(key(x, y), t), stage.tiles.push(t);
    return false;
  });

  // the runs, without the two tiles of each gate
  const open = (y: number, gx: number, a: readonly number[], b: readonly number[]) => a[1] === y && b[1] === y && Math.min(a[0], b[0]) >= gx && Math.max(a[0], b[0]) <= gx + 2;
  let runs = outline(floor).filter(({ a, b }) => (wider?.facing || !open(front.y, front.x, a, b)) && (wider || !open(back.y + 1, back.x, a, b)));
  // the other doors: two sides in a line, on a side that looks out on open ground
  const doors: Door[] = [], twoOf = (d: Door): [number, number] => [(d.cells[0].x + d.cells[1].x) / 2, (d.cells[0].y + d.cells[1].y) / 2];
  if (wider) {
    const { facing } = wider;
    if (!facing) doors.push({ cells: [front, stage.entrances[1]].map(({ x, y }) => ({ x, y })), out: [0, -1] });
    // (the line straight up the picture through the middle of the yard: x - y is the same all along it)
    const axis = inside.reduce((n, [x, y]) => n + x - y, 0) / Math.max(1, inside.length);
    const height = inside.reduce((n, [x, y]) => n + x + y, 0) / Math.max(1, inside.length);
    const aside = (at: [number, number]) => at[0] - at[1] - axis;
    /** What goes out: a little way from what comes in. The raids: one in the middle, then one to each side. */
    const facingScore = (n: number, at: [number, number], far: number, ox: number): number => {
      const side = ox ? 5 : 0;
      // (on its own half of the picture, well away from the middle; else not at all)
      if ((at[0] + at[1] - height) * (n < 2 ? 1 : -1) < 12) return -Infinity;
      if (n < 1) return -Math.abs(aside(at)) - side;
      if (n < 2) return -Math.abs(far - ASIDE - 5) - side;
      return n < 3 ? -Math.abs(aside(at)) - side : -Math.abs(aside(at) - (n % 2 ? 22 : -22));
    };
    const from = new Map(runs.map((r) => [String(r.a), r]));
    const free = (x: number, y: number) => { const t = tiles.get(key(x, y)); return !!t && !t.solid; };
    for (let n = 0; n <= wider.doors + Number(!!facing); n++) {
      let best: { door: Door; two: typeof runs; score: number } | undefined;
      for (const r of runs) {
        const next = from.get(String(r.b)), ux = r.b[0] - r.a[0], uy = r.b[1] - r.a[1], ox = uy, oy = -ux;
        if (!next || !runs.includes(next) || next.b[0] - next.a[0] !== ux || next.b[1] - next.a[1] !== uy || r.corner || next.corner || (facing ? (ox + oy > 0) !== (n < 2) : oy < 0)) continue;
        const cells = [r, next].map(({ a, b }) => ({ x: Math.floor((a[0] + b[0] - ox) / 2), y: Math.floor((a[1] + b[1] - oy) / 2) }));
        // (open ground on both sides of it, without a step)
        const level = tiles.get(key(cells[0].x, cells[0].y))?.level;
        if (!cells.every((c) => [-1, 0, 1, 2].every((i) => free(c.x + ox * i, c.y + oy * i) && Math.abs(tiles.get(key(c.x + ox * i, c.y + oy * i))!.level - level!) <= (i && i !== 1 ? 1 : 0)))) continue;
        const door: Door = { cells, out: [ox, oy] }, at = twoOf(door), far = Math.min(...doors.map((d) => { const o = twoOf(d); return Math.hypot(o[0] - at[0], o[1] - at[1]); }));
        // (the way out first; the others apart from one another, and near the heart of the place)
        const lane = Math.hypot(at[0] - front.x, at[1] - front.y - HEART), score = facing ? facingScore(n, at, far, ox) : n ? Math.min(far, 20) - Math.max(0, Math.abs(lane - LANE) - 3) : -Math.abs(far - wider.across);
        if (far >= ASIDE && score > -Infinity && (!best || score > best.score)) best = { door, two: [r, next], score };
      }
      if (!best) break;
      const { door, two } = best;
      doors.push(door), runs = runs.filter((r) => !two.includes(r));
    }
  }
  const lift = (x: number, y: number) => (tiles.get(key(x, y))?.level ?? 0) * LEVEL_Z;
  const bare: Outpost = { people, houses: [], pieces: [], ground: [], paths: [], square: [], fence: runs, gate: wider?.facing ? [NOWHERE, NOWHERE] : [front.x, front.y], skipped: [] };
  const put = (x: number, y: number, faces: Tile["faces"], walls?: number) => {
    const t = tiles.get(key(x, y));
    if (!t) return;
    for (const f of faces) t.faces.push(f);
    // (never over a house: it stops whole already)
    if (walls && t.solid !== "house") t.walls = walls, t.solid = "fence";
  };
  for (const t of outpostTiles(bare, seed, [0, 0], lift)) put(t.x, t.y, t.faces, t.walls);
  // the other gates are the first one, turned to look out
  const one = outpostTiles({ ...bare, fence: [], gate: [0, 0] }, seed, [0, 0], () => 0);
  for (const { cells, out: [ox, oy] } of wider ? doors.slice(wider.facing ? 0 : 1) : [{ cells: [back, { x: back.x + 1, y: back.y }], out: [0, 1] as const }]) {
    const x0 = Math.min(cells[0].x, cells[1].x), y0 = Math.min(cells[0].y, cells[1].y), up = lift(x0, y0);
    const turn = (x: number, y: number): [number, number] => ox > 0 ? [-y, x] : ox < 0 ? [y, -x] : oy < 0 ? [x, y] : [-x, -y];
    for (const t of one) {
      const x = ox > 0 ? x0 - t.y : ox < 0 ? x0 + t.y : oy < 0 ? x0 + t.x : x0 + 1 - t.x, y = ox > 0 ? y0 + t.x : ox < 0 ? y0 + 1 - t.x : oy < 0 ? y0 + t.y : y0 - t.y;
      put(x, y, t.faces.map((f) => ({ ...f, pts: f.pts.map(([a, b, z]): [number, number, number] => [...turn(a, b), z + up]) })));
    }
  }
  if (wider) stage.yard = inside.map(([x, y]) => ({ x, y })), stage.doors = doors;
  return inside.flat();
}
