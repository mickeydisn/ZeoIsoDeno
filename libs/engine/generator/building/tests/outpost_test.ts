/** The outposts: they grow step by step, all is walked to from one gate, the kits draw every name of their files, the rules' ones stand. */
import { assert, assertEquals } from "jsr:@std/assert";
import type { NeighbourDef } from "../../../game/types/world.ts";
import { OUTPOST_CUTS } from "../../voxelBuilding/kits/outposts/outpostsCut.ts";
import { OUTPOST_DECOR } from "../../voxelBuilding/kits/outposts/outpostsDecor.ts";
import { outpostScene, outpostThing } from "../../voxelBuilding/places/outpostScene.ts";
import { hasOutpost, outpostSizes } from "../../voxelBuilding/places/outpostSprite.ts";
import { villageSite } from "../../map/lands/villageSite.ts";
import { VILLAGE_OUTPOSTS, type VillagePeople } from "../grow/outposts/outpostConfig.ts";
import { lastStep, type Outpost, outpostLayout, outpostSteps, pieceTiles, type Tile } from "../grow/outposts/outpostGraph.ts";
import { readConf } from "./buildings.ts";

const PEOPLES = Object.keys(VILLAGE_OUTPOSTS) as VillagePeople[];
const key = ([x, y]: Tile) => `${x},${y}`;
const near = ([x, y]: Tile): Tile[] => [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];

function check(o: Outpost<VillagePeople>, at: string): void {
  const houses = o.houses.map((h) => h.tiles.map((t): Tile => [t.x, t.y])), pieces = o.pieces.map(pieceTiles);
  const stands = [...houses, ...pieces].flat().map(key), built = new Set(stands), ground = new Set(o.ground.map(key));
  assertEquals(built.size, stands.length, `${at}: one on another`);
  assert(stands.every((k) => ground.has(k)), `${at}: out of the fence`);
  assert(o.paths.every((p) => ground.has(key(p)) && !built.has(key(p))), `${at}: a way under a block`);
  const solid = new Set([...houses, ...pieces.filter((_, i) => !o.pieces[i].walked)].flat().map(key)), seen = new Set([key(o.gate)]);
  for (const k of seen) for (const n of near(k.split(",").map(Number) as unknown as Tile)) if (ground.has(key(n)) && !solid.has(key(n))) seen.add(key(n));
  for (const thing of [...houses, ...pieces]) assert(thing.some((t) => near(t).some((n) => seen.has(key(n)))), `${at}: ${thing[0]} is not walked to`);
  // the fence is one closed line, broken at the gate only
  const ends = new Set(o.fence.map((r) => key(r.b)));
  assertEquals(o.fence.filter((r) => !ends.has(key(r.a))).map((r) => key(r.a)), [`${o.gate[0] + 2},${o.gate[1]}`], `${at}: the fence`);
}

Deno.test("outposts: each step grows on the one before, all walked to from the one gate", () => {
  for (const people of PEOPLES) {
    let before: string[] = [];
    const steps = outpostSteps(people, 7, lastStep(people));
    steps.forEach((o, i) => {
      const at = `${people} step ${i}`;
      check(o, at);
      assertEquals(o.skipped, [], at);
      // a house may be built longer; its tiles stay built, the pieces stay as they are
      const built = new Set(o.houses.flatMap((h) => h.tiles.map((t) => `${h.kind} ${t.x},${t.y}`))), pieces = o.pieces.map((p) => JSON.stringify(p));
      assert(before.every((b) => built.has(b) || pieces.includes(b)), `${at}: something moved`);
      assert(built.size + pieces.length > before.length, `${at}: nothing more`);
      before = [...built, ...pieces];
    });
  }
});

Deno.test("outposts: growing keeps the place, the door and the trading house", () => {
  const sizes = outpostSizes("reed_fishers", 7);
  const at = (size: 1 | 2 | 3) => villageSite({ id: "v", name: "V", at: { x: 0, y: 0 }, seed: 7, sizes, size }, { level: () => 1, water: () => false }, { solid: new Set(), paths: new Set() })!;
  const small = at(1), large = at(3);
  assertEquals([large.at, large.trade, large.plot, large.place], [small.at, small.trade, small.plot, small.place]);
  const built = new Set(large.tradeTiles);
  assert(small.tiles.filter((t) => t.part === 0 && t.solid === "house").every((t) => built.has(`${t.x},${t.y}`)));
});

Deno.test("outposts: the same draw gives the same outpost, another one another", () => {
  assertEquals(outpostLayout("reed_fishers", 7, 1), outpostLayout("reed_fishers", 7, 1));
  const seen = [1, 2, 3, 4].map((seed) => outpostLayout("reed_fishers", seed, 1));
  seen.forEach((o, i) => check(o, `seed ${i + 1}`));
  assertEquals(new Set(seen.map((o) => JSON.stringify(o.ground))).size, 4);
});

Deno.test("outposts: the kits draw every name of the files, at its size", () => {
  for (const people of PEOPLES) {
    const { place, things } = VILLAGE_OUTPOSTS[people];
    assertEquals(Object.keys(place.halls).filter((kind) => !OUTPOST_CUTS[people].ruins[kind]), [], people);
    for (const { thing, size } of Object.values(things)) {
      assert(outpostThing(people, thing)(() => 0.5).length, `${people}: ${thing}`);
      const decor = OUTPOST_DECOR[people].find((d) => d.id === thing);
      if (decor) assertEquals([decor.w, decor.h], size, `${people}: ${thing}`);
    }
  }
});

Deno.test("outpost scene: one entry a tile, faces kept inside it, houses and fence solid, deterministic", () => {
  for (const people of PEOPLES) {
    const { tiles } = outpostScene(people, 7, 0);
    assertEquals(new Set(tiles.map((t) => key([t.x, t.y]))).size, tiles.length);
    assert(tiles.every((t) => Number.isInteger(t.x) && Number.isInteger(t.y)));
    assert(tiles.every((t) => t.faces.every((f) => f.pts.every(([x, y]) => Math.abs(x) <= 0.501 && Math.abs(y) <= 0.501))));
    assert(tiles.some((t) => t.solid === "house") && tiles.some((t) => t.solid === "fence") && tiles.some((t) => t.solid === null));
  }
  assertEquals(outpostScene("reed_fishers", 7, 0).tiles, outpostScene("reed_fishers", 7, 0).tiles);
});

Deno.test("outposts: every neighbour of the rules has one", () => {
  // a later age may complete a village by its id
  const villages = new Map<string, Partial<NeighbourDef>>();
  for (const r of Object.values(readConf("game-rules"))) for (const v of (r as { neighbours?: NeighbourDef[] }).neighbours ?? []) villages.set(v.id, { ...villages.get(v.id), ...v });
  assert(villages.size);
  for (const [id, v] of villages) assert(v.outpost && hasOutpost(id), id);
});
