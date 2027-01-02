/** The Demo Dungeon: what is packed for the page can be drawn, and one walks from the start through the gate to the middle. */
import { assert, assertEquals } from "@std/assert";
import type { DungeonSize } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import { GROUPS } from "../web/js/beasts/catalog.ts";
import { Arena } from "../web/js/beasts/arena.ts";
import { fieldTo, wayLeft } from "../web/js/beasts/field.ts";
import { growDungeon, startDungeon } from "@iso-engine/generator/building/grow/dungeons/dungeonGrowing.ts";
import { growOutpost, PEOPLES } from "../web/js/outpost.ts";
import { KINDS, packDungeon, type Packed, packOutpost, packStep, RISE, type Stood } from "../web/js/pack.ts";
import { blockedMap, DOTS, type Grid, onGround, SIDE, SLIM, stands, stroll, walk } from "../web/js/walk.ts";

/** How many tiles one comes to from (x, y), by the middle of the tiles. */
function reached(g: Grid, x: number, y: number): Set<string> {
  const seen = new Set([`${x},${y}`]), queue = [{ x, y }];
  for (const at of queue) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const to = { x: at.x + dx, y: at.y + dy }, k = `${to.x},${to.y}`;
      // (a fence stands between two tiles: all the way is walked)
      const there = walk(g, at, dx, dy);
      if (!seen.has(k) && Math.hypot(there.x - to.x, there.y - to.y) < 1e-6) seen.add(k), queue.push(to);
    }
  }
  return seen;
}

Deno.test("a dungeon is whole, its arrays agree, and it is walked into from the start", () => {
  const p = packDungeon({ id: "camp", seed: 7, size: "small", relief: "gentle" }), n = p.position.length / 3;
  assertEquals([p.color.length, p.tile.length], [n * 4, n * 4]);
  assert(p.index.length > 0 && p.index.every((i) => i < n), "a corner that is not there");
  assert(p.position.every(Number.isFinite) && p.shown > 0);
  const { x, y } = p.start;
  assert(stands(p.grid, p.start, x, y), "the start is on something");
  // straight on through the gate: inside
  const inside = walk(p.grid, p.start, 0, 3);
  assert(inside.y > y + 2.9, "the gate is shut");
  const all = reached(p.grid, Math.floor(x) + 0.5, Math.floor(y) + 0.5);
  assert([...all].filter((k) => Number(k.split(",")[1]) > y + 10).length > 500, `only ${all.size} tiles`);
});

Deno.test("a larger size is a larger dungeon", () => {
  const tiles = (size: DungeonSize) => packDungeon({ id: "foundry", seed: 2, size, relief: "flat" }).grid.solid.reduce((n, s) => n + 1 - s, 0);
  assert(tiles("small") < tiles("medium"));
  assertEquals(packDungeon({ id: "foundry", seed: 2, size: "medium", relief: "steep" }).boosts.length, 12);
});

Deno.test("the ground is flat, uneven or very uneven, and one still walks to every beast", () => {
  const made = (relief: "flat" | "rough" | "steep") => packDungeon({ id: "camp", seed: 3, size: "small", relief }), high = (g: Grid) => Math.max(...g.level);
  const [flat, rough, steep] = [made("flat"), made("rough"), made("steep")];
  assertEquals(high(flat.grid), 0);
  assert(high(rough.grid) > 5 && high(steep.grid) > high(rough.grid) + 3, `${high(rough.grid)}, ${high(steep.grid)}`);
  for (const p of [flat, rough, steep]) {
    const { beasts } = new Arena(p), way = fieldTo(p.grid, p.start.x, p.start.y);
    assertEquals(beasts.filter((b) => b.role === "boss").length, 1);
    assertEquals([beasts.filter((b) => !b.wave).length, beasts.filter((b) => b.wave).length], [GROUPS.camp.small.flat().length + 1, 6]);
    // one court of each boost, where one comes to; no ground is left out for the relief
    assertEquals(new Set(p.boosts.map((b) => b.boost)).size, 6);
    assertEquals(p.boosts.length, 6);
    assert(p.boosts.every((b) => wayLeft(p.grid, way, b.x, b.y) < Infinity), "a boost out of reach");
    assert(beasts.every((b) => wayLeft(p.grid, way, b.x, b.y) < Infinity && Math.hypot(b.x - p.start.x, b.y - p.start.y) > 8));
  }
});

Deno.test("a dungeon that grows: the ground that lay there never moves, and what is built comes after the new ground", () => {
  let g = startDungeon("barrows", 2, "rough"), was = packStep(g), kept = 0, had = 0;
  for (let n = 0; n < 3; n++) {
    g = growDungeon(g)!;
    const now = packStep(g, was.stood), { packed: p } = now, from = { still: 0, fresh: 0, stands: 0, built: 0, gone: 0 };
    let last = 0, first = Infinity;
    for (let i = 0; i < p.tile.length; i += 4) {
      const when = p.tile[i + 3], kind = p.color[i + 3];
      if (kind === KINDS.ground) {
        const old = was.stood.over.has(`${p.tile[i] - 0.5},${p.tile[i + 1] - 0.5}`);
        assert(old ? when <= -RISE : when >= 0, `step ${g.step}: a tile that lay there moves`);
        old ? from.still++ : (from.fresh++, last = Math.max(last, when + RISE));
      } else if (when < 0) from.stands++;
      else first = Math.min(first, when), from[kind === KINDS.gone ? "gone" : "built"]++;
    }
    assert(Object.values(from).every((v) => v > 0), `step ${g.step}: ${JSON.stringify(from)}`);
    assert(first > last - 1e-3, `step ${g.step}: built at ${first}, the ground lies at ${last}`);
    // its smoke, and only while it is built
    assert(p.puffs.length > 20 && p.puffs.every((q) => q.at > last - 0.1 && q.at + q.life < p.shown), `step ${g.step}: smoke`);
    // a boost stays unless something has grown where it was
    kept += was.packed.boosts.filter((b) => p.boosts.some((o) => o.boost === b.boost && o.x === b.x && o.y === b.y)).length, had += was.packed.boosts.length;
    const { beasts } = new Arena(p), way = fieldTo(p.grid, p.start.x, p.start.y);
    assert(beasts.length > 1 && beasts.every((b) => wayLeft(p.grid, way, b.x, b.y) < Infinity && b.born >= p.built && b.born + RISE <= p.shown), `step ${g.step}: a beast out of reach, or too soon`);
    was = now;
  }
  assert(kept >= had / 3, `${kept} boosts of ${had} stayed`);
});

Deno.test("a mission: an outpost on any ground, one walks in by its gate and never through its fence, and what stands there stays from a step to the next", () => {
  PEOPLES.forEach((people, n) => {
    const relief = (["steep", "rough", "flat"] as const)[n % 3];
    let was: Stood | undefined, last: Packed | undefined;
    for (const o of growOutpost(people, 5, "medium", relief)) {
      const { packed: p, stood } = packOutpost(o, 5, "medium", was), at = `${people} ${relief}`;
      if (was) {
        let still = 0, moved = 0;
        for (let i = 3; i < p.tile.length; i += 4) if (p.color[i] !== KINDS.ground) p.tile[i] < 0 ? still++ : moved++;
        assert(still > 0 && moved > 0, `${at}: ${still} corners stay, ${moved} come`);
      }
      const inside = new Set(o.ground.map((c) => c.join())), all = reached(p.grid, Math.floor(p.start.x) + 0.5, Math.floor(p.start.y) + 0.5);
      const tiles = [...all].map((k) => k.split(",").map((v) => Math.floor(Number(v))).join()), solid = o.houses.flatMap((h) => h.tiles).length + o.pieces.filter((q) => !q.walked).reduce((s, q) => s + q.w * q.h, 0);
      assert(tiles.filter((k) => inside.has(k)).length > (inside.size - solid) * 0.95, `${at}: ${tiles.filter((k) => inside.has(k)).length} tiles of ${inside.size - solid}`);
      // the gate shut: nobody comes in
      const shut = { ...p.grid, solid: p.grid.solid.slice() };
      for (const dx of [0, 1]) shut.solid[(o.gate[1] - shut.y) * shut.w + o.gate[0] + dx - shut.x] = 1;
      const out = [...reached(shut, Math.floor(p.start.x) + 0.5, Math.floor(p.start.y) + 0.5)].map((k) => k.split(",").map((v) => Math.floor(Number(v))).join());
      assert(out.length > 20 && !out.some((k) => inside.has(k)), `${at}: in through the fence`);
      was = stood, last = p;
    }
    assertEquals([last!.id, last!.boosts.length], [null, 0]);
  });
});

Deno.test("one slides along a wall, and does not climb two levels", () => {
  // a row of 4 tiles: ground, one step, a cliff of two; a wall over them all
  const g: Grid = { x: 0, y: 0, w: 4, h: 2, level: new Int16Array([0, 1, 3, 3, 0, 0, 0, 0]), solid: new Uint8Array([0, 0, 0, 0, 1, 1, 1, 1]) };
  const at = walk(g, { x: 0.5, y: 0.5 }, 1, 1);
  assert(at.x > 1.4 && at.y < 0.75, JSON.stringify(at));
  assert(walk(g, at, 2, 0).x < 2);
});

Deno.test("what stops a walker is marked: whole tiles, fences, steps too high, and nothing else", () => {
  // open, one step up, a cliff of two; under them: solid, a fence on its side +x, nothing there
  const g: Grid = { x: 0, y: 0, w: 3, h: 2, level: new Int16Array([0, 1, 3, 0, 0, -1]), solid: new Uint8Array([0, 0, 0, 1, 0, 1]), walls: new Uint8Array([0, 0, 0, 0, 1, 0]) };
  const map = blockedMap(g), dots = (x: number, y: number) => Array.from({ length: DOTS * DOTS }, (_, i) => map[(y * DOTS + Math.floor(i / DOTS)) * 3 * DOTS + x * DOTS + i % DOTS]).filter(Boolean).length;
  // (the solid one without its only free corner)
  assertEquals([dots(0, 0), dots(1, 0), dots(2, 0), dots(0, 1), dots(1, 1), dots(2, 1)], [0, SIDE * DOTS, SIDE * DOTS, DOTS * DOTS - 6, SIDE * DOTS, 0]);
  assertEquals([map[DOTS * 2 - 1], map[DOTS], map[DOTS * 2]], [255, 0, 255]);
});

Deno.test("up on the screen is away from the eye", () => {
  const [x, y] = onGround(0, 1);
  assert(Math.abs(x - y) < 1e-9 && x > 0);
  assert(onGround(1, 0)[0] > 0 && onGround(1, 0)[1] < 0);
});

Deno.test("the player goes round a post by itself, hardly slows down along a wall, and stops at a long one", () => {
  const w = 11, g: Grid = { x: 0, y: 0, w, h: w, level: new Int16Array(w * w), solid: new Uint8Array(w * w) }, go = (at: { x: number; y: number }, dx: number, dy: number, n: number) => { for (let i = 0; i < n; i++) at = stroll(g, at, dx, dy); return at; };
  g.solid[5 * w + 5] = 1;
  assert(go({ x: 3.5, y: 5.5 }, 0.1, 0, 60).x > 7, "held by a post");
  for (let y = 0; y < w; y++) g.solid[y * w + 8] = 1;
  const wall = go({ x: 7, y: 5.5 }, 0.1, 0, 60);
  assert(wall.x < 8 && Math.abs(wall.y - 5.5) < 0.01, "it goes nowhere by itself along a wall");
  assert(go({ x: 7.7, y: 2 }, 0.07, 0.07, 40).y > 2 + 40 * 0.099 * 0.85, "slowed down along a wall");
});

Deno.test("the player cuts the free corners of a block, never those between two blocks, and the marks on the ground say so", () => {
  const w = 7, g: Grid = { x: 0, y: 0, w, h: w, level: new Int16Array(w * w), solid: new Uint8Array(w * w) };
  g.solid[3 * w + 3] = 1;
  // straight across the corner of the block, its middle just outside
  let at = { x: 2.5, y: 3.4 };
  for (let i = 0; i < 12; i++) at = walk(g, at, 0.1, -0.1, SLIM);
  assert(Math.abs(at.x - 3.7) < 1e-6 && Math.abs(at.y - 2.2) < 1e-6, `held at ${at.x}, ${at.y}`);
  assert(!stands(g, { x: 2.9, y: 3.5 }, 2.9, 3.5, SLIM) && !stands(g, { x: 2.9, y: 2.9 }, 2.9, 2.9), "only corners, and only the player");
  const dot = (x: number, y: number) => blockedMap(g)[Math.floor(y * DOTS) * w * DOTS + Math.floor(x * DOTS)];
  assertEquals([dot(3.05, 3.05), dot(3.5, 3.05), dot(3.5, 3.5)], [0, 255, 255]);
  // another block at its side: that corner is not free any more
  g.solid[3 * w + 2] = 1;
  assert(!stands(g, { x: 3.1, y: 2.9 }, 3.1, 2.9, SLIM));
  assertEquals(dot(3.05, 3.05), 255);
});
