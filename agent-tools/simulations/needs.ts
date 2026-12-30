/**
 * What each research, quest and monument takes, in pure sums on the graph of the rules (libs/engine/game/mayor/ideal.ts):
 * for every resource the pieces, the pieces a minute, the people at work and the stock to keep. No game is played.
 *
 *   deno run -A --no-lock agent-tools/simulations/needs.ts [--age=5] [--people=200] [--minutes=20] [--of=<id>] [--item=<id>] [--json]
 *   deno run -A --no-lock agent-tools/simulations/needs.ts --then=<id>,<id>,<id> [--people=200] [--speed=0.3]
 *
 * Without `--of` it prints one line for each goal; with it, every resource of that goal. `--then`: goals one after the
 * other, with the minute from which each resource must be made and what must lie in the reserves today.
 */
import { HABITS, loadHabits } from "../../libs/engine/game/mayor/know/habits.ts";
import { idealOf, sequenceOf, sources, wantsOfMonument, wantsOfQuest, wantsOfStudy } from "../../libs/engine/game/mayor/know/ideal.ts";
import { studyAge, tradeOf } from "../../libs/engine/game/mayor/place/gates.ts";
import { checkRules } from "../../libs/engine/game/rules.ts";
import type { Stack } from "../../libs/engine/game/types.ts";
import { readGameText } from "../../libs/server/rules/gameRules.ts";

/** People of a town in the middle of each age, as the games of the mayor show it. */
const TOWN = [0, 25, 40, 80, 140, 210, 310, 400];
const arg = (k: string) => Deno.args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const { rules } = checkRules(JSON.parse(await readGameText()));
loadHabits(rules);
if (!rules) throw new Error("the rules do not read");
const only = Number(arg("age") ?? 0), of = arg("of"), item = arg("item"), r1 = (n: number) => Math.round(n * 10) / 10;

interface Goal { id: string; sort: string; name: string; age: number; wants: Stack[]; without?: string }
const goals: Goal[] = [
  ...rules.unlocks.filter((u) => !u.auto && u.cost.length).map((u) => ({ id: u.id, sort: "research", name: u.name, age: studyAge(rules, u), wants: wantsOfStudy(rules, u.id), without: u.id })),
  ...rules.builds.filter((b) => b.ageUp).map((b) => ({ id: b.id, sort: "monument", name: b.name, age: b.ageUp! - 1, wants: wantsOfMonument(b) })),
];
// the quests follow the ages of the monuments they pass
let age = 1;
const next = new Map(rules.objectives.map((o) => [o.id, o])), led = new Set(rules.objectives.map((o) => o.next));
for (let o = rules.objectives.find((x) => x.line === "minute" && !x.planet && !led.has(x.id)); o; o = next.get(o.next ?? "")) {
  if (o.when.type === "age") age = Math.max(age, (o.when as { n?: number; age?: number }).age ?? (o.when as { n?: number }).n ?? age);
  const wants = o.when.type === "unlocked" ? [] : wantsOfQuest(rules, o);
  if (o.when.type === "built" || o.when.type === "grown") age = Math.max(age, rules.builds.find((b) => b.id === (o!.when as { build: string }).build)?.age ?? age);
  if (wants.length) goals.push({ id: o.id, sort: "quest", name: o.text, age, wants });
}
// an age as a whole: all its researches and quests, and its monument
for (let a = 1; a <= 7; a++) goals.push({ id: `age${a}`, sort: "all", name: "tout l'âge", age: a, wants: goals.filter((g) => g.age === a && g.sort !== "all" && !g.id.startsWith("piece_")).flatMap((g) => g.wants) });
const then = arg("then")?.split(",").map((id) => goals.find((g) => g.id === id) ?? (() => {
  throw new Error(`no goal ${id}`);
})());
if (then) {
  const most = Math.max(...then.map((g) => g.age)), people = Number(arg("people") ?? TOWN[Math.min(7, most)]);
  const { ends, items } = sequenceOf(then.flatMap((g, step) => g.wants.map((c) => ({ ...c, step }))), { people, speed: Number(arg("speed") ?? 0.3), load: 40, source: sources(rules, most) });
  then.forEach((g, i) => console.log(`${g.id} (${g.name}): ready at minute ${r1(ends[i])}`));
  for (const x of [...items.values()].sort((a, b) => b.lead - a.lead)) console.log(`  ${x.item.padEnd(16)} ${String(Math.ceil(x.need)).padStart(5)} pieces ${String(r1(x.perMin)).padStart(6)}/min ${String(r1(x.people)).padStart(6)} people  ${String(r1(x.lead)).padStart(5)} min to make, first wanted at ${String(r1(x.dues[0]?.at ?? 0)).padStart(6)}, in reserve now ${Math.ceil(x.keep)}`);
  Deno.exit();
}
const list = goals.filter((g) => (!only || g.age === only) && (!of || g.id === of)).map((g) => {
  const people = Number(arg("people") ?? TOWN[Math.min(7, g.age)]);
  return { ...g, people, ideal: idealOf(g.wants, { people, minutes: arg("minutes") ? Number(arg("minutes")) : undefined, source: sources(rules, g.age, g.without) }) };
}).filter((g) => !item || g.ideal.shares.has(item)).sort((a, b) => a.age - b.age);

if (Deno.args.includes("--json")) {
  console.log(JSON.stringify(list.map(({ ideal, wants: _, ...g }) => ({ ...g, minutes: r1(ideal.minutes), work: r1(ideal.work), needs: [...ideal.shares.values()].map((x) => ({ item: x.item, need: r1(x.need), perMin: r1(x.perMin), people: r1(x.people), stock: Math.ceil(x.stock), by: x.source.def ? tradeOf(x.source.def) : x.source.hand ? "hand" : "ground" })) }))));
} else for (const g of list) {
  const all = [...g.ideal.shares.values()].sort((a, b) => b.people - a.people);
  console.log(`age ${g.age} ${g.sort} ${g.id} (${g.name}): ${r1(g.ideal.minutes)} min with ${g.people} people, ${Math.round(100 * HABITS.know.makers)} % of them making things${of ? "" : " | " + (item ? all.filter((x) => x.item === item) : all.slice(0, 5)).map((x) => `${x.item} ${r1(x.perMin)}/min`).join(", ")}`);
  if (of) for (const x of all) console.log(`  ${x.item.padEnd(16)} ${String(Math.ceil(x.need)).padStart(6)} pieces ${String(r1(x.perMin)).padStart(7)}/min ${String(r1(x.people)).padStart(6)} people  stock ${String(Math.ceil(x.stock)).padStart(4)}  ${x.source.def ? tradeOf(x.source.def) : x.source.hand ? "by hand" : "on the ground"}`);
}
