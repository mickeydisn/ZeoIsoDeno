import { assert, assertEquals } from "@std/assert";
import { flows } from "../goods/flows.ts";
import { say } from "../rules.ts";
import { act, camp, game, give, pass, rules } from "./helpers.ts";

Deno.test("flows: every item has its per-minute numbers, its stock and its blocker", () => {
  const f = flows(game(), rules);
  assertEquals(f.items.map((i) => i.item), ["wood", "stone", "fiber", "rope", "tablet"]); // a tool is not stock
  assertEquals(f.items[0], { item: "wood", name: "Bois", producedPerMin: 0, consumedPerMin: 0, stock: 0, blocker: null });
});

Deno.test("flows: what the player makes and uses shows in the last minute, then fades", () => {
  let s = give(game(), { fiber: 6 });
  s = act(s, { type: "craft", recipe: "rope", n: 2 }).state;
  s = pass(s, 5).state;
  const f = flows(s, rules);
  assertEquals(f.items.find((i) => i.item === "fiber")!.consumedPerMin, 6);
  assertEquals(f.items.find((i) => i.item === "rope")!.producedPerMin, 2);
  assertEquals(f.items.find((i) => i.item === "rope")!.stock, 2);
  const later = flows(pass(s, 70, 5).state, rules);
  assertEquals(later.items.find((i) => i.item === "rope")!.producedPerMin, 0);
  assertEquals(later.items.find((i) => i.item === "rope")!.stock, 2); // the stock stays, the flow fades
});

Deno.test("flows: a building under construction says how far it is; the reason is French text", () => {
  let s = give(game(), { stone: 3 });
  s = act(s, { type: "place", build: "slab", x: 1, y: 0, r: 0, cells: [{ x: 1, y: 0 }] }).state;
  s = act(s, { type: "work", id: s.placed[0].id, dt: 1.5 }).state;
  const b = flows(s, rules).buildings[0];
  assertEquals(b.status, "building");
  assertEquals(say(rules, b.why!.code, b.why!.vars), "En construction : 50 %.");
});

Deno.test("flows: the stock counts the bag and every pile, and a post says how many trees were around", () => {
  const c = camp();
  const f = flows(pass(c.state, 150).state, rules);
  const wood = f.items.find((i) => i.item === "wood")!;
  assert(wood.stock > 60); // the bag (96 - 15) plus what the pile received
  assertEquals(f.buildings.find((b) => b.id === c.post)!.supply, null); // the test camp had no world view
});
