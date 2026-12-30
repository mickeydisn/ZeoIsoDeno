import { assertEquals } from "jsr:@std/assert@1";
import { autoText } from "../messages/autoText.ts";
import { cardStatus } from "../research/window/researchTree.ts";
import { game, rules } from "../../../engine/game/tests/helpers.ts";

Deno.test("auto research: says what it waits for and can never be started by hand", () => {
  const u = { ...rules.unlocks[0], needs: undefined, auto: { type: "population" as const, n: 20 } };
  const r = { ...rules, unlocks: [u] };
  const s = game();
  assertEquals(autoText(u, s, r), `Vient toute seule à 20 habitants (${s.citizens.length} / 20).`);
  const card = cardStatus(s, r, u, (code) => code);
  assertEquals([card.kind, card.canStart], ["blocked", false]);
});
