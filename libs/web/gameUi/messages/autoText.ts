/** A research that comes by itself (`auto`): what it waits for, in words. Pure. */
import { ofThing } from "@iso-engine/game/french.ts";
import { nameOf, wordOf } from "@iso-engine/game/rules/lookup.ts";
import { progressOf } from "@iso-engine/game/goals/objectives.ts";
import type { GameState, Rules, UnlockDef } from "@iso-engine/game/types.ts";

export function autoText(u: UnlockDef, s: GameState, rules: Rules): string {
  const c = u.auto!;
  const { have, need } = progressOf(c, s, rules);
  const count = ` (${Math.min(Math.floor(have), need)} / ${need})`;
  const build = (id: string) => rules.builds.find((b) => b.id === id)?.name ?? id;
  const what = c.type === "produced" ? `${c.n} ${wordOf(rules, c.item)} produits`
    : c.type === "crafted" ? `${c.n} fabrications ${ofThing(nameOf(rules, rules.recipes.find((r) => r.id === c.recipe)?.out.id ?? c.recipe))}`
    : c.type === "built" ? `${c.n} ${build(c.build)} construits`
    : c.type === "grown" ? `${c.n} parties ajoutées à ${build(c.build)}`
    : c.type === "population" ? `${c.n} habitants`
    : c.type === "lit" ? `${c.n} quartiers alimentés en courant`
    : c.type === "employed" ? `${c.n} habitants au travail`
    : c.type === "rate" ? `${c.perMin} ${wordOf(rules, c.item)} par minute`
    : c.type === "age" ? `l'âge ${c.n}`
    : "";
  return what ? `Vient toute seule à ${what}${count}.` : "Vient toute seule, avec le temps.";
}
