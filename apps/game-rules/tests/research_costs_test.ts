/**
 * Over the real rules: every research can be paid with what comes before it (its parents, and the age it
 * belongs to). A missing `needs` shows here.
 *
 *   deno test -A apps/game-rules/tests/research_costs_test.ts
 */
import { assertEquals } from "@std/assert";
import { ageOf, ancestorsOf } from "@iso-engine/game/research/research.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { buildModel, key } from "@iso-engine/game/rulesAnalysis/reach.ts";
import type { Rules, UnlockDef } from "@iso-engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const { rules: R } = checkRules(JSON.parse(await readGameText()));

/** The researches an age was reached with: those of the buildings that raise it, and what comes before them. */
function reachedWith(rules: Rules, age: number): Set<string> {
  const out = new Set<string>();
  for (const b of rules.builds.filter((b) => b.ageUp !== undefined && b.ageUp <= age)) {
    for (const u of rules.unlocks.filter((u) => u.effects.builds?.includes(b.id))) [u.id, ...ancestorsOf(rules, u)].forEach((id) => out.add(id));
  }
  return out;
}

/**
 * The researches of the composed buildings of the ages so far: a workshop is had only inside one of them, so they
 * come before what its goods pay for, with no `needs` to say it. So do the workshops of the ages before.
 */
function quarters(rules: Rules, age: number, but: string): string[] {
  return rules.unlocks.filter((u) => u.id !== but && ageOf(rules, u) <= age && u.effects.builds?.some((id) => rules.builds.find((b) => b.id === id)?.grows))
    .flatMap((u) => [u.id, ...ancestorsOf(rules, u)])
    // and the blocks of the ages before: the monuments were paid with their goods
    .concat(rules.builds.filter((b) => b.age <= age).flatMap((b) => b.grows?.kinds ?? []).flatMap((k) => {
      const u = k.gives?.work && k.unlock ? rules.unlocks.find((x) => x.id === k.unlock) : undefined;
      return u && (u.id.startsWith("piece_") || ageOf(rules, u) < age) ? [u.id, ...ancestorsOf(rules, u)] : [];
    }))
    .filter((id) => id !== but);
}

function lacking(u: UnlockDef): string[] {
  const age = ageOf(R, u), known = new Set([...reachedWith(R, age), ...ancestorsOf(R, u), ...quarters(R, age, u.id)]);
  const model = buildModel({ ...R, age }, {}, known);
  return u.cost.filter((c) => !model.reach.has(model.ask(c.id, c.n))).map((c) => c.id);
}

Deno.test("research: every cost can be had with what comes before it", () => {
  const bad = R.unlocks.filter((u) => !u.auto).flatMap((u) => lacking(u).map((id) => `${u.id} (age ${ageOf(R, u)}): ${id}`));
  assertEquals(bad, []);
});

Deno.test("research: a research with no age of its own is not left at an earlier age than its file", () => {
  assertEquals(ageOf(R, R.unlocks.find((u) => u.id === "brouette")!), 2);
  assertEquals(buildModel(R).reach.has(key("unlock", "brouette")), true);
});
