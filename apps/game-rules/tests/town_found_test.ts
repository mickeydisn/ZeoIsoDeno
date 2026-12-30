/** A second town can really be founded, with the real rules, on every land of the home world. */
import { assert, assertEquals } from "@std/assert";
import { areaSize, revealed } from "@iso-engine/game/land/fog.ts";
import { add } from "@iso-engine/game/goods/inventory.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { newGame, reduce } from "@iso-engine/game/state.ts";
import { SETTLERS, STAY } from "@iso-engine/game/towns/townLife.ts";
import type { GameState, WorldView } from "@iso-engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const { rules: real } = checkRules(JSON.parse(await readGameText()));
const rules = { ...real, settings: { ...real.settings, townTransport: true } };

/** A game of age 5 with the research, the goods of a town in the bag and `people` at the camp. */
function ready(seed: number, people: number): GameState {
  const s = newGame(rules, { seed, start: { x: 0, y: 0 } });
  s.age = 5;
  s.unlocks.push("seconde_ville");
  s.inventory.size = 40;
  for (const w of rules.townLevels![0].wants) s.inventory = add(s.inventory, rules.items, w.id, w.n).inv;
  s.citizens = Array.from({ length: people }, (_, i) => ({ id: 900 + i, name: `c${i}`, home: 0, job: null, depot: null, phase: "idle", x: 0, y: 0, carry: null, route: [], leg: 0 } as unknown as GameState["citizens"][number]));
  return s;
}

Deno.test("town: founded on every land, in a place the age has cleared of fog", () => {
  const gap = (rules.settings.townDistance ?? 2) * areaSize(rules);
  const lands = rules.biomes!.filter((b) => !b.home && !b.world);
  assert(lands.length >= 3);
  for (const seed of [1, 7, 42]) {
    for (const land of lands) {
      const s = ready(seed, SETTLERS + STAY);
      const spot = { x: gap + 8, y: 0 };
      assert(revealed(s, rules, spot.x, spot.y), `seed ${seed}: ${spot.x} is in the fog`);
      const r = reduce(s, { type: "foundTown", ...spot, biome: land.id, name: "Ville" }, rules);
      assertEquals(r.state.towns?.length, 1, `${land.id}: ${JSON.stringify(r.events)}`);
      assertEquals(r.state.citizens.length, STAY);
    }
  }
});

Deno.test("town: refused with a reason when the camp is too small or the spot is water", () => {
  const say = (s: GameState, view?: WorldView) => {
    const r = reduce(s, { type: "foundTown", x: 120, y: 0, biome: "coast", name: "Ville" }, rules, view);
    const e = r.events.find((e) => e.type === "refused");
    return e?.type === "refused" ? e.reason : "";
  };
  assertEquals(say(ready(1, SETTLERS + STAY - 1)), "few_settlers");
  assertEquals(say(ready(1, SETTLERS + STAY), { water: (tiles) => tiles }), "town_wet");
  for (const code of ["few_settlers", "town_wet"]) assert(rules.texts[code], code);
});
