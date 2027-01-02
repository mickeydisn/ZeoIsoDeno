/**
 * The mayor beside a player: his own body and bag, his advice that changes nothing, his task told as done.
 *
 *   deno test -A --no-check libs/engine/game/tests/mayor_self_test.ts
 */
import { assert, assertEquals } from "@std/assert";
import { generate } from "../../../server/play/generate.ts";
import { playRules } from "../../../server/play/playRules.ts";
import { realWorld } from "../../../server/play/world.ts";
import { taskWords } from "../cityMayor/advice.ts";
import { KINDS } from "../cityMayor/task.ts";
import { count } from "../goods/inventory.ts";
import { Thinker } from "../mayor/think.ts";
import { parse, serialize } from "../saves/save.ts";
import { newGame, reduce } from "../state.ts";
import type { Action, GameState } from "../types.ts";

const rules = await playRules(), world = realWorld(rules);
const run = (s: GameState, a: Action): GameState => {
  const r = reduce(s, a, rules, world.view);
  for (const e of r.events) assert(e.type !== "refused", `${a.type}: ${e.type === "refused" && e.reason}`);
  return r.state;
};
const start = (mode: "advice" | "auto") => run(newGame(rules, { seed: 3, start: { x: 0, y: 0 }, world: "robot", wreck: true }), { type: "mayor", config: "builder", mode });
const bagged = (s: GameState, n: number) => ({ ...s.mayor!.self!.bag, slots: [{ id: "wood", n }] });
const thinker = () => new Thinker(rules, "builder", () => world, () => world.view, generate);

Deno.test("his gestures fill his own bag, and leave the player where he is", () => {
  let s = start("auto");
  const bag = structuredClone(s.inventory), me = { ...s.player! }, mind = thinker();
  for (let round = 0; round < 6; round++) {
    const { steps, span } = mind.think(structuredClone(s), round === 0);
    let time = 0;
    const until = (t: number) => {
      for (let dt; (dt = Math.min(1, t - time)) > 1e-9; time += dt) s = run(s, { type: "tick", dt });
    };
    for (const { after, action } of steps) until(after), s = run(s, { ...action, who: "mayor" });
    until(span);
  }
  assertEquals([s.inventory, s.player], [bag, me]);
  assert(s.mayor!.self!.bag.slots.length > 0 || s.placed.length > 1);
});

Deno.test("saved and read again he has his bag, his place and his task; what he holds is not lost when he stops", () => {
  let s = start("advice");
  s.mayor!.self!.bag = bagged(s, 5);
  s = run(run(s, { type: "move", x: 7, y: 8, who: "mayor" }), { type: "mayor", task: { do: "build", what: "hut", at: { x: 3, y: 3 }, n: 1, reason: { topic: "beds" } } });
  const back = parse(serialize(s)).state!;
  assertEquals([back.mayor!.self, back.mayor!.task], [s.mayor!.self, s.mayor!.task]);
  // no reserve yet: it stays in his bag, and is there when he is called again
  s = run(run(back, { type: "mayor", mode: "off" }), { type: "mayor", mode: "auto" });
  assertEquals(count(s.mayor!.self!.bag, "wood"), 5);
});

Deno.test("an advice is told and changes nothing; done by the player, it is told as done", () => {
  let s = start("advice");
  const { steps, advice } = thinker().think(structuredClone(s), true);
  assert(advice && KINDS.includes(advice.do));
  assertEquals(steps.filter((x) => x.action.type !== "atlas"), []);
  s = run(s, { type: "mayor", task: { do: "gather", item: "wood", n: 2 } });
  s = structuredClone(s), s.stats.produced.wood = 2;
  for (let i = 0; i < 5; i++) s = run(s, { type: "tick", dt: 0.25 });
  assertEquals([s.mayor!.task, s.mayor!.told?.map((t) => t.do)], [undefined, ["gather"]]);
});

Deno.test("every task has its words", () => {
  const s = start("advice");
  for (const kind of KINDS) {
    const { text, why } = taskWords(s, rules, { do: kind, what: rules.builds[0].id, item: "wood", n: 2, was: 0 });
    assert(!/mayor_|[{}]/.test(text + why), `${kind}: ${text} ${why}`);
  }
});
