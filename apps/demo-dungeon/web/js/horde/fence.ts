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

/** Lays it on the stage (its tiles change); the tiles inside, x then y. */
export function fence(stage: ArenaStage, people: OutpostPeople, seed: number): number[] {
  const tiles = new Map(stage.tiles.map((t) => [key(t.x, t.y), t])), [front] = stage.entrances, [back] = stage.out;
  const floor = new Set<string>();
  // nothing within lies past the two gates
  const add = (x: number, y: number) => void (y >= front.y && y <= back.y && floor.add(key(x, y)));
  for (const w of stage.ways) add(w.x, w.y);
  for (const s of [...stage.tiles.filter((t) => t.solid === "house"), ...stage.houses.flatMap((h) => h.cells)]) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) add(s.x + dx, s.y + dy);
  for (const [gate, inward] of [[front, 1], [back, -1]] as const) {
    for (let x = gate.x - 1; x <= gate.x + 2; x++) add(x, gate.y), add(x, gate.y + inward);
    // and the way from it to the rest
    for (let y = gate.y + 2 * inward; y >= front.y && y <= back.y && !(floor.has(key(gate.x, y)) && floor.has(key(gate.x + 1, y))); y += inward) add(gate.x, y), add(gate.x + 1, y);
  }
  smooth(floor);
  for (const k of floor) { const y = Number(k.split(",")[1]); if (y < front.y || y > back.y) floor.delete(k); }
  const inside = [...floor].map((k) => k.split(",").map(Number) as [number, number]);

  // ground under all of the floor
  for (let left = inside.filter(([x, y]) => !tiles.has(key(x, y))), round = 0; left.length && round < 8; round++) left = left.filter(([x, y]) => {
    const by = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => tiles.get(key(x + dx, y + dy))).find((t) => t);
    if (!by) return true;
    const z = by.level * LEVEL_Z - 0.02, t: Tile = { x, y, level: by.level, solid: null, faces: [{ pts: [[-0.5, -0.5, z], [0.5, -0.5, z], [0.5, 0.5, z], [-0.5, 0.5, z]], color: by.faces[0].color }] };
    tiles.set(key(x, y), t), stage.tiles.push(t);
    return false;
  });

  // the runs, without the two tiles of each gate
  const open = (y: number, gx: number, a: readonly number[], b: readonly number[]) => a[1] === y && b[1] === y && Math.min(a[0], b[0]) >= gx && Math.max(a[0], b[0]) <= gx + 2;
  const runs = outline(floor).filter(({ a, b }) => !open(front.y, front.x, a, b) && !open(back.y + 1, back.x, a, b));
  const lift = (x: number, y: number) => (tiles.get(key(x, y))?.level ?? 0) * LEVEL_Z;
  const bare: Outpost = { people, houses: [], pieces: [], ground: [], paths: [], square: [], fence: runs, gate: [front.x, front.y], skipped: [] };
  const put = (x: number, y: number, faces: Tile["faces"], walls?: number) => {
    const t = tiles.get(key(x, y));
    if (!t) return;
    for (const f of faces) t.faces.push(f);
    // (never over a house: it stops whole already)
    if (walls && t.solid !== "house") t.walls = walls, t.solid = "fence";
  };
  for (const t of outpostTiles(bare, seed, [0, 0], lift)) put(t.x, t.y, t.faces, t.walls);
  // the other gate is the first one turned half a turn
  const up = lift(back.x, back.y);
  for (const t of outpostTiles({ ...bare, fence: [], gate: [0, 0] }, seed, [0, 0], () => 0)) {
    put(back.x + 1 - t.x, back.y - t.y, t.faces.map((f) => ({ ...f, pts: f.pts.map(([x, y, z]): [number, number, number] => [-x, -y, z + up]) })));
  }
  return inside.flat();
}
