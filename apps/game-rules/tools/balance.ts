/**
 * Raw cost and estimated length of each age, from the real rules (libs/engine/game/work/chain.ts).
 *
 *   deno run -A --no-lock apps/game-rules/tools/balance.ts
 *
 * What an age asks: its monument (the launch pad and its load at age 7), its researches, and two
 * of each of its producing buildings (one for the others). The estimate is a simple one: 60 % of the
 * village produces, the rest carries and builds; then the monument is put up.
 */
import { rawCost } from "../../../libs/engine/game/work/chain.ts";
import { launchNeeds } from "../../../libs/engine/game/goals/ending.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import type { BuildDef, Rules, Stack } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

/** A reasonable village for each age. */
export const VILLAGE: Record<number, number> = { 4: 20, 5: 45, 6: 80, 7: 100 };
/** The share of the village that makes things. */
export const PRODUCING = 0.6;

/** Citizen minutes to make one piece: its own work and the work of what goes in. */
function work(rules: Rules, item: string, depth = 0): number {
  const post = rules.builds.find((b) => b.extractor?.item === item);
  if (post) return 1 / post.extractor!.perMin;
  const shop = rules.builds.find((b) => b.workshop?.out.some((o) => o.id === item));
  const recipe = rules.recipes.find((r) => r.out.id === item);
  const maker = shop?.workshop
    ? { in: shop.workshop.in, n: shop.workshop.out.find((o) => o.id === item)!.n, seconds: shop.workshop.seconds }
    : recipe && { in: recipe.in, n: recipe.out.n, seconds: recipe.seconds };
  if (!maker || depth > 8) return 1 / 10; // taken by hand or grown
  const inputs = maker.in.reduce((t, s) => t + s.n * work(rules, s.id, depth + 1), 0);
  return (maker.seconds / 60 + inputs) / maker.n;
}

/** Everything the age asks to be made. */
function bill(rules: Rules, age: number): Stack[] {
  const own = rules.builds.filter((b) => b.age === age && b.id !== "capsule");
  const times = (b: BuildDef) => (b.workshop || b.extractor) ? 2 : 1;
  const all = [
    ...own.flatMap((b) => b.cost.map((s) => ({ id: s.id, n: s.n * times(b) }))),
    // a big piece of a quarter is a choice, not work the age asks for
    ...rules.unlocks.filter((u) => (u.age ?? 1) === age && !u.id.startsWith("piece_")).flatMap((u) => u.cost),
    ...(own.some((b) => b.role === "launchpad") ? launchNeeds(rules) : []),
  ];
  const sum = new Map<string, number>();
  for (const s of all) sum.set(s.id, (sum.get(s.id) ?? 0) + s.n);
  return [...sum].map(([id, n]) => ({ id, n }));
}

export function balance(rules: Rules) {
  return Object.entries(VILLAGE).map(([a, people]) => {
    const age = Number(a), asked = bill(rules, age);
    const raw = rawCost(rules, asked).reduce((t, s) => t + s.n, 0);
    const workMin = asked.reduce((t, s) => t + s.n * work(rules, s.id), 0);
    const monument = rules.builds.find((b) => b.age === age && (b.ageUp || b.role === "launchpad"));
    const buildMin = (monument?.seconds ?? 0) / 60;
    return { age, people, raw, citizenMin: Math.round(workMin), stageMin: buildMin, minutes: Math.round(workMin / (people * PRODUCING) + buildMin) };
  });
}

if (import.meta.main) {
  const { rules } = checkRules(JSON.parse(await readGameText()));
  console.table(balance(rules));
  const pad = rules.builds.find((b) => b.role === "launchpad")!;
  console.log("Launch pad stages (minutes of work of the village, age 7):");
  for (const st of pad.stages ?? []) {
    const min = st.cost.reduce((t, s) => t + s.n * work(rules, s.id), 0) / (VILLAGE[7] * PRODUCING);
    console.log(`  ${st.name}: ${min.toFixed(1)}`);
  }
}
