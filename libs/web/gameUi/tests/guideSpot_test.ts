import { assert } from "jsr:@std/assert@1";
import { hidden } from "../play/guideSpot.ts";
import type { GameState } from "@iso-engine/game/types.ts";

Deno.test("arrow: a tree right beside a building is passed over", () => {
  const s = { placed: [{ cells: [{ x: 10, y: 10 }] }] } as unknown as GameState;
  assert(hidden(s, 11, 8));
  assert(!hidden(s, 14, 10));
});
