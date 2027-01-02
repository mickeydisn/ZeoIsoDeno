/** The storages of ages 3 and 4 with the real rules and generator: every kind grows, and each may be taken back. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { grow } from "../../generator/building/grow/grow.ts";
import { BUILDINGS } from "../../generator/building/tests/buildings.ts";
import type { BuildingConfig } from "../../generator/building/types.ts";
import { growRoom } from "../growing/room.ts";
import { capacityByAge, capacityOf } from "../sites/levels.ts";
import { checkRules } from "../rules.ts";
import { newGame, reduce } from "../state.ts";
import type { Action, GameState, Placed } from "../types.ts";
import { growCost, merged, unitsOf } from "../growing/lookup.ts";
import { kindAllowed } from "../rules/ageBands.ts";

const real = checkRules(JSON.parse(await readGameText())).rules;
// every kind in one storage, to grow and take back each: the places and branches of a quarter have their own tests
const rules = { ...real, builds: real.builds.map((b) => b.grows ? { ...b, levels: undefined, grows: { ...b.grows, levels: undefined, sizes: undefined, kinds: b.grows.kinds.map((k) => ({ ...k, seconds: 0.1 })) } } : b) };

for (const [id, age] of [["grow_stone", 3], ["grow_store4", 4]] as const) {
  Deno.test(`${id}: every kind grows, its places are all told, and one of each is taken back with no goods lost`, () => {
    const own = rules.builds.find((b) => b.id === id)!, g = { ...own.grows!, kinds: own.grows!.kinds.filter((k) => kindAllowed(rules, own, k)) }; // (a block of another age is refused)
    let s: GameState = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
    Object.assign(s, { player: null, placed: [], paths: {}, citizens: [], age, unlocks: g.kinds.flatMap((k) => k.unlock ?? []) });
    s.inventory = { ...s.inventory, size: 400 };
    s.placed.push({ id: 90, build: id, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], age, progress: 1, built: true, store: [], input: [], worker: null, supply: null, grow: { seed: 7, level: 0, names: [], grown: [], closed: [], done: [] } } as unknown as Placed);
    const act = (a: Action) => {
      const r = reduce(s, a, rules);
      s = r.state;
      for (const e of r.events) {
        assert(e.type !== "refused" && e.type !== "growFailed" && e.type !== "growCutFailed", JSON.stringify(e));
        if (e.type === "growReady") act({ type: "grown", id: 90, answer: grow((BUILDINGS as Record<string, BuildingConfig>)[g.config], e.ask) });
      }
    };
    const p = () => s.placed.find((q) => q.id === 90)!, kinds = () => unitsOf(p().grow!.done);
    const run = (n: number) => {
      for (let i = 0; i < n; i++) act({ type: "tick", dt: 0.5 });
    };
    run(2);
    // the kinds in turn, two of each, a yard when it is asked for; the free ways last, when there are alleys to widen
    const two = (way: boolean) => g.kinds.filter((k) => k.id !== "yard" && !!k.way === way).flatMap((k) => k.most === 1 ? [k.id] : [k.id, k.id]);
    const want = two(false).concat("yard", "yard", two(true));
    while (want.length) {
      const room = growRoom(g, p().grow!.done, [], s.unlocks), next = room.next, open = room.kinds.filter((k) => k.can).map((k) => k.id), at = want.findIndex((k) => open.includes(k)), k = at < 0 ? next.includes("yard") ? "yard" : next[0] : want.splice(at, 1)[0];
      act({ type: "growOrder", id: 90, units: [{ kind: k, n: 1 }] });
      p().input.push(...growCost(g, [{ kind: k, n: 1 }], p().grow!.done));
      run(4);
    }
    assertEquals(new Set(kinds()).size, g.kinds.length);
    const def = rules.builds.find((b) => b.id === id)!;
    assertEquals(capacityByAge(def, p()).reduce((n, x) => n + x.places, 0), capacityOf(def, p()));
    p().store = [{ id: "wood", n: 50 }, { id: "plank", n: 120 }, { id: "nail", n: 300 }];
    // the yards carry the others: last
    for (const k of g.kinds.toReversed()) {
      const before = kinds().length;
      act({ type: "growRemove", id: 90, units: [kinds().lastIndexOf(k.id)] });
      run(4);
      assertEquals(kinds().length, before - 1, `${k.id} stays: ${JSON.stringify(p().grow!.cut)}`);
    }
    for (const [item, n] of [["wood", 50], ["plank", 120], ["nail", 300]] as const) {
      const all = [...s.inventory.slots, ...s.placed.flatMap((q) => [...q.store, ...q.input])].reduce((a, x) => a + (x?.id === item ? x.n : 0), 0);
      assert(all >= n, `${item}: ${all}`);
    }
    assertEquals(merged(kinds()), p().grow!.done);
  });
}
