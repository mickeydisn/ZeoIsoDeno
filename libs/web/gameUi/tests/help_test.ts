import { assertEquals } from "jsr:@std/assert@1";
import { HELP_KEY, HelpCard, nextHelp } from "../help/helpCards.ts";
import { blockages, layerSpots } from "../map/layers.ts";
import { camp, game, rules } from "../../../engine/game/tests/helpers.ts";

Deno.test("help cards: nothing at the start, each card once", () => {
  assertEquals(nextHelp(game(), rules, new Set()), undefined);
  const r = { ...rules, settings: { ...rules.settings, needsFrom: 1 } };
  assertEquals(nextHelp(game(), r, new Set())?.id, "needs");
  assertEquals(nextHelp(game(), r, new Set(["needs"])), undefined);
});

Deno.test("layers: a camp with a cut path shows what is stopped", () => {
  const { state } = camp({ path: false });
  assertEquals(blockages(state, rules).some((b) => b.stopped && !!b.why), true);
  assertEquals(layerSpots("production", state, rules).length > 0, true);
  assertEquals(layerSpots("none", state, rules), []);
});

Deno.test("help cards: only for what comes during play, not for what was already there", () => {
  const r = { ...rules, settings: { ...rules.settings, needsFrom: 2 } };
  // gravel comes at age 2 too: already read
  localStorage.setItem(HELP_KEY, "gravel");
  const old = new HelpCard(), young = new HelpCard();
  old.update({ ...game(), age: 7 }, r, 3);
  old.update({ ...game(), age: 7 }, r, 3);
  assertEquals(old.current?.id === "needs", false);
  young.update({ ...game(), age: 1 }, r, 3);
  young.update({ ...game(), age: 2 }, r, 3);
  assertEquals(young.current?.id, "needs");
});
