/** The button "Prendre un habitant" played by the engine, on the game kept at age 3. */
import { assert } from "jsr:@std/assert@1";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { parse } from "../../../libs/engine/game/save.ts";
import { reduce } from "../../../libs/engine/game/state.ts";
import type { Action, GameState } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));

Deno.test("lend: the worker taken from a building goes to the workshop that had nobody", async () => {
  const bytes = await new Response((await fetch(new URL("./checkpoints/age3.json.gz", import.meta.url))).body!.pipeThrough(new DecompressionStream("gzip"))).text();
  let s: GameState = parse(JSON.parse(bytes).save ?? bytes).state!;
  const staffed = (id: number) => s.citizens.some((z) => z.job === id);
  const at = (build: string) => s.placed.find((p) => p.built && p.build === build && staffed(p.id))!;
  const to = at("carpenter"), from = at("study1") ?? at("study2");
  assert(to && from);
  // nobody at the first workshop, and nobody free anywhere
  s.citizens = s.citizens.filter((z) => z.job !== null && z.job !== to.id);
  to.worker = null;
  s = reduce(s, { type: "configure", id: from.id, set: { crew: 0 } } as Action, rules!).state;
  for (let i = 0; i < 240 && !staffed(to.id); i++) s = reduce(s, { type: "tick", dt: 0.5 } as Action, rules!).state;
  assert(staffed(to.id), `${to.build} still has nobody; ${s.citizens.filter((z) => z.job === null).map((z) => z.why?.code)}`);
});
