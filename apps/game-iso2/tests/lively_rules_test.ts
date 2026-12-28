/** The life of the town in the rules of this game, on the kept games of the robot; the shared rules are not touched. */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { parse } from "../../../libs/engine/game/save.ts";
import { reduce } from "../../../libs/engine/game/state.ts";
import { feteAsked, feteMinutes } from "../../../libs/engine/game/street.ts";
import type { Action, GameState, Placed } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { isoRules } from "../web/js/play/isoRules.ts";

const base = checkRules(JSON.parse(await readGameText())).rules, rules = isoRules(base);
async function kept(age: number): Promise<GameState> {
  const text = await new Response((await fetch(new URL(`../../game-rules/tests/checkpoints/age${age}.json.gz`, import.meta.url))).body!.pipeThrough(new DecompressionStream("gzip"))).text();
  return parse(JSON.parse(text).save ?? text).state!;
}
const free = (s: GameState) => s.citizens.filter((z) => z.job === null).length / s.citizens.length;

Deno.test("lively: the town of age 6 with its buildings on gives work to most of its people; the shared rules leave them idle", async () => {
  const after = (r: typeof rules, s: GameState) => {
    for (const p of s.placed) if (p.conf) delete p.conf; // as a player who never opened a window
    // newcomers without a trade: more than the places the shared rules fill
    const z = s.citizens.find((z) => z.job === null)!;
    for (let i = 0; i < 60; i++) s.citizens.push({ ...structuredClone(z), id: s.nextId++ });
    for (let i = 0; i < 200; i++) s = reduce(s, { type: "tick", dt: 0.5 } as Action, r).state;
    return free(s);
  };
  const quiet = after(base, await kept(6)), busy = after(rules, await kept(6));

  assert(busy < quiet, `${busy} is no better than ${quiet}`);
  assert(busy < 0.12, `with it ${busy}`);
});

Deno.test("lively: the feast of the viaduct is 2 points, and its minutes are said", async () => {
  assertEquals([base.settings.lively, base.builds.find((b) => b.fete)!.fete], [undefined, 42]);
  const s = await kept(7), def = rules.builds.find((b) => b.fete)!;
  s.placed = [{ id: 9999, build: def.id, stage: def.stages!.length, progress: 0.99, built: false, store: [], input: [], cells: [], x: 0, y: 0, r: 0 } as unknown as Placed];
  if (s.city) delete s.city.fete; // the robot held its feast already
  assertEquals(feteAsked(s, rules)!.need, 2);
  assertEquals(feteMinutes(s, rules), 4);
});
