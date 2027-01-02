import { assertEquals } from "@std/assert";
import { homesWanted, homesWithoutWork, lodging, walkSpan, workWithoutHomes } from "../mayor/know/lodging.ts";
import type { Hands } from "../mayor/act/hands.ts";
import { loadHabits } from "../mayor/know/habits.ts";
import { Memory } from "../mayor/know/memory.ts";

Deno.test("mayor: homes are wanted beside the posts whose workers live too far", () => {
  const at = (id: number, build: string, x: number) => ({ id, build, x, y: 0, cells: [{ x, y: 0 }], built: true, store: [] });
  const s = {
    time: 0, age: 3, paths: {}, bridges: {}, unlocks: [],
    placed: [at(1, "hut", 0), at(2, "post", 10), at(3, "post", 200), at(4, "hut", 400)],
    citizens: [2, 3, 3].map((job, id) => ({ id, home: 1, job })),
  };
  const rules = { settings: { sleepReach: 60 }, unlocks: [], builds: [{ id: "hut", role: "house", houses: 4 }, { id: "post", role: "post" }] };
  const p = { s, rules, world: {}, land: { isOutpost: () => false } } as unknown as Hands;
  const [home, near, far, empty] = s.placed as never[];
  assertEquals(walkSpan(p, near, home), 10);
  assertEquals(workWithoutHomes(p), far);
  assertEquals(homesWanted(p, far), 2);
  assertEquals(homesWanted(p, near), 0);
  assertEquals(lodging(p).spare.get(home), 3);
  assertEquals(homesWithoutWork(p), empty);
});

Deno.test("mayor: what found no place again and again waits longer each time", () => {
  loadHabits(JSON.parse(Deno.readTextFileSync("iso-config/game-rules/mayor.json")));
  let time = 0, ground = "a";
  const memory = new Memory(() => time, () => ground), act = { what: "grow_mine2", item: "clay" };
  const fail = (at: number) => (time = at, memory.noPlace(act), ground += "a");
  fail(0);
  assertEquals(memory.missed(act), false);
  fail(10), fail(20);
  time = 500;
  assertEquals(memory.missed(act), true);
  time = 20 + 600;
  assertEquals(memory.missed(act), false);
  memory.placed(act);
  assertEquals(memory.misses.size, 0);
});
