/**
 * Does the small model of an age (model.ts) find the minutes the played games took? Reads the saves `age<N>.json` of
 * played rounds, fits the five numbers of the town on all maps but one, and predicts that one.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/planner/fit.ts <round>... [--show=<town>/<age>]
 * Prints, by age: played, predicted, error; and the error of the plain guess (mean of the age on the other maps).
 */
import { loadHabits } from "../../../libs/engine/game/mayor/know/habits.ts";
import { playRules } from "../../../libs/server/play/playRules.ts";
import { exists, flag, mdTable, mean, positional, readState, townFolders } from "../common.ts";
import { type Pace, plain, play, type Problem, problemOf } from "./model.ts";

const rules = await playRules(), r = (n: number) => Math.round(n);
loadHabits(rules);
export interface Case { name: string; map: string; age: number; real: number; pb: Problem; folder: string; at: number }
const cases: Case[] = [];
for (const round of positional()) for (const town of townFolders(round)) for (let age = 2; age <= 6; age++) {
  const from = `${round}/${town}/age${age}.json`, to = `${round}/${town}/age${age + 1}.json`;
  if (!exists(from) || !exists(to)) continue;
  const a = readState(from)!, b = readState(to)!;
  cases.push({ name: `${round.split("/").filter(Boolean).at(-1)}/${town}`, map: town.split("-")[0], age, real: (b.time - a.time) / 60, pb: problemOf(rules, a), folder: `${round}/${town}`, at: a.time / 60 });
}
const show = flag("show");
if (show) {
  const c = cases.find((x) => `${x.name}/${x.age}`.endsWith(show))!;
  const out = play(c.pb, { yield: 0.3, makers: 0.6, hands: 1, wait: 5, grows: 0.5 }, plain(c.pb));
  console.log(`${c.name} age ${c.age}: played ${r(c.real)}, model ${r(out.minutes)}; ${c.pb.works.length} works, ${c.pb.shops.size} things`);
  // when the town really did each work, in minutes from the start of the age
  const read = (f: string) => Deno.readTextFileSync(`${c.folder}/${f}.jsonl`).split("\n").filter((l) => l).map((l) => JSON.parse(l)), did = new Map<string, number>(), asked = new Map<string, number>(), nth = new Map<string, number>();
  const first = (m: Map<string, number>, id: string, t: number) => t >= c.at - 1 && !m.has(id) && m.set(id, t - c.at);
  for (const e of read("etapes")) if (e.sort === "recherche") first(did, `study ${e.id}`, e.t);
  else if (e.sort === "oeuvre") nth.set(e.id, (nth.get(e.id) ?? 0) + 1), first(did, `stage ${e.id} ${nth.get(e.id)}`, e.t);
  for (const e of read("commandes")) {
    const k = rules.builds.find((b) => b.id === e.build)?.grows?.kinds.find((x) => x.id === e.kind), trade = k?.gives?.work?.build ?? `${e.build}.${e.kind}`;
    if (e.quoi === "bati") first(did, `shop ${trade}`, e.t);
    if (e.quoi === "commande") first(asked, `shop ${trade}`, e.t);
  }
  const n = (x: number | undefined) => (x === undefined ? "-" : x.toFixed(0)).padStart(5);
  console.log("model: from, to | played: asked, done");
  for (const x of out.log) console.log(`${n(x.from)}${n(x.to)} |${n(asked.get(x.id))}${n(did.get(x.id))}  ${x.id}`);
  for (const x of out.lacks) console.log(`  lacks ${x.id}: ${x.want.toFixed(1)} wanted, ${x.has.toFixed(1)} held, ${x.seats} seats; takes ${c.pb.shops.get(x.id)?.source.takes.map((y) => y.id).join()}`);
  const seen = new Set(out.log.map((x) => x.id));
  for (const w of c.pb.works) if (!seen.has(w.id)) console.log("  never:", w.id, "after", w.after.filter((a) => !seen.has(a)).join(), "|", w.cost.map((x) => `${x.n} ${x.id}`).join(", "));
  Deno.exit();
}
const GRID: Pace[] = [0.1, 0.15, 0.2, 0.3, 0.45].flatMap((y) => [0.35, 0.6].flatMap((makers) => [1, 2, 3].flatMap((hands) => [2, 6, 10].map((wait) => ({ yield: y, makers, hands, wait, grows: 0.5 })))));
const t0 = performance.now();
const guess = cases.map((c) => GRID.map((g) => play(c.pb, g, plain(c.pb)).minutes));
const took = performance.now() - t0, maps = [...new Set(cases.map((c) => c.map))], rows: (string | number)[][] = [], errs: number[] = [], flat: number[] = [];
for (const map of maps) {
  const score = GRID.map((_, j) => mean(cases.flatMap((c, i) => c.map === map ? [] : [Math.abs(guess[i][j] - c.real) / c.real]))), j = score.indexOf(Math.min(...score));
  console.log(`${map}: fitted on the others ${JSON.stringify(GRID[j])}, error there ${r(100 * score[j])} %`);
  cases.forEach((c, i) => {
    if (c.map !== map) return;
    const other = mean(cases.filter((x) => x.map !== map && x.age === c.age).map((x) => x.real));
    errs.push(Math.abs(guess[i][j] - c.real) / c.real), flat.push(Math.abs(other - c.real) / c.real);
    rows.push([c.name, c.age, r(c.real), r(guess[i][j]), r(other)]);
  });
}
if (Deno.args.includes("--rows")) console.log(mdTable(["Town", "Age", "Played", "Model", "Mean of others"], rows));
// by age: how far, and the spread of the played minutes of a same map (no guess can do better)
console.log(mdTable(["Age", "Played", "Model", "Error %", "Mean of others %", "Spread of a same map %"], [2, 3, 4, 5, 6].map((age) => {
  const at = rows.filter((x) => x[1] === age), pc = (k: number) => r(100 * mean(at.map((x) => Math.abs(Number(x[k]) - Number(x[2])) / Number(x[2]))));
  const own = mean(cases.filter((c) => c.age === age).map((c) => Math.abs(mean(cases.filter((x) => x.age === age && x.map === c.map).map((x) => x.real)) - c.real) / c.real));
  return [age, r(mean(at.map((x) => Number(x[2])))), r(mean(at.map((x) => Number(x[3])))), pc(3), pc(4), r(100 * own)];
})));
console.log(`\n${cases.length} ages; mean error: model ${r(100 * mean(errs))} %, mean of the others ${r(100 * mean(flat))} %; ${(took / cases.length / GRID.length).toFixed(1)} ms a game`);
