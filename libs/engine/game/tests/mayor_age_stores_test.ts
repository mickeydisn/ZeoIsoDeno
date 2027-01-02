/** The mayor's storages and carriers by age (`settings.ageWork`, mayor/know/bands.ts): the real rules plus the setting. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { bandsNeeded, hubOf, storeFor } from "../mayor/know/bands.ts";
import type { Knowledge } from "../mayor/know/knowledge.ts";
import { loadHabits } from "../mayor/know/habits.ts";
import { relayIn } from "../mayor/lever/carriers.ts";
import { checkRules } from "../rules.ts";
import { newGame } from "../state.ts";
import type { Placed } from "../types.ts";

const raw = JSON.parse(await readGameText());
raw.settings.ageWork = { below: 2, above: 1, speed: { same: 0.15, above: -0.15, below: [-0.1, -0.2] } };
const rules = checkRules(raw).rules!;
loadHabits(rules);
const def = (id: string) => rules.builds.find((b) => b.id === id)!;

/** A town of figures: buildings on one line, every reserve with room. */
function town() {
  const s = { ...newGame(rules, { seed: 1, start: { x: 0, y: 0 } }), age: 3, placed: [] as Placed[], citizens: Array.from({ length: 600 }, () => ({ job: null })) as never[] };
  let id = 1;
  const add = (build: string, x: number, more: Partial<Placed> = {}): Placed => {
    const p = { id: id++, build, x, y: 0, r: 0, cells: [{ x, y: 0 }], built: true, store: [], input: [], ...more } as unknown as Placed;
    s.placed.push(p);
    return p;
  };
  const at = (n: number) => s.placed.find((q) => q.id === n);
  const p = {
    s, rules, def, at, shelved: () => 0, roomOf: () => 999, land: { isOutpost: () => false },
    quarters: { of: (b: string) => s.placed.filter((q) => q.build === b), count: () => 0, within: () => null, more: () => ({ do: "pay" }) },
  };
  const k = { p, reserves: () => s.placed.filter((q) => def(q.build).role === "depot"), crew: () => 0, posts: { look: () => {}, bands: new Map() } } as unknown as Knowledge;
  /** A storage quarter: its reserve and, said so, its relay. */
  const store = (build: string, x: number, relay = true) => {
    const q = add(build, x, { grow: { grown: [{}] } } as Partial<Placed>);
    add("woodpile", x, { part: { of: q.id, kind: "reserve", n: 1 } as Placed["part"] });
    if (relay) add("relay", x, { part: { of: q.id, kind: "relay", n: 1 } as Placed["part"] });
    return q;
  };
  return { add, store, k };
}

const need = (k: Knowledge) => bandsNeeded(k, () => 1, () => 4);

Deno.test("mayor: each thing goes to the storage quarter of its age", () => {
  const { k } = town();
  assertEquals(["plank", "beam"].map((i) => storeFor(k, i)?.id), ["grow_store2", "grow_stone"]);
});

Deno.test("mayor: what waits in the workshops of one age asks carriers of that age alone", () => {
  const { add, store, k } = town();
  store("grow_store2", 0), store("grow_stone", 10);
  add("carpenter", 40);
  const planks = need(k).get("grow_store2")!.need;
  add("carpenter", 42, { store: [{ id: "plank", n: 400 }] });
  const after = need(k);
  assert(after.get("grow_store2")!.need > planks + 4, `${planks} -> ${after.get("grow_store2")!.need}`);
  assert(!after.has("grow_stone"), "nothing of age 3 moves");
});

Deno.test("mayor: a workshop only ordered asks a storage of the age of its things", () => {
  const { add, k } = town();
  assert(!need(k).has("grow_stone"));
  add("grow_craft3", 20, { grow: { grown: [{}], order: { units: [{ kind: def("grow_craft3").grows!.kinds.find((x) => x.gives?.work && def(x.gives.work.build).workshop?.out.some((o) => o.id === "beam"))!.id, n: 1 }] } } } as unknown as Partial<Placed>);
  assert(need(k).get("grow_stone")!.need >= 1);
});

Deno.test("mayor: one more storage spares walking only when its users are far from those that stand", () => {
  const { add, store, k } = town();
  store("grow_store2", 0);
  const near = add("carpenter", 5), far = add("carpenter", 300), depots = k.reserves();
  const users = (list: Placed[]) => ({ need: 2, users: list.map((at) => ({ at, weight: 60 })) });
  assertEquals(hubOf(k, users([near]), depots)!.spared, 0);
  const hub = hubOf(k, users([near, far]), depots)!;
  assertEquals(hub.at.id, far.id);
  assert(hub.spared > 1, `${hub.spared}`);
});

Deno.test("mayor: no more relays once the storage has the places it needs", () => {
  const { store, k } = town();
  store("grow_store2", 0);
  k.posts.bands.set("grow_store2", { need: 1, users: [] });
  assertEquals(relayIn(k, def("grow_store2"))!.do, "wait");
  k.posts.bands.set("grow_store2", { need: 9, users: [] });
  assertEquals(relayIn(k, def("grow_store2"))!.do, "pay");
});
