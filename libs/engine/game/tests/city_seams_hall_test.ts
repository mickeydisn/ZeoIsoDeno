import { assert } from "@std/assert";
import { groundOf, offSeams, type PlanAsk, REACH } from "../cityMayor/plan/ground.ts";
import { TUNE, useTune } from "../cityMayor/tune.ts";
import { placeOf } from "../streets/network.ts";
import { playRules } from "../../../server/play/playRules.ts";
import { loadHabits } from "../mayor/know/habits.ts";

Deno.test("city plan: seams all round the hall still leave the streets their start", async () => {
  loadHabits(await playRules());
  useTune(TUNE);
  const hall = [{ x: 0, y: 0 }], side = 2 * REACH + 1, kinds = new Uint8Array(side * side).fill(1);
  const land = { x0: -REACH, y0: -REACH, levels: new Int16Array(side * side), kinds };
  kinds[REACH * side + REACH + 3] = 3; // one seam, three tiles from the hall
  const { free } = groundOf(offSeams({ hall, land } as unknown as PlanAsk).land);
  assert(placeOf(hall).some((t) => free(t.x, t.y)));
});
