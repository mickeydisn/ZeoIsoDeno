/** The game says how to get bread: the field without a seed, the oven without a wheat gatherer (real rules). */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { breadStep } from "../../../libs/engine/game/city.ts";
import { flows } from "../../../libs/engine/game/flows.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import type { GameState, Placed } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));
// les bâtiments seuls d'avant les quartiers : toujours là dans les parties d'alors
for (const b of rules.builds) delete b.hidden;
const put = (id: number, build: string, store: Placed["store"] = []): Placed => ({ id, build, x: id * 4, y: 0, r: 0, cells: [{ x: id * 4, y: 0 }], progress: 1, built: true, store, input: [], worker: null, supply: null });

function camp(...placed: Placed[]): GameState {
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  s.unlocks = ["semailles", "cueillette_ble", "pain"];
  s.placed = placed;
  return s;
}

Deno.test("bread: the window says the next thing to do", () => {
  const say = (...placed: Placed[]) => breadStep(camp(...placed), rules);
  assert(say()?.includes("four à pain"));
  assert(say(put(1, "bakery"))?.includes("champ de blé"));
  assert(say(put(1, "bakery"), put(2, "field"))?.includes("réserve"));
  assertEquals(say(put(1, "bakery"), put(2, "grainpicker")), null);
});

Deno.test("bread: a field with no wheat in a reserve says so", () => {
  const why = (s: GameState) => flows(s, rules).buildings.find((b) => b.id === 1)?.why?.code;
  assertEquals(why(camp(put(1, "field"), put(2, "woodpile"))), "no_seed");
  assertEquals(why(camp(put(1, "field"), put(2, "woodpile", [{ id: "grain", n: 4 }]))), undefined);
});

Deno.test("bread: an oven with no wheat gatherer anywhere names it", () => {
  const s = camp(put(1, "bakery"), put(2, "woodpile", [{ id: "wood", n: 9 }]));
  s.citizens = [{ id: 1, name: "a", home: 1, job: 1, depot: null, phase: "work", x: 4, y: 0, carry: null, route: [], leg: 0 } as unknown as GameState["citizens"][number]];
  const why = flows(s, rules).buildings.find((b) => b.id === 1)?.why;
  assertEquals(why?.code, "no_picker");
  assertEquals(why?.vars?.build, "Cueilleur de blé");
});
