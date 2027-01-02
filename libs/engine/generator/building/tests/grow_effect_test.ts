/** The scene of a building that grows or loses a part: its beats, its length, its clouds, what it leaves. */
import { assert, assertEquals } from "@std/assert";
import type { LayoutTile } from "@iso-engine/generator/building/villageLayout.ts";
import { depthOf, earthTiles, growBeats, growFrame, type GrowPiece, newTiles, planGrowth, waitFrame } from "../growEffect/mod.ts";

const house = (x: number, y: number): LayoutTile => ({ x, y, items: [{ key: "3d-house2_low_wall_0_0_NE", up: 0, ox: 0, oy: 0 }], solid: "house" });
const block = (w: number, h: number) => Array.from({ length: w * h }, (_, i) => house(i % w, Math.floor(i / w)));
const pics = (l: readonly GrowPiece[]) => l.flatMap((p) => p.kind === "picture" ? [`${p.key}@${p.x},${p.y}:${p.up}`] : []).sort();
const rest = (l: readonly LayoutTile[]) => l.flatMap((t) => t.items.map((i) => `${i.key}@${t.x},${t.y}:0`)).sort();
const looks = (l: readonly GrowPiece[], look: string) => l.filter((p) => p.kind === "shape" && p.look === look);

Deno.test("grow effect: a step is about a second whatever its size, a removal shorter; both end on the right tiles", () => {
  const one = block(1, 1);
  for (const to of [block(2, 1), block(3, 3), block(18, 18)]) {
    const up = planGrowth({ from: one, to, seed: 3 }), down = planGrowth({ from: to, to: one, seed: 3 });
    assert(up.seconds >= 0.9 && up.seconds <= 1.2 && !up.removal, `${up.seconds}`);
    assert(down.seconds >= 0.6 && down.seconds <= 0.8 && down.removal, `${down.seconds}`);
    assertEquals(pics(growFrame(up, up.seconds)), rest(newTiles(one, to)));
    assertEquals(growFrame(down, down.seconds), []);
    assertEquals(growFrame(planGrowth({ from: one, to, seed: 3 }), 0.4), growFrame(up, 0.4));
  }
  assertEquals(planGrowth({ from: one, to: one, seed: 1 }).seconds, 0);
});

Deno.test("grow effect: every tile pops under a cloud, group after group; the big beat is the roof", () => {
  const plan = planGrowth({ from: block(1, 3), to: block(4, 3), seed: 5 }), beats = growBeats(plan);
  assertEquals(beats.map((b) => b.big), [false, false, false, true, false]);
  assert(new Set(plan.turns.map((t) => t.at)).size === 3);
  for (const t of plan.turns) {
    const now = growFrame(plan, t.at + 0.01), clouds = looks(now, "dust") as { x: number; y: number; size: number }[];
    assert(now.some((p) => p.kind === "picture" && Math.round(p.x) === t.x && Math.round(p.y) === t.y));
    assert(clouds.some((c) => Math.hypot(c.x - t.x - 0.5, c.y - t.y - 0.5) < 1.2 && c.size > 12), `${t.x},${t.y}`);
  }
  const big = beats.find((b) => b.big)!.at;
  assert(!growFrame(plan, big - 0.2).some((p) => p.kind === "picture" && p.from));
  assert(growFrame(plan, big - 0.05).some((p) => p.kind === "picture" && p.from && p.up > 0));
  assert(looks(growFrame(plan, big + 0.1), "chip").length > 4);
  // the cloud hides its tile
  const tile = growFrame(plan, big + 0.1).find((p) => p.kind === "picture")!, cloud = looks(growFrame(plan, big + 0.1), "dust");
  assert(cloud.some((c) => depthOf(c) < depthOf(tile)));
});

Deno.test("grow effect: no more clouds alive for a whole village than for a middle-size step", () => {
  const most = (n: number) => {
    const plan = planGrowth({ from: [], to: block(n, n), seed: 2 });
    return Math.max(...Array.from({ length: 24 }, (_, i) => looks(growFrame(plan, i * 0.05), "dust").length + looks(growFrame(plan, i * 0.05), "chip").length));
  };
  assert(most(18) <= 75, `${most(18)}`);
  assert(most(2) <= 60, `${most(2)}`);
});

Deno.test("grow effect: with less movement, a short fade and nothing that flies", () => {
  const plan = planGrowth({ from: block(1, 1), to: block(3, 3), seed: 2, calm: true });
  assert(plan.seconds <= 0.6);
  assertEquals(growBeats(plan), []);
  for (const t of [0, 0.2, 0.4]) assert(growFrame(plan, t).every((p) => p.kind === "picture"));
});

Deno.test("grow effect: the marks of the waiting time; the scaffolding rises with the work and is still there at the start", () => {
  const to = block(3, 3), coming = newTiles(block(1, 1), to), ask = { coming, standing: block(1, 1), seed: 4, piles: [{ material: "wood" as const, share: 0.5 }] };
  const before = waitFrame({ ...ask, progress: 0 }), late = waitFrame({ ...ask, progress: 1 });
  assertEquals([looks(before, "chalk").length, looks(before, "pile").length, looks(before, "scaffold").length], [8, 1, 0]);
  assert(looks(late, "scaffold").length > 0);
  assertEquals(looks(growFrame(planGrowth({ from: block(1, 1), to, seed: 4 }), 0), "scaffold").length, looks(late, "scaffold").length);
  assertEquals(earthTiles(planGrowth({ from: [], to, seed: 1 }), 2), []);
});

Deno.test("the storeys of a house that falls come down together, and what is closed anew puffs too", () => {
  const house = (x: number, key = "h", storeys = 3): LayoutTile => ({ x, y: 0, solid: "house", items: Array.from({ length: storeys }, (_, up) => ({ key, up, ox: 0, oy: 0 })) });
  const from = [house(0), house(1), house(2), house(9)], plan = planGrowth({ from, to: [house(0), house(9, "other")], seed: 1 });
  const tops = [0.31, 0.38, 0.43].map((t) => Math.max(...growFrame(plan, t).flatMap((p) => p.kind === "picture" && Math.abs(p.x - 1) < 0.2 ? [p.up] : [])));
  assert(tops[0] > tops[1] && tops[1] > tops[2] && tops[2] < 39, tops.join());
  assert(plan.puffs!.some((p) => Math.abs(p.x - 9.5) < 0.6));
});
