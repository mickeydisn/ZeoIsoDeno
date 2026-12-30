import { assert, assertEquals } from "jsr:@std/assert";
import { growDungeon, type GrowingDungeon, growSteps, startDungeon } from "../grow/dungeons/dungeonGrowing.ts";
import { type DungeonId, type DungeonRelief, DUNGEONS } from "../grow/dungeons/dungeonConfig.ts";
import type { DungeonLayout, DungeonThing } from "../grow/dungeons/dungeonGraph.ts";
import { sceneOf } from "../../voxelBuilding/places/dungeonScene.ts";
import { seeds } from "./seeds.ts";

const key = ([x, y]: readonly [number, number]) => `${x},${y}`;
const keys = (cells: readonly (readonly [number, number])[]) => new Set(cells.map(key));
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
/** Units that may find no room after the small size. */
const FEW = 6;
const floorOf = (o: DungeonLayout) => {
  const out = keys(o.ground);
  for (const c of [...o.wall, ...o.entrances]) out.delete(key(c));
  return out;
};
const solidOf = (o: DungeonLayout) => keys([...o.things.flatMap((t) => t.solid), ...o.decor.flatMap((d) => d.cells)]);
const within = (some: Set<string>, all: Set<string>, at: string) => assert([...some].every((k) => all.has(k)), at);
const levelAt = (o: DungeonLayout, k: string) => {
  const [x, y] = k.split(",").map(Number);
  return o.level[y * o.w + x];
};

/** What every step must be, by itself. */
function sound(o: DungeonLayout, at: string): void {
  const floor = floorOf(o), solid = solidOf(o), walls = keys([...o.wall, ...o.entrances]);
  assertEquals(o.gates.map((g) => g.side), ["south", "west"], at);
  for (const g of o.gates) {
    const [dx, dy] = g.side === "south" ? [0, 1] : [1, 0];
    assert(g.cells.every(([x, y]) => walls.has(key([x, y])) && floor.has(key([x + dx, y + dy])) && !floor.has(key([x - dx, y - dy]))), `${at} ${g.side} gate shut`);
    const seen = keys(g.cells), queue = [...g.cells];
    for (const [x, y] of queue) {
      for (const [a, b] of SIDES) {
        const k = key([x + a, y + b]);
        if (floor.has(k) && !solid.has(k) && !seen.has(k)) seen.add(k), queue.push([x + a, y + b]);
      }
    }
    assert([...floor].every((k) => solid.has(k) || seen.has(k)), `${at} cut off from the ${g.side}`);
  }
  assert(o.ring.length && o.ring.every((c) => !solid.has(key(c))), `${at} way round blocked`);
  for (const k of floor) {
    if (solid.has(k)) continue;
    const [x, y] = k.split(",").map(Number);
    for (const [a, b] of SIDES) {
      const n = key([x + a, y + b]);
      if (floor.has(n) && !solid.has(n)) assert(Math.abs(levelAt(o, k) - levelAt(o, n)) <= 1, `${at} step at ${k}`);
    }
  }
}

/** Houses and works stand, where they were and at their level; the floor grows. */
function kept(before: DungeonLayout, now: DungeonLayout, at: string): void {
  const was = floorOf(before), is = floorOf(now);
  assert(is.size > was.size, `${at} no larger`);
  within(was, is, `${at} floor lost`);
  for (const t of before.things.filter((t) => t.kind !== "mass")) {
    const next = now.things.find((n: DungeonThing) =>
      t.tiles ? !!n.tiles && t.solid.every((c) => keys(n.solid).has(key(c))) : n.kind === t.kind && n.x === t.x && n.y === t.y && n.turn === t.turn && JSON.stringify(n.solid) === JSON.stringify(t.solid)
    );
    assert(next, `${at} ${t.kind} at ${t.x},${t.y} gone`);
    assert(t.solid.every((c) => levelAt(before, key(c)) === levelAt(now, key(c))), `${at} ${t.kind} moved up or down`);
  }
}

/** The buildings of a step stand on the side of its flag: their middle is nearer to it than that of all that stood. */
function toward(before: DungeonLayout, next: GrowingDungeon, at: string): void {
  const built = (o: DungeonLayout) => o.things.filter((t) => t.tiles || t.landmark).flatMap((t) => t.solid);
  const old = keys(built(before)), fresh = built(next.layout).filter((c) => !old.has(key(c)));
  const off = (cells: [number, number][]) => Math.hypot(...[0, 1].map((i) => cells.reduce((s, c) => s + c[i], 0) / cells.length - next.flag![i]));
  assert(fresh.length && off(fresh) < off(built(before)), `${at} not toward the flag`);
}

/** Every way is two tiles wide somewhere along it, or joined to one that is. */
function streets(o: DungeonLayout, at: string): void {
  const left = keys(o.paths);
  while (left.size) {
    const first = left.values().next().value!, part = [first.split(",").map(Number)];
    left.delete(first);
    for (const [x, y] of part) for (const [a, b] of SIDES) if (left.delete(key([x + a, y + b]))) part.push([x + a, y + b]);
    const own = new Set(part.map((c) => c.join()));
    assert(part.some(([x, y]) => [[1, 0], [0, 1], [1, 1]].every(([a, b]) => own.has(key([x + a, y + b])))), `${at} a way one wide alone at ${first}`);
  }
}

/** The faces of the houses that did not change, nothing about them either, are drawn the same. */
function drawnSame(before: DungeonLayout, now: DungeonLayout, seed: number, at: string): void {
  const scenes = [before, now].map((o) => new Map(sceneOf(o, seed).tiles.map((t) => [key([t.x + o.w / 2, t.y + o.h / 2]), t])));
  const ground = keys(before.ground), walls = keys(before.wall);
  const still = before.things.filter((t) =>
    t.tiles && now.things.some((n) => JSON.stringify(n.tiles) === JSON.stringify(t.tiles)) &&
    t.solid.every(([x, y]) => [[0, 0], ...SIDES].every(([a, b]) => ground.has(key([x + a, y + b])) && !walls.has(key([x + a, y + b])) && levelAt(before, key([x + a, y + b])) === levelAt(now, key([x + a, y + b]))))
  );
  assert(still.length, `${at} no house stayed`);
  const faces = (i: number) => still.map((t) => t.solid.map((c) => JSON.stringify(scenes[i].get(key(c))!.faces)));
  assertEquals(faces(1), faces(0), at);
}

/** Grows one, to the end or to the step `to`, each step checked; the words that found no room after the small size, and those asked. */
function grown(id: DungeonId, seed: number, relief: DungeonRelief, to = Infinity, more: (g: GrowingDungeon, next: GrowingDungeon) => void = () => {}): number {
  const sizes = growSteps(id)!, end = Math.min(to, sizes.large);
  let g = startDungeon(id, seed, relief), skipped = 0;
  sound(g.layout, `${id} ${seed} ${relief} 0`);
  assertEquals(g.skipped, []);
  for (let next; g.step < end && (next = growDungeon(g)); g = next) {
    const at = `${id} ${seed} ${relief} ${next.step}`;
    sound(next.layout, at);
    kept(g.layout, next.layout, at);
    toward(g.layout, next, at);
    streets(next.layout, at);
    more(g, next);
    if (next.step <= sizes.small) assertEquals(next.skipped, [], at);
    skipped += next.skipped.length;
  }
  assertEquals([g.step, g.last], [end, end === sizes.large]);
  return skipped;
}

Deno.test("growing dungeon: what stands stays, two gates, walked all over, toward its flags", () => {
  for (const seed of seeds(2, 10)) {
    const skipped = grown("barrows", seed, "rough", Infinity, (g, next) => {
      if (seed !== 1 || next.step !== 2) return;
      assertEquals(growDungeon(g)!.layout, next.layout);
      drawnSame(g.layout, next.layout, seed, `${seed} drawing`);
    });
    assert(skipped <= FEW, `${seed}: ${skipped} units skipped`);
  }
});

Deno.test("growing dungeon: on steep ground too", () => void grown("barrows", 3, "steep"));

// to the middle size: the whole of each takes a quarter of a minute
for (const id of (Object.keys(DUNGEONS) as DungeonId[]).filter((id) => id !== "barrows")) {
  Deno.test(`growing dungeon: ${id}`, () => assertEquals(grown(id, 1, "rough", growSteps(id)!.medium), 0));
}
