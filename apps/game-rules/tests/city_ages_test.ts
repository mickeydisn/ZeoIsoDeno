/** Every rank of the city can be reached with what its age allows, on the real rules. */
import { assert, assertEquals } from "@std/assert";
import { KIND_OF_HOME, RANKS } from "@iso-engine/game/cityRules.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { newGame, reduce } from "@iso-engine/game/state.ts";
import type { GameState, Placed } from "@iso-engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
const ageOf = (ids: string[]) => Math.min(...rules.builds.filter((b) => ids.includes(b.id)).map((b) => b.age ?? 1));

Deno.test("city: the age written on a rank has its builds, homes and workshops", () => {
  for (const [i, rank] of RANKS.entries()) {
    assert(i === 0 || rank.age >= RANKS[i - 1].age, rank.name);
    for (const a of rank.asks) {
      if ("builds" in a) assert(ageOf(a.builds) <= rank.age, `${rank.name}: ${a.text}`);
      if ("people" in a && a.kind) assert(ageOf(Object.keys(KIND_OF_HOME).filter((id) => KIND_OF_HOME[id] === a.kind)) <= rank.age, `${rank.name}: ${a.text}`);
      if ("made" in a) assert(ageOf(rules.builds.filter((b) => b.workshop?.out.some((o) => o.id === a.made)).map((b) => b.id)) <= rank.age, `${rank.name}: ${a.text}`);
    }
  }
  // townsmen live in Paris blocks: that is what makes "Ville" wait for the age of the machines
  assertEquals(RANKS[4].age, ageOf(["townblock", "cornerblock", "tower"]));
});

Deno.test("city: at age 6 a camp with blocks, a school, a lamp and food becomes a Ville", () => {
  const s: GameState = newGame(rules, { start: { x: 0, y: 0 } });
  s.age = RANKS[4].age;
  const place = (id: number, build: string): Placed => ({ id, build, x: id * 8, y: 0, r: 0, cells: [{ x: id * 8, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null, age: 6 });
  s.placed = ["campfire", "school", "timberhouse", "townblock", "townblock", "street_lamp"].map((b, i) => place(i + 1, b));
  s.inventory.size = 40;
  s.inventory.slots = [{ id: "wood", n: 20 }, { id: "plank", n: 20 }];
  s.stats.produced = { ...s.stats.produced, bread: 20, glass: 10 };
  const homes = [...Array(8).fill(3), ...Array(12).fill(4), ...Array(12).fill(5)];
  s.citizens = homes.map((home, i) => ({ id: 900 + i, name: `c${i}`, home, job: null, depot: null, phase: "idle", x: 0, y: 0, carry: null, route: [], leg: 0 } as unknown as GameState["citizens"][number]));
  const after = reduce(s, { type: "tick", dt: 1 }, rules).state;
  assertEquals(after.city?.rank, 4);
});
