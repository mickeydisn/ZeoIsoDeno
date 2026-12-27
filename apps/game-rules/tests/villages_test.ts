/** "Envoyer du monde" with the real rules: who leaves, what it costs, what comes back, and old saves. */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { parse, serialize } from "../../../libs/engine/game/save.ts";
import { cannotSend, jobless, stepVillages, villagePeople, villageRank } from "../../../libs/engine/game/settlers.ts";
import type { Ctx } from "../../../libs/engine/game/ctx.ts";
import type { GameState } from "../../../libs/engine/game/types.ts";
import { LAND, playRules } from "../tools/robot/playRules.ts";
import { recall } from "../tools/robot/checkpoints.ts";
import { Player } from "../tools/robot/player.ts";
import { realWorld } from "../tools/robot/world.ts";

const real = await playRules();
const rules = { ...real, settings: { ...real.settings, townTransport: true } };
const world = realWorld(rules, undefined, undefined, LAND);

/** A game of age 5 where the villages have been found, with people without work and food. */
function game() {
  const p = new Player(rules, world);
  p.s = parse(recall(rules, "age5").save).state!;
  const size = 400, seen: Record<string, true> = { ...p.s.seen_areas };
  for (let x = -size / 32; x <= size / 32; x++) for (let y = -size / 32; y <= size / 32; y++) seen[`${x},${y}`] = true;
  p.s.seen_areas = seen;
  p.s.neighbours = undefined; // the robot may have sent some already
  return p;
}

const village = rules.neighbours![0];

Deno.test("a group without work leaves with its food, and the village rises", () => {
  const p = game();
  assertEquals(cannotSend(p.s, rules, village.id), null);
  const before = p.s.citizens.length, working = p.s.citizens.filter((z) => z.job !== null).length;
  p.send({ type: "sendPeople", id: village.id });
  assertEquals(p.s.citizens.length, before - 5);
  assertEquals(p.s.citizens.filter((z) => z.job !== null).length, working, "nobody at work leaves");
  assertEquals(villagePeople(p.s, village.id), 5);
  assertEquals(villageRank(5), 1);
  assertEquals(cannotSend(p.s, rules, village.id)?.code, "village_rest", "one group at a time");
});

Deno.test("nothing free and no way to be stuck: no food or too few idle people, nobody leaves", () => {
  const p = game();
  const hungry: GameState = { ...p.s, inventory: { ...p.s.inventory, slots: [] }, placed: p.s.placed.map((q) => ({ ...q, store: [] })) };
  assertEquals(cannotSend(hungry, rules, village.id)?.code, "village_food");
  const busy: GameState = { ...p.s, citizens: p.s.citizens.filter((z) => z.job !== null).concat(jobless(p.s).slice(0, 7)) };
  assertEquals(cannotSend(busy, rules, village.id)?.code, "village_few");
});

Deno.test("the village sends its goods to the reserves, again and again", () => {
  const p = game();
  p.send({ type: "sendPeople", id: village.id });
  const s = p.s, item = village.gives[0].id;
  const held = () => s.placed.reduce((n, q) => n + (q.store.find((x) => x.id === item)?.n ?? 0), 0);
  for (const q of s.placed) q.store = []; // room in every reserve
  s.time = Math.ceil(s.neighbours![village.id].gift!); // the villages are looked at on a whole second
  const c = { s, rules, events: [] } as unknown as Ctx;
  stepVillages(c, 0.25);
  assertEquals(held(), village.gives[0].n, "a hamlet sends its goods once");
  assert(s.neighbours![village.id].gift! > s.time);
});

Deno.test("the save keeps the village", () => {
  const p = game();
  p.send({ type: "sendPeople", id: village.id });
  assertEquals(parse(serialize(p.s)).state!.neighbours, p.s.neighbours);
});

Deno.test("a save of before (a village traded with, nobody sent) opens the same", () => {
  const p = game();
  p.s.neighbours = { [village.id]: { trust: 2, trades: 2, nextAt: 10 } };
  const back = parse(serialize(p.s)).state!;
  assertEquals(back.neighbours, p.s.neighbours);
  assertEquals(villagePeople(back, village.id), 0);
});

Deno.test("a town of the player takes a group too, and no house is given", () => {
  const p = game();
  p.s.towns = [{ id: 1, name: "Essai", biome: "forest", x: 200, y: 200, level: 1, stock: [], grows: [], acc: 0 }];
  p.send({ type: "sendPeople", id: "town:1" });
  assertEquals(p.s.towns[0].people, 11);
  assertEquals(p.s.towns[0].homes, undefined);
  assertEquals(parse(serialize(p.s)).state!.towns![0].sentAt, p.s.time);
});
