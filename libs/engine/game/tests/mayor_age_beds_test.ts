/** The beds of the mayor by age of home (mayor/know/ageBeds.ts, act/welcome.ts): the real rules plus `ageWork`. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import type { Ctx } from "../ctx.ts";
import { welcomeByAge } from "../mayor/act/welcome.ts";
import { countAges, lackedAges } from "../mayor/know/ageBeds.ts";
import type { Knowledge } from "../mayor/know/knowledge.ts";
import { homes } from "../mayor/lever/homes.ts";
import { loadHabits } from "../mayor/know/habits.ts";
import { Posts } from "../mayor/know/posts.ts";
import { sendAway } from "../people/homes.ts";
import { dwellerOf, settleBeds } from "../people/dwellers.ts";
import { checkRules } from "../rules.ts";
import { kindAge } from "../rules/ageBands.ts";
import { newGame } from "../state.ts";
import type { Citizen, GameState, Placed } from "../types.ts";

const raw = JSON.parse(await readGameText());
raw.settings.ageWork = { below: 2, above: 1, speed: { same: 0.15, above: -0.15, below: [-0.1, -0.2] } };
const rules = checkRules(raw).rules!;
loadHabits(rules);

const put = (id: number, build: string, x: number): Placed => ({ id, build, x, y: 0, r: 0, cells: [{ x, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null } as Placed);
const man = (id: number, home: number): Citizen => ({ id, name: `c${id}`, home, job: null, depot: null, phase: "idle", x: 0, y: 0, carry: null, route: [], leg: 0, timer: 0, why: null });
// a home of age 1 and one of age 3
const HUT = rules.builds.find((b) => b.houses && !b.grows && (b.dwellerAge ?? b.age ?? 1) === 1)!;
const HOUSE = rules.builds.find((b) => b.id === "timberhouse")!;
// a block of knowledge of age 3
const QUARTER = rules.builds.find((b) => b.grows?.family === "research" && b.age === 3)!;
const BLOCK = QUARTER.grows!.kinds.find((k) => k.gives?.work && kindAge(rules, QUARTER, k) === 3)!;

function town(placed: Placed[], citizens: Citizen[], age = 3): GameState {
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  const out = { ...s, age, placed, citizens, nextId: 1000 };
  out.paths = Object.fromEntries(Array.from({ length: 40 }, (_, x) => [`${x},1`, "earth" as const]));
  settleBeds(out, rules);
  return out;
}
const study = (): Placed[] => [put(5, QUARTER.id, 10), { ...put(6, BLOCK.gives!.work!.build, 11), part: { of: 5, kind: BLOCK.id, n: 1 } }];

Deno.test("mayor: knowledge of a new age asks for beds of that age, before its quarter is there", () => {
  const ages = countAges(town([put(1, HUT.id, 0)], [man(10, 1)]), rules);
  assert((ages.lack.get(3) ?? 0) > 0);
  assert(ages.nobody.has(3));
  assertEquals(lackedAges(ages)[0], 3);
});

Deno.test("mayor: beds that stand, ordered or closed, are not built again", () => {
  const s = town([put(1, HOUSE.id, 0), ...study()], []);
  s.placed[0].conf = { beds: 0 };
  const ages = countAges(s, rules);
  assertEquals(ages.lack.get(3), undefined);
  assert((ages.short.get(3) ?? 0) > 0);
});

function mayor(s: GameState, wanted: number) {
  const c = { s, rules, events: [] } as unknown as Ctx, note = { shut: {} as Record<number, number> };
  const p = {
    s,
    rules,
    land: { isOutpost: () => false },
    at: (id: number) => s.placed.find((q) => q.id === id),
    send: (a: { type: string; id: number; set?: { beds: number | null }; n?: number }) => {
      const q = s.placed.find((x) => x.id === a.id)!;
      if (a.type === "sendAway") sendAway(c, a.id, undefined, a.n);
      else if (a.set!.beds === null) delete q.conf!.beds;
      else (q.conf ??= {}).beds = a.set!.beds;
      return [];
    },
  };
  return {
    p,
    daily: { note, larder: () => ({ share: 0 }) },
    demand: { wanted: () => wanted },
    people: () => s.citizens.length,
    posts: { people: 0 },
    memory: { rests: () => false, mark: () => {} },
  } as unknown as Knowledge;
}

Deno.test("mayor: free beds open for the age that lacks people, the others are closed", () => {
  const s = town([put(1, HUT.id, 0), put(2, HOUSE.id, 3), ...study()], []);
  const k = mayor(s, 0);
  welcomeByAge(k);
  assertEquals(s.placed[0].conf?.beds, 0);
  assertEquals(s.placed[1].conf?.beds, countAges(s, rules).need.get(3));
});

Deno.test("mayor: a full town gives up an idle person of an age nobody needs, who takes the bed that lacked", () => {
  const s = town([put(1, HUT.id, 0), put(2, HOUSE.id, 3), ...study()], [man(10, 1)]);
  welcomeByAge(mayor(s, 1));
  assertEquals(s.citizens.length, 1);
  assertEquals([s.citizens[0].home, s.citizens[0].homeless], [2, undefined]);
  assertEquals(s.placed[0].conf?.beds, 0);
});

Deno.test("mayor: nobody at work is moved to make room", () => {
  const s = town([put(1, HUT.id, 0), put(2, HOUSE.id, 3), ...study()], [man(10, 1)]);
  s.citizens[0].job = 6;
  welcomeByAge(mayor(s, 1));
  assertEquals(s.citizens[0].home, 1);
});

Deno.test("mayor: a bed of an age that waits for a research never stops the beds that can be built now", () => {
  const s = town([put(1, HUT.id, 0), ...study()], [man(10, 1)]);
  // the quarters answer: a study for the homes of age 3 alone, else the best kind asked
  const more = (ways: { grow: typeof HUT; kind: { id: string; dwellerAge?: number } }[]) =>
    ways.every((w) => (dwellerOf(w.grow, w.kind.id)?.age ?? 0) === 3) ? { do: "study", what: "closed", gates: [] } : { do: "pay", what: "open", cost: [] };
  const k = { ...mayor(s, 40), beds: () => 4, free: () => 0 } as unknown as Knowledge;
  Object.assign(k.p, { have: () => 999, recipe: () => undefined, lacks: () => undefined, quarters: { more, coming: () => 0 } });
  assert(lackedAges(countAges(s, rules)).includes(3));
  assertEquals((homes(k) as { what: string } | null)?.what, "open");
});

Deno.test("mayor: what the running research still waits for is awaited by the posts", () => {
  const unlock = rules.unlocks.find((u) => u.cost.length)!, [c] = unlock.cost;
  const s = { ...town([], []), research: { unlock: unlock.id, fed: {} as Record<string, number>, acc: 0 } } as unknown as GameState;
  const k = { p: { s, rules, have: () => 0 }, outlook: null, lacking: null } as unknown as Knowledge;
  const wanted = () => (new Posts(k) as unknown as { wanted(): string[] }).wanted();
  assert(wanted().includes(c.id));
  s.research!.fed[c.id] = c.n;
  assert(!wanted().includes(c.id));
});
