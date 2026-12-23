import { assertEquals } from "jsr:@std/assert@1";
import { nextUseful } from "../researchTree.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";

const u = (id: string, cost: number, needs: string[] = []) => ({ id, name: id, cost: [{ id: "wood", n: cost }], needs, seconds: 1, effects: {} });
const rules = { unlocks: [u("dear", 9), u("cheap", 1), u("after", 1, ["cheap"])], builds: [], items: [] } as unknown as Rules;
const state = (wood: number, unlocks: string[]) => ({ unlocks, inventory: { size: 1, slots: [{ id: "wood", n: wood }] } }) as unknown as GameState;

Deno.test("research: the first one shown is one the bag can pay", () => {
  assertEquals(nextUseful(state(2, []), rules, (c) => c)?.id, "cheap");
  assertEquals(nextUseful(state(2, ["cheap"]), rules, (c) => c)?.id, "after");
});
