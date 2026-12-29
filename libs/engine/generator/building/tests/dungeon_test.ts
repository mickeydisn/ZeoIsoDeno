import { assert, assertEquals, assertNotEquals } from "jsr:@std/assert";
import { DUNGEONS, type DungeonId, dungeonLayout } from "../grow/dungeonGraph.ts";
import { dungeonScene } from "../../voxelBuilding/dungeonScene.ts";

type P = { x: number; y: number };
const key = (x: number, y: number) => `${x},${y}`;
const near = ({ x, y }: P): P[] => [{ x: x + 1, y }, { x: x - 1, y }, { x, y: y + 1 }, { x, y: y - 1 }];

/** The open tiles a walker reaches from these, within one tile about the dungeon. */
function flood(from: P[], solid: Set<string>, box: number[]): Set<string> {
  const seen = new Set(from.map((p) => key(p.x, p.y))), queue = [...from];
  for (const p of queue) {
    for (const n of near(p)) {
      const k = key(n.x, n.y);
      if (seen.has(k) || solid.has(k) || n.x < box[0] || n.x > box[1] || n.y < box[2] || n.y > box[3]) continue;
      seen.add(k), queue.push(n);
    }
  }
  return seen;
}

Deno.test("dungeons: walled, in only by the gates, every building reached, seeded", () => {
  for (const id of Object.keys(DUNGEONS) as DungeonId[]) {
    assertNotEquals(JSON.stringify(dungeonLayout(id, 1).things), JSON.stringify(dungeonLayout(id, 2).things), id);
    const annexed = new Set<string>(), tall = DUNGEONS[id].tall;
    assertEquals(!!tall, DUNGEONS[id].age >= 3 && !DUNGEONS[id].town, `${id} tall`);
    for (let seed = 0; seed < 25; seed++) {
      const o = dungeonLayout(id, seed), at = `${id} ${seed}`;
      const solid = new Set([...o.wall.map(([x, y]) => key(x, y)), ...o.things.flatMap((t) => t.solid.map(([x, y]) => key(x, y))), ...o.decor.flatMap((d) => d.cells.map(([x, y]) => key(x, y)))]);
      const box = [-1, o.w, -1, o.h], outside = { x: -1, y: -1 }, doors = o.entrances.map(([x, y]) => ({ x, y }));
      assertEquals(o.gates.length, 2, at);
      assertEquals(o.things.filter((t) => t.landmark).length, DUNGEONS[id].ends.length + 1, `${at} landmarks`);
      assert(o.things.filter((t) => !t.landmark && t.kind !== "mass").length >= 4, `${at} structures`);
      // from age 3, tall ruins, each with an annex in an angle
      const raised = o.things.filter((t) => t.kind === tall?.kind);
      if (tall) assert(raised.length >= 1, `${at} no tall ruin`);
      for (const t of raised) {
        const annexes = t.parts!.filter((p) => p.addon);
        assert(annexes.length && t.parts!.length >= annexes.length + 3, `${at} tall ruin without annex`);
        annexes.forEach((p) => annexed.add(p.addon!));
      }
      // with the gates shut, nothing of the ground is reached from outside
      const shut = flood([outside], new Set([...solid, ...doors.map((d) => key(d.x, d.y))]), box);
      const ground = new Set(o.ground.map(([x, y]) => key(x, y)));
      assert([...shut].every((k) => !ground.has(k)), `${at} leak`);
      // the way round: nothing solid on it, all along the fence, in one piece, from the gates
      const round = new Set(o.ring.map(([x, y]) => key(x, y)));
      assert(round.size && [...round].every((k) => !solid.has(k)), `${at} way round blocked`);
      assert(o.wall.every(([x, y]) => near({ x, y }).every((n) => !ground.has(key(n.x, n.y)) || solid.has(key(n.x, n.y)) || round.has(key(n.x, n.y)) || doors.some((d) => d.x === n.x && d.y === n.y))), `${at} way round off the fence`);
      const notRound = new Set([...ground].filter((k) => !round.has(k)));
      for (let x = -1; x <= o.w; x++) for (let y = -1; y <= o.h; y++) if (!ground.has(key(x, y))) notRound.add(key(x, y));
      const along = flood([{ x: o.ring[0][0], y: o.ring[0][1] }], notRound, box);
      assert([...round].every((k) => along.has(k)), `${at} way round broken`);
      assert(doors.every((d) => near(d).some((n) => round.has(key(n.x, n.y)))), `${at} way round not at the gates`);
      // two tiles wide: nearly every tile of the way round is in a square of two
      const square = (x: number, y: number) => [[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([a, b]) => [[0, 0], [1, 0], [0, 1], [1, 1]].every(([c, d]) => round.has(key(x + a + c, y + b + d))));
      assert(o.ring.filter(([x, y]) => square(x, y)).length >= o.ring.length * 0.9, `${at} way round one tile wide`);
      // by each gate, the foot of every building
      for (const g of o.gates) {
        const walked = flood(g.cells.map(([x, y]) => ({ x, y })), solid, box);
        // every open tile of the courts
        assert(o.ground.every(([x, y]) => solid.has(key(x, y)) || walked.has(key(x, y))), `${at} court cut off`);
        // every plaza tile is walked on
        assert(o.yards.length && o.yards.every(([x, y]) => !solid.has(key(x, y)) && walked.has(key(x, y))), `${at} plaza not walkable`);
        for (const t of o.things) assert(t.solid.some(([x, y]) => near({ x, y }).some((n) => walked.has(key(n.x, n.y)))), `${at} ${t.kind} cut off`);
      }
      // the forecourts: more plaza than decor, the plaza walked on, the decor off the ways and two long at least
      const decor = o.decor.flatMap((d) => d.cells), ways = new Set([...o.paths, ...o.ring].map(([x, y]) => key(x, y)));
      assert(o.courts.length > decor.length * 1.5, `${at} ${o.courts.length} plaza, ${decor.length} decor`);
      assert(decor.every(([x, y]) => !ways.has(key(x, y))), `${at} decor on a way`);
      assert(o.decor.every((d) => d.cells.length >= 2), `${at} decor of one tile`);
      const walked = flood(doors, solid, box);
      assert(o.courts.every(([x, y]) => !solid.has(key(x, y)) && walked.has(key(x, y))), `${at} forecourt not walkable`);
      // nothing solid of one tile, or very rarely: each mass of solid tiles has four at least
      const left = new Set(o.things.flatMap((t) => t.solid.map(([x, y]) => key(x, y))));
      let small = 0;
      while (left.size) {
        const [x, y] = left.values().next().value!.split(",").map(Number), part = [{ x, y }];
        left.delete(key(x, y));
        for (const p of part) for (const n of near(p)) if (left.delete(key(n.x, n.y))) part.push(n);
        if (part.length < 4) small++;
      }
      assert(small <= 1, `${at} ${small} small solids`);
      // one step at most between walkable neighbours
      const level = (x: number, y: number) => o.level[y * o.w + x];
      for (const [x, y] of o.ground) {
        if (solid.has(key(x, y))) continue;
        for (const n of near({ x, y })) if (ground.has(key(n.x, n.y)) && !solid.has(key(n.x, n.y))) assert(Math.abs(level(x, y) - level(n.x, n.y)) <= 1, `${at} step at ${x},${y}`);
      }
      assert(Math.max(...o.level) >= 2, `${at} flat`);
    }
    assertEquals([...annexed].sort(), [...tall?.annexes ?? []].sort(), `${id} annexes`);
  }
});

Deno.test("dungeon scene: one entry a tile, faces kept inside it, the same for a seed", () => {
  for (const id of Object.keys(DUNGEONS)) {
    const { tiles, entrances } = dungeonScene(id, 3);
    assertEquals(new Set(tiles.map((t) => key(t.x, t.y))).size, tiles.length);
    assert(tiles.every((t) => t.faces.every((f) => f.pts.every(([x, y]) => Math.abs(x) <= 0.501 && Math.abs(y) <= 0.501))));
    const open = new Set(tiles.filter((t) => t.solid === null).map((t) => key(t.x, t.y)));
    assert(entrances.length && entrances.every((e) => open.has(key(e.x, e.y))));
    assertEquals(dungeonScene(id, 3).entrances, entrances);
  }
});
