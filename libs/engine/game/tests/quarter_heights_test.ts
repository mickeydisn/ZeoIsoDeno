/** The levels of a growing quarter, its free ways and its flag: the rules alone, without the generator. */
import { assert, assertEquals } from "@std/assert";
import { normalizeConfig } from "../../generator/building/config/normalize.ts";
import { familyOf } from "../../generator/building/grow/quarters/quarters.ts";
import { BUILDINGS } from "../../generator/building/tests/buildings.ts";
import { growGround, growRange, levelsOf } from "../growing/growing.ts";
import type { GrowCell } from "../growing/types.ts";
import { followsGround, halves, landIndex, NO_GROUND, quarterLand, solveHeights, tooSteep } from "../quarters/heights.ts";
import { waysOf } from "../quarters/ways.ts";
import { parse, serialize } from "../saves/save.ts";
import type { Placed } from "../types.ts";
import { game, rules } from "./growGame.ts";

const field = (n: number, f: (x: number, y: number) => number) => new Map(Array.from({ length: n * n }, (_, i) => [`${i % n},${Math.floor(i / n)}`, f(i % n, Math.floor(i / n))] as const));
const steps = (m: ReadonlyMap<string, number>) => Math.max(...[...m].flatMap(([k, v]) => {
  const [x, y] = k.split(",").map(Number);
  return [`${x + 1},${y}`, `${x},${y + 1}`].map((n) => m.has(n) ? Math.abs(m.get(n)! - v) : 0);
}));

Deno.test("heights: a gentle land stays as it is, a cliff becomes a slope of one level a tile", () => {
  const soft = field(9, (x) => Math.floor(x / 2)), cliff = field(9, (x) => x < 5 ? 0 : 4);
  assertEquals(solveHeights({ land: soft, fixed: new Map() }), soft);
  assertEquals(steps(solveHeights({ land: cliff, fixed: new Map() })!), 1);
});

Deno.test("heights: what is fixed is kept, level pairs stay level, and what cannot be is refused", () => {
  const land = field(7, (x, y) => (x * 5 + y * 3) % 4), fixed = new Map([["0,0", 0], ["6,6", 5]]), level = [["3,3", "4,3"], ["3,4", "4,4"]] as const;
  const up = solveHeights({ land, fixed, level })!;
  assertEquals([up.get("0,0"), up.get("6,6"), steps(up)], [0, 5, 1]);
  for (const [a, b] of level) assertEquals(up.get(a), up.get(b));
  assertEquals(solveHeights({ land, fixed: new Map([["0,0", 0], ["1,0", 3]]) }), null);
  // the order of the tiles changes nothing
  const other = solveHeights({ land: new Map([...land].reverse()), fixed, level })!;
  assertEquals([...land.keys()].map((k) => other.get(k)), [...land.keys()].map((k) => up.get(k)));
});

Deno.test("heights: only a way two tiles wide has halves", () => {
  const way = (w: number) => new Set(field(6, () => 0).keys().filter((k) => +k.split(",")[1] < w));
  assertEquals([halves(way(1)).length, halves(way(2)).length, halves(way(3)).length], [0, 6, 0]);
});

Deno.test("heights: too steep is a cliff and what is too high, not a slope, nor water", () => {
  const land = (f: (x: number, y: number) => number | undefined) => quarterLand(8, 10, f), at = (l: number[]) => tooSteep(l, 8);
  const slope = at(land((x) => 10 + Math.round(x / 2))), cliff = at(land((x) => x > 3 ? 20 : 10)), wet = land((x) => x > 3 ? undefined : 10);
  assertEquals([slope(-8, 0), slope(8, 3), cliff(2, 0), cliff(5, 0), at(wet)(5, 0)], [false, false, false, true, false]);
  assertEquals(wet[landIndex(8, 5, 0)], NO_GROUND);
});

Deno.test("heights: the quarters that follow the ground are those laid out about a court from their config", () => {
  // on one level too: storages 1 to 4 (the ways of so many small stores pass the allowance of a quarter) and the mining
  // camp (its mines stand on their seams, and following hills leaves a third of its pieces without room)
  for (const [id, raw] of Object.entries(BUILDINGS)) if (id.startsWith("grow_")) assertEquals(followsGround(id), !!familyOf(normalizeConfig(structuredClone(raw))) && !/^grow_(store[1-4]|mine2)$/.test(id), id);
});

const quarter = (relief?: number[]): Placed => {
  const grown: GrowCell[] = [[0, 0, 0, 0, 0], [1, 0, 0, 0, 0], [2, 0, 0, 0, 0]];
  return { id: 5, build: "grow_home4", x: 10, y: 10, r: 0, cells: grown.map(([x]) => ({ x: 10 + x, y: 10 })), progress: 1, built: true, store: [], input: [], worker: null, supply: null, grow: { seed: 1, level: 4, names: ["GroundPathA"], grown, closed: [], done: [], ...(relief ? { relief } : {}) } };
};

Deno.test("ground: each tile of a quarter has its level, the land about it is eased, an old save stands on one level", () => {
  const ground = growGround([quarter([0, 1, 2])], () => 12, () => true);
  assertEquals(["10,10", "11,10", "12,10"].map((k) => ground.get(k)), [4, 5, 6]);
  // from the nearest tile: 2 levels, then 4, then 6, then the land
  assertEquals([1, 2, 3, 4].map((d) => ground.get(`${12 + d},10`)), [9, 10, undefined, undefined]);
  assertEquals([...levelsOf(quarter()).values()], [4, 4, 4]);
  // far above, the land is moved less and less: its outer edge is no wall
  const high = growGround([quarter([0, 1, 2])], () => 40, () => true);
  assertEquals([1, 2, 3, 4].map((d) => high.get(`${12 + d},10`)), [37, 38, 39, undefined]);
  assertEquals(growRange([quarter([0, 1, 2])], 13, 10), [4, 8]);
});

Deno.test("ways: the allowance grows with the tier, and never passes that of the full size", () => {
  for (const b of rules.builds) {
    if (!b.grows) continue;
    let last = 0;
    for (let n = 0; n <= b.grows.max; n++) {
      const { now, most } = waysOf(b.grows, n);
      assert(now >= last && now <= most, `${b.id} ${n}`);
      last = now;
    }
    assertEquals(waysOf(b.grows, b.grows.max).now, waysOf(b.grows, 0).most);
  }
});

Deno.test("flag: planted, moved, saved, taken away; what stands does not move", () => {
  const g = game(4), id = g.put("grow_home4", 10, 10);
  g.finish(id);
  const stands = JSON.stringify([g.at(id).cells, g.at(id).grow!.grown, g.at(id).grow!.closed]);
  g.act({ type: "growFlag", id, at: { x: 60, y: 10 } });
  g.act({ type: "growFlag", id, at: { x: -40, y: 12 } });
  assertEquals(g.at(id).grow!.flag, { x: -40, y: 12 });
  assertEquals(JSON.stringify([g.at(id).cells, g.at(id).grow!.grown, g.at(id).grow!.closed]), stands);
  const back = parse(serialize(g.s)) as unknown as { ok: true; state: typeof g.s };
  assertEquals(back.state.placed.find((p) => p.id === id)!.grow!.flag, { x: -40, y: 12 });
  g.act({ type: "growFlag", id, at: null });
  assertEquals(g.at(id).grow!.flag, undefined);
});

Deno.test("save: the levels of a quarter are kept, and forgotten when they are not whole", () => {
  const g = game(4), id = g.put("grow_home4", 10, 10);
  g.finish(id);
  const grow = g.at(id).grow!, n = grow.grown.length + grow.closed.length, read = (relief: number[]) => {
    grow.relief = relief;
    return (parse(serialize(g.s)) as unknown as { state: typeof g.s }).state.placed.find((p) => p.id === id)!.grow!.relief;
  };
  const relief = Array.from({ length: n }, (_, i) => i % 2);
  assertEquals([read(relief), read(relief.slice(1)), read(relief.map((v) => v + 0.5))], [relief, undefined, undefined]);
});
