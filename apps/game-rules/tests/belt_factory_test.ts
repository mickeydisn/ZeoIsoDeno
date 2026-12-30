/**
 * A factory on the real rules, engine only: quarry -> strap -> arm -> stone cutter -> arm -> strap -> store.
 * No path leads to the store: the lines and the arms carry, the two workers only work.
 * Also on a stone vein, whole or used up (the pockets of a slow seam feed the chain).
 *
 *   deno test -A apps/game-rules/tests/belt_factory_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { alertsOf } from "../../../libs/web/gameUi/messages/alerts.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { newGame, reduce } from "@iso-engine/game/state.ts";
import type { Action, WorldView } from "@iso-engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const row = (y: number, from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => ({ x: from + i, y }));

/** Stone rocks of a vein just above the quarry. */
const ROCKS = row(-2, 0, 3).map((t) => ({ ...t, sheet: "VoxRock", label: "vox_ore_stone_low", n: 30 }));
const vein: WorldView = { near: (x, y, r) => ROCKS.filter((o) => Math.hypot(o.x - x, o.y - y) <= r) };

/** The factory of the browser trial, run `minutes` game minutes; `worked` = the seam is already used up. */
async function factory(minutes: number, view?: WorldView, worked = false) {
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
  if (worked) for (const o of ROCKS) s.harvested[`${o.x},${o.y}`] = null;
  const store = put("woodpile", 16, 0, 2);
  put("beltarm", 7, 1, 1, 3);
  put("beltarm", 11, 1, 1, 3);
  const hut = put("cabane_b", 4, 5, 3);
  s.citizens = [0, 1].map((i) => ({ id: s.nextId++, name: `Ami ${i}`, home: hut.id, job: null, depot: null, phase: "idle" as const, x: 4 + i, y: 4.5, carry: null, route: [], leg: 0, timer: 0, why: null }));
  s.inventory = { ...s.inventory, slots: [{ id: "iron_ingot", n: 8 }] };
  const send = (a: Action) => {
    const r = reduce(s, a, rules, view);
    s = r.state;
    assertEquals(r.events.filter((e) => e.type === "refused"), []);
  };
  send({ type: "path", tiles: [...row(3, 1, 9), { x: 5, y: 4 }], on: true, kind: "earth" });
  send({ type: "path", tiles: row(1, 3, 6), on: true, kind: "strap" });
  send({ type: "path", tiles: row(1, 12, 15), on: true, kind: "strap" });
  const said = new Set<string>();
  const quarry = s.placed[0].id;
  let left = 0; // ticks without anyone at the quarry, after the first minute
  for (let i = 0; i < minutes * 120; i++) {
    send({ type: "tick", dt: 0.5 });
    if (i > 120) for (const z of s.citizens) if (z.why) said.add(z.why.code);
    if (i > 120 && !s.citizens.some((z) => z.job === quarry)) left++;
  }
  const got = s.placed.find((p) => p.id === store.id)!.store.find((x) => x.id === "cutstone")?.n ?? 0;
  const why = s.citizens.map((z) => `${z.job}:${z.phase}:${z.why?.code ?? ""}`).join(" ");
  const hint = (code: string) => alertsOf(s, rules, (c) => c).find((a) => a.code === code)?.text;
  return { got, why, said, left, hint };
}

Deno.test("real factory: quarry, straps and arms fill a store with cut stone", async () => {
  const { got, why, said, hint } = await factory(5);
  assert(!hint("input_empty")?.includes("réserve"), `a fed workshop is told to link a reserve: ${hint("input_empty")}`);
  assert(got >= 5, `cut stone in the store: ${got}; ${why}`);
  assert(!said.has("no_path_reserve"), `a workshop fed by an arm asked for a path: ${[...said]}`);
});

Deno.test("real factory on a vein: rocks are walked to and the stone is cut", async () => {
  const { got, why } = await factory(5, vein);
  assert(got >= 5, `cut stone in the store: ${got}; ${why}`);
});

Deno.test("real factory on a used up seam: the worker stays and the pockets feed the chain", async () => {
  const { got, why, left } = await factory(12, vein, true);
  assert(got >= 5, `cut stone in the store: ${got}; ${why}`);
  assertEquals(left, 0, `the quarry lost its worker; ${why}`);
});
