/**
 * The best order of works the small model (model.ts) finds for the ages of played rounds, by changing the turns and the
 * number of workshops at random and keeping what ends sooner.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/planner/search.ts <round>... [--tries=3000] [--age=6]
 * Prints, by town and age: played, the model in the plain order, the model in the best order, and what was added.
 */
import { loadHabits } from "../../../libs/engine/game/mayor/know/habits.ts";
import { playRules } from "../../../libs/server/play/playRules.ts";
import { exists, flag, mdTable, mean, positional, readState, townFolders } from "../common.ts";
import { type Pace, type Plan, plain, play, type Problem, problemOf } from "./model.ts";

/** Small steps from the plain order; `tries` games of the model. */
export function best(pb: Problem, pace: Pace, tries: number, seed = 1): { plan: Plan; minutes: number } {
  let x = seed * 2654435761 >>> 0;
  const rand = () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 2 ** 32, pick = <T>(l: T[]) => l[Math.floor(rand() * l.length)];
  let plan = plain(pb), minutes = play(pb, pace, plan).minutes;
  const ids = pb.works.map((w) => w.id), trades = [...pb.more.keys()], n = ids.length;
  for (let i = 0; i < tries; i++) {
    const next: Plan = { turn: new Map(plan.turn), more: [...plan.more] }, what = rand();
    if (what < 0.55) next.turn.set(pick(ids), rand() * n);
    else if (what < 0.85 || !next.more.length) next.more.push({ trade: pick(trades), turn: rand() * n });
    else next.more.splice(Math.floor(rand() * next.more.length), 1);
    const m = play(pb, pace, next, minutes + 0.5).minutes;
    if (m <= minutes && !(m === minutes && next.more.length > plan.more.length)) plan = next, minutes = m;
  }
  return { plan, minutes };
}

if (import.meta.main) {
  const rules = await playRules(), tries = Number(flag("tries") ?? 3000), only = Number(flag("age") ?? 0), rows: (string | number)[][] = [];
  loadHabits(rules);
  const pace: Pace = { yield: 0.3, makers: 0.6, hands: 2, wait: 6, grows: 0.5 };
  for (const round of positional()) for (const town of townFolders(round)) for (let age = 2; age <= 6; age++) {
    const from = `${round}/${town}/age${age}.json`, to = `${round}/${town}/age${age + 1}.json`;
    if ((only && age !== only) || !exists(from) || !exists(to)) continue;
    const a = readState(from)!, b = readState(to)!, pb = problemOf(rules, a), now = play(pb, pace, plain(pb)).minutes, { plan, minutes } = best(pb, pace, tries);
    const added = new Map<string, number>();
    for (const m of plan.more) added.set(m.trade, (added.get(m.trade) ?? 0) + 1);
    rows.push([town, age, Math.round((b.time - a.time) / 60), now, minutes, [...added].map(([t, n]) => `${t}${n > 1 ? ` ×${n}` : ""}`).join(", ")]);
  }
  console.log(mdTable(["Town", "Age", "Played", "Model, plain", "Model, best", "Workshops added"], rows));
  console.log(`mean: played ${mean(rows.map((x) => Number(x[2]))).toFixed(0)}, plain ${mean(rows.map((x) => Number(x[3]))).toFixed(0)}, best ${mean(rows.map((x) => Number(x[4]))).toFixed(0)}`);
}
