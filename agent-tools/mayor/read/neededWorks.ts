/**
 * Slices of slices.ts compared on the only works the monument needs (planner/model.ts): quests and side researches, that a better order puts off, do not count.
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/read/neededWorks.ts <days> <witness folder> <trial folder>...
 * Prints, by slice, the minutes gained on each of these works (how many), then the mean and how many slices are better or worse.
 */
import { problemOf } from "../planner/model.ts";
import { playRules } from "../../../libs/server/play/playRules.ts";
import { readState } from "../common.ts";
import { loadHabits } from "../../../libs/engine/game/mayor/know/habits.ts";
const [days, base, ...trials] = Deno.args, rules = await playRules(); loadHabits(rules);
const S = JSON.parse(Deno.readTextFileSync(base + "/tranches.json")), rd = (f: string) => Deno.readTextFileSync(f).split("\n").filter((l) => l).map((l) => JSON.parse(l));
const kinds = new Map(rules.builds.flatMap((b: any) => (b.grows?.kinds ?? []).map((k: any) => [`${b.id}.${k.id}`, k.gives?.work?.build ?? `${b.id}.${k.id}`])));
const tot = trials.map(() => [0, 0, 0, 0] as number[]);
S.forEach((s: any, k: number) => {
  const st = readState(s.from)!, pb = problemOf(rules, st), end = s.begin + 24 * Number(days), paid = new Map<string, number>();
  for (const q of st.placed) if (q.stage) paid.set(q.build, q.stage);
  const at = (d: string) => { const m = new Map<string, number>(), put = (id: string, t: number) => t > s.begin && t <= end && !m.has(id) && m.set(id, t), n = new Map(paid);
    for (const e of rd(`${d}/${k}/etapes.jsonl`)) { if (e.t <= s.begin) continue; if (e.sort === "recherche") put(`study ${e.id}`, e.t); if (e.sort === "oeuvre") n.set(e.id, (n.get(e.id) ?? 0) + 1), put(`stage ${e.id} ${n.get(e.id)}`, e.t); }
    for (const e of rd(`${d}/${k}/commandes.jsonl`)) if (e.quoi === "bati") put(`shop ${kinds.get(`${e.build}.${e.kind}`)}`, e.t); return m; };
  const a = at(base), out = trials.map((d, i) => { const b = at(d); let g = 0, n = 0; for (const w of pb.works) if (a.has(w.id) || b.has(w.id)) n++, g += (a.get(w.id) ?? end) - (b.get(w.id) ?? end); const m = g / Math.max(1, n); tot[i][0] += m, tot[i][1]++, tot[i][2] += +(m > .5), tot[i][3] += +(m < -.5); return `${m.toFixed(1)} (${n})`.padStart(11); });
  console.log(s.from.split("/").slice(-3).join("/").slice(-44).padEnd(45), out.join(""));
});
trials.forEach((d, i) => console.log(d.split("/").at(-1), "mean", (tot[i][0] / tot[i][1]).toFixed(2), "better", tot[i][2], "worse", tot[i][3]));
