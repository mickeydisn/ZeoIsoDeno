import { assert, assertEquals } from "@std/assert";
import { joinPart, partsOf } from "../../../iso-game/page/mayorPlans.ts";
import { playRules } from "../../../libs/server/play/playRules.ts";
import { generate } from "../../../libs/server/play/generate.ts";
import { realWorld } from "../../../libs/server/play/world.ts";
import { Thinker } from "../../../libs/engine/game/mayor/think.ts";
import { newGame, reduce } from "../../../libs/engine/game/state.ts";
import type { GameState } from "../../../libs/engine/game/types.ts";

Deno.test("the thread of the mayor: what he rehearses is done in the game with no refusal", async () => {
  const rules = await playRules(), world = realWorld(rules), pos = { x: 0, y: 0 };
  const run = (s: GameState, a: Parameters<typeof reduce>[1]) => {
    const r = reduce(s, a, rules, world.view);
    for (const e of r.events) assert(e.type !== "refused", `${a.type}: ${e.type === "refused" && e.reason}`);
    return r.state;
  };
  let s = newGame(rules, { seed: 3, start: pos, world: "robot", wreck: true });
  s = run(s, { type: "mayor", config: "builder", mode: "auto" });
  const thinker = new Thinker(rules, "builder", () => world, () => world.view, generate);
  let done = 0;
  for (let round = 0; round < 3; round++) {
    // sent in parts, as the page does
    const sent: Record<string, unknown> = {};
    for (const part of partsOf(s)) joinPart(sent, structuredClone(part));
    // the history is not sent: he does not read it
    const { history: _, ...read } = structuredClone(s);
    assertEquals(sent, read as unknown as Record<string, unknown>);
    const { steps, span } = thinker.think(sent as unknown as GameState, s.player ?? pos, round === 0);
    let time = 0;
    const until = (t: number) => {
      for (let dt; (dt = Math.min(1, t - time)) > 1e-9; time += dt) s = run(s, { type: "tick", dt });
    };
    for (const { after, action } of steps) until(after), s = run(s, action);
    until(span);
    done += steps.length;
  }
  assert(done > 5);
});
