/**
 * A factory on the real rules, engine only: quarry -> strap -> arm -> stone cutter -> arm -> strap -> store.
 * No path leads to the store: the lines and the arms carry, the two workers only work.
 *
 *   deno test -A apps/game-rules/tests/belt_factory_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "@iso-engine/game/rules.ts";
import { newGame, reduce } from "@iso-engine/game/state.ts";
import type { Action } from "@iso-engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const row = (y: number, from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => ({ x: from + i, y }));

Deno.test("real factory: quarry, straps and arms fill a store with cut stone", async () => {
  const { rules } = checkRules(JSON.parse(await readGameText()));
  let s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -90, y: 10 }, world: "bot", wreck: false });
  s.age = 6;
  s.unlocks.push("courroies");
  const put = (build: string, x: number, y: number, size: number, r = 0) => {
    const cells = Array.from({ length: size * size }, (_, i) => ({ x: x + (i % size), y: y + Math.floor(i / size) }));
    const p = { id: s.nextId++, build, x, y, r, built: true, progress: 1, cells, input: [], store: [], worker: null, supply: 40 };
    s.placed.push(p);
    return p;
  };
  put("quarry", 0, 0, 3);
  put("stonecutter", 8, 0, 3);
  const store = put("woodpile", 16, 0, 2);
  put("beltarm", 7, 1, 1, 3);
  put("beltarm", 11, 1, 1, 3);
  const hut = put("cabane_b", 4, 5, 3);
  s.citizens = [0, 1].map((i) => ({ id: s.nextId++, name: `Ami ${i}`, home: hut.id, job: null, depot: null, phase: "idle" as const, x: 4 + i, y: 4.5, carry: null, route: [], leg: 0, timer: 0, why: null }));
  s.inventory = { ...s.inventory, slots: [{ id: "iron_ingot", n: 8 }] };
  const send = (a: Action) => {
    const r = reduce(s, a, rules);
    s = r.state;
    assertEquals(r.events.filter((e) => e.type === "refused"), []);
  };
  send({ type: "path", tiles: [...row(3, 1, 9), { x: 5, y: 4 }], on: true, kind: "earth" });
  send({ type: "path", tiles: row(1, 3, 6), on: true, kind: "strap" });
  send({ type: "path", tiles: row(1, 12, 15), on: true, kind: "strap" });
  for (let i = 0; i < 600; i++) send({ type: "tick", dt: 0.5 });
  const got = s.placed.find((p) => p.id === store.id)!.store.find((x) => x.id === "cutstone")?.n ?? 0;
  const why = s.citizens.map((z) => `${z.job}:${z.phase}:${z.why?.code ?? ""}`).join(" ");
  assert(got >= 5, `cut stone in the store: ${got}; ${why}`);
});
