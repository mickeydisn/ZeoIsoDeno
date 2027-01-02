import { assertEquals } from "jsr:@std/assert@1";
import { cardStatus, nextUseful } from "../research/window/researchTree.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";

const u = (id: string, cost: number, needs: string[] = []) => ({ id, name: id, cost: [{ id: "wood", n: cost }], needs, seconds: 1, effects: {} });
const rules = { unlocks: [u("dear", 9), u("cheap", 1), u("after", 1, ["cheap"])], builds: [], items: [] } as unknown as Rules;
const state = (wood: number, unlocks: string[]) => ({ unlocks, inventory: { size: 1, slots: [{ id: "wood", n: wood }] } }) as unknown as GameState;

Deno.test("research: the first one shown is one the bag can pay", () => {
  assertEquals(nextUseful(state(2, []), rules, (c) => c)?.id, "cheap");
  assertEquals(nextUseful(state(2, ["cheap"]), rules, (c) => c)?.id, "after");
});

Deno.test("research: a later age is never shown first, the cheapest of the current age is", () => {
  const two = { ...rules, unlocks: [u("old", 1), { ...u("far", 1), age: 9 }, { ...u("dear2", 6), age: 2 }, { ...u("cheap2", 3), age: 2 }] } as unknown as Rules;
  const at = (age: number, unlocks: string[] = []) => ({ ...state(50, unlocks), age }) as GameState;
  assertEquals(nextUseful(at(2), two, (c) => c)?.id, "cheap2");
  assertEquals(nextUseful(at(1), two, (c) => c)?.id, "old");
  assertEquals(cardStatus(at(2), two, two.unlocks[1], (c) => c).canStart, false);
});
