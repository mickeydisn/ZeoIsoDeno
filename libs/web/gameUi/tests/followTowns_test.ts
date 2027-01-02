/** The second towns on the two maps (map/followTowns.ts, followPlates.ts). */
import { assert, assertEquals } from "@std/assert";
import { game, rules } from "../../../engine/game/tests/helpers.ts";
import { mapTowns, townWalkers } from "../map/followTowns.ts";
import { Plates } from "../map/followPlates.ts";

const dry = () => false;
const town = (people: number) => ({ id: 1, name: "Sablon", biome: "desert", x: 60, y: -40, level: 1, stock: [], grows: [], acc: 0, people, homes: Math.ceil(people / 4) });
const withTown = (people: number) => ({ ...game(), time: 5000, towns: [town(people)] });

Deno.test("maps: a second town has its streets, its buildings and its cleared ground, near its place", () => {
  const { paths, placed, cover } = mapTowns(withTown(30), rules, dry);
  assert(Object.keys(paths).length > 5 && placed.length > 3 && cover.size > 10);
  for (const p of placed) assert(Math.hypot(p.x - 60, p.y + 40) < 60, `${p.build} ${p.x},${p.y}`);
});

Deno.test("maps: what is drawn holds the towns and the camp, and follows a town that grows", () => {
  const land = { wetTile: dry } as unknown as ConstructorParameters<typeof Plates>[0], plates = new Plates(land), small = withTown(8);
  plates.look(small, rules);
  const before = plates.version, few = plates.withTowns(small);
  assert(few.placed.length > small.placed.length && few.placed.length === mapTowns(small, rules, dry).placed.length + small.placed.length);
  plates.look(small, rules);
  assertEquals(plates.version, before);
  const big = withTown(60);
  plates.look(big, rules);
  assert(plates.version > before && plates.withTowns(big).placed.length > few.placed.length);
  assertEquals(new Plates(land).withTowns(game()).placed.length, game().placed.length);
});

Deno.test("maps: the people of a town walk in it, at most 12", () => {
  const s = withTown(40), k = [0, 40, 90, 200, 400].map((t) => townWalkers({ ...s, time: 5000 + t }, rules, t, dry));
  assert(k.some((w) => w.length) && k.every((w) => w.length <= 12));
  for (const p of k.flat()) assert(Math.hypot(p.x - 60, p.y + 40) < 60);
});
