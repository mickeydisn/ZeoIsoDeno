import { assert, assertEquals } from "@std/assert";
import { parse } from "../saves/save.ts";
import { add } from "../goods/inventory.ts";
import { act, game, rules, why } from "./worldFixture.ts";
import type { GameState, WorldView } from "../types.ts";

/** Water east of x = 1. */
const shore: WorldView = { navigable: (tiles) => tiles.filter((t) => t.x >= 1) };

const withWood = (s: GameState, n: number): GameState => ({ ...s, player: { x: 0, y: 0 }, inventory: add(s.inventory, rules.items, "wood", n).inv });

Deno.test("sailing: the raft is paid once, then kept; landing needs a shore", () => {
  const start = withWood(game(), 25);
  const on = act(start, { type: "embark" }, shore);
  assertEquals(on.state.sail, { aboard: "radeau", owned: ["radeau"] });
  const paid = on.state.inventory.slots.reduce((n, s) => n + s.n, 0);
  assertEquals(paid, 15);
  // far from any shore: stays aboard
  assert(why(act({ ...on.state, player: { x: 40, y: 0 } }, { type: "land" }, shore).events) !== undefined);
  const off = act(on.state, { type: "land" }, shore).state;
  assertEquals(off.sail, { aboard: null, owned: ["radeau"] });
  const again = act(off, { type: "embark" }, shore).state;
  assertEquals(again.inventory.slots.reduce((n, s) => n + s.n, 0), paid);
});

Deno.test("sailing: no water, no boat; no wood, no boat", () => {
  assertEquals(act(withWood(game(), 25), { type: "embark" }, { navigable: () => [] }).state.sail, undefined);
  assertEquals(act(withWood(game(), 2), { type: "embark" }, shore).state.sail, undefined);
});

Deno.test("sailing: a later boat makes the bag bigger while aboard", () => {
  const start = { ...withWood(game(), 20), age: 2 }, size = start.inventory.size;
  const on = act(start, { type: "embark" }, shore).state;
  assertEquals([on.sail!.aboard, on.inventory.size], ["pirogue", size + 2]);
  assertEquals(act(on, { type: "land" }, shore).state.inventory.size, size);
});

Deno.test("sailing: aboard and the boats owned are saved", () => {
  const on = act(withWood(game(), 25), { type: "embark" }, shore).state;
  assertEquals(parse(JSON.stringify(on)).state!.sail, on.sail);
});
