/** The player's hands at a workshop (handHelp.ts), and nothing of it in a game that does not ask for it. */
import { assert, assertEquals } from "@std/assert";
import { HAND_HELP, withHandHelp } from "../work/handHelp.ts";
import type { GameState } from "../types.ts";
import { arbreRules, harness } from "./arbre.ts";

const R = arbreRules(() => {}), plain = harness(R), hands = harness(withHandHelp(R));

/** The planks of a carpenter with 60 logs beside it, after `seconds`; `held`: the button is on it. */
function planks(h: typeof plain, held: boolean, alone = false): { n: number; refused: string[] } {
  const camp = h.hamlet([["pile", "woodpile", 14], ["shop", "carpenter", 6]]), refused: string[] = [];
  let s: GameState = structuredClone(camp.s);
  const shop = () => s.placed.find((p) => p.id === camp.id.shop)!;
  s.player = { x: shop().x, y: shop().y };
  s = h.pass(s, 30);
  const before = s.stats.produced.plank ?? 0;
  for (let i = 0; i < 80; i++) {
    s = structuredClone(s);
    if (alone) s.citizens = []; // newcomers too
    shop().input = [{ id: "wood", n: 20 }], shop().store = [];
    if (held) for (const e of h.sim(s, { type: "work", id: camp.id.shop, dt: 0 } as never).events) if (e.type === "refused") refused.push(e.reason);
    if (held) s = h.sim(s, { type: "work", id: camp.id.shop, dt: 0 } as never).state;
    s = h.pass(s, 0.5);
  }
  return { n: (s.stats.produced.plank ?? 0) - before, refused };
}

Deno.test("the button held on a workshop doubles it; let go, it goes on as before", () => {
  const usual = planks(hands, false).n, helped = planks(hands, true).n;
  assert(usual > 0, "the carpenter works");
  assert(Math.abs(helped - usual * HAND_HELP.times) <= 2, `${helped} for ${usual}`);
});

Deno.test("a workshop nobody works at runs with the hands alone", () => {
  assertEquals(planks(hands, false, true).n, 0);
  assert(planks(hands, true, true).n > 0);
});

Deno.test("another game refuses it, and nothing moves", () => {
  const usual = planks(plain, false), tried = planks(plain, true);
  assertEquals(tried.n, usual.n);
  assertEquals(new Set(tried.refused), new Set(["already_built"]));
});
