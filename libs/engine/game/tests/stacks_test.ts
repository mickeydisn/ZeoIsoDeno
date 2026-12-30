/** The stacks of a storage: room, what carriers bring, what is refused, older saves, what is in excess. */
import { assert, assertEquals } from "@std/assert";
import { amountOf } from "../goods/piles.ts";
import { parse, serialize } from "../saves/save.ts";
import { roomFor, stacksTotal, stacksUsed, storeLines } from "../goods/stacks.ts";
import type { GameState } from "../types.ts";
import { FIBRE } from "./hameau.ts";
import { arbreRules, harness } from "./arbre.ts";

const R = arbreRules();
const { sim, pass, hamlet } = harness(R);
const conf = (s: GameState, id: number, set: Record<string, unknown>) => sim(s, { type: "configure", id, set } as never);
const at = (s: GameState, id: number) => s.placed.find((p) => p.id === id)!;
const camp = () => {
  const h = hamlet([["near", "woodpile", 16], ["far", "woodpile", 24], ["poste", "fibrepicker", 18, FIBRE]]);
  const def = R.builds.find((b) => b.id === "woodpile")!;
  return { ...h, total: stacksTotal(def, at(h.s, h.id.near)) };
};

Deno.test("stacks: room for the chosen items only, and more than there is is refused", () => {
  const h = camp();
  const s = conf(h.s, h.id.near, { stacks: { wood: 1 } }).state, p = at(s, h.id.near);
  assertEquals([roomFor(R, p, "wood"), roomFor(R, p, "fiber"), stacksUsed(p)], [60, 0, 1]);
  const no = conf(s, h.id.near, { stacks: { wood: h.total, stone: 1 } });
  assertEquals((no.events[0] as { reason?: string }).reason, "stacks_too_many");
  assertEquals(no.state, s);
});

Deno.test("stacks: a carrier brings no more than allotted, lowering destroys nothing", () => {
  const h = camp();
  at(h.s, h.id.poste).conf = {}; // no production limit: only the room of the reserves stops it
  let s = conf(h.s, h.id.near, { stacks: { fiber: 1 } }).state;
  s = pass(s, 1200, FIBRE);
  assertEquals(amountOf(at(s, h.id.near).store, "fiber"), 60);
  assert(amountOf(at(s, h.id.far).store, "fiber") > 0);
  s = conf(s, h.id.near, { stacks: { wood: 1 } }).state;
  assertEquals(storeLines(R, at(s, h.id.near)), [{ item: "wood", have: 0, max: 60 }, { item: "fiber", have: 60, max: 0 }]);
});

Deno.test("stacks: the filter of an older save becomes equal shares", () => {
  const h = camp();
  at(h.s, h.id.near).conf = { only: ["wood", "stone"] };
  const back = parse(serialize(h.s)).state!;
  const n = Math.max(1, Math.floor(h.total / 2));
  assertEquals(at(sim(back, { type: "tick", dt: 0.25 }).state, h.id.near).conf, { stacks: { wood: n, stone: n } });
});
