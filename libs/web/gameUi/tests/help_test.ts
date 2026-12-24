import { assertEquals } from "jsr:@std/assert@1";
import { nextHelp } from "../help/helpCards.ts";
import { buildRates } from "../build/rates.ts";
import { blockages, layerSpots } from "../map/layers.ts";
import { camp, game, rules } from "../../../engine/game/tests/helpers.ts";

Deno.test("help cards: nothing at the start, each card once", () => {
  assertEquals(nextHelp(game(), rules, new Set()), undefined);
  const r = { ...rules, settings: { ...rules.settings, needsFrom: 1 } };
  assertEquals(nextHelp(game(), r, new Set())?.id, "needs");
  assertEquals(nextHelp(game(), r, new Set(["needs"])), undefined);
});

Deno.test("rates: a workshop says what it makes and takes per minute", () => {
  const def = { ...rules.builds[0], extractor: undefined, workshop: { seconds: 30, in: [{ id: rules.items[0].id, n: 2 }], out: [{ id: rules.items[0].id, n: 1 }] } } as (typeof rules.builds)[number];
  assertEquals(buildRates(game(), rules, def).length, 2);
});

Deno.test("layers: a camp with a cut path shows what is stopped", () => {
  const { state } = camp({ path: false });
  assertEquals(blockages(state, rules).some((b) => b.stopped && !!b.why), true);
  assertEquals(layerSpots("production", state, rules).length > 0, true);
  assertEquals(layerSpots("none", state, rules), []);
});
